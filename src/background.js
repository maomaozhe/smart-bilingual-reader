importScripts("shared.js");

const {
  DEFAULT_SETTINGS,
  normalizeInput,
  detectSpeechLanguage,
  normalizeBreezeBaseUrl,
  normalizeOpenAiBaseUrl,
  resolveBreezeInstruction,
  encodeBase64,
  decodeBase64,
  pcm16ToWavBytes
} = globalThis.SBRShared;

const cache = new Map();
const CACHE_LIMIT = 500;

const BREEZE_BUSY_RETRY_DELAYS_MS = [350, 700, 1100, 1500, 2000];
let breezeQueueTail = Promise.resolve();
let activeBreezeController = null;

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  await chrome.storage.sync.set({ ...DEFAULT_SETTINGS, ...current });
});

chrome.action.onClicked.addListener(async (tab) => {
  if (tab?.id) {
    await toggleBilingualPage(tab.id);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    return;
  }

  if (command === "toggle-bilingual-page") {
    await toggleBilingualPage(tab.id);
  } else if (command === "open-podcast") {
    await openPodcastPanel(tab.id);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== "string") {
    return false;
  }

  if (message.type === "translate") {
    translateText(message.text, message.options)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "translateBatch") {
    translateBatch(message.texts, message.options)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "synthesizeSpeech") {
    synthesizeSpeech(message.text, message.options)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "checkBreezeHealth") {
    checkBreezeHealth(message.options)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "listBreezeVoices") {
    listBreezeVoices(message.options)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "saveBreezeVoice") {
    saveBreezeVoice(message.payload)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "generatePodcastScript") {
    generatePodcastScript(message.article, message.options)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "testPodcastLlm") {
    testPodcastLlm(message.options)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "openOptionsPage") {
    chrome.runtime.openOptionsPage();
    sendResponse({ ok: true, result: { opened: true } });
    return false;
  }

  return false;
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "breeze-tts-stream") {
    return;
  }

  let disconnected = false;
  let started = false;
  const controller = new AbortController();

  port.onDisconnect.addListener(() => {
    disconnected = true;
    controller.abort();
  });

  port.onMessage.addListener((message) => {
    if (!message || message.type !== "start" || started || disconnected) {
      return;
    }
    started = true;
    void handleBreezeStreamPort(port, message.text, message.options, controller, () => disconnected);
  });
});

async function handleBreezeStreamPort(port, text, options, controller, isDisconnected) {
  const safePost = (payload) => {
    if (isDisconnected()) {
      return;
    }
    try {
      port.postMessage(payload);
    } catch (_) {
      controller.abort();
    }
  };

  try {
    const normalizedText = normalizeInput(text);
    if (!normalizedText) {
      throw new Error("No text to synthesize");
    }

    const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
    const merged = { ...settings, ...options };

    await runSerializedBreezeTask(controller, async () => {
      const { response, sampleRate } = await fetchBreezeSpeechResponse(normalizedText, merged, controller.signal);
      if (!response.body) {
        const buffer = new Uint8Array(await response.arrayBuffer());
        if (!buffer.byteLength || buffer.byteLength % 2 !== 0) {
          throw new Error("BreezeTTS2 returned empty or invalid 16-bit PCM audio");
        }
        safePost({
          type: "chunk",
          audioBase64: encodeBase64(buffer),
          sampleRate
        });
        safePost({
          type: "done",
          sampleRate,
          totalBytes: buffer.byteLength
        });
        return;
      }

      const reader = response.body.getReader();
      let tailByte = null;
      let totalBytes = 0;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            break;
          }
          if (controller.signal.aborted || isDisconnected()) {
            await reader.cancel().catch(() => {});
            return;
          }
          if (!value || !value.byteLength) {
            continue;
          }

          let chunk = value;
          if (tailByte !== null) {
            const combined = new Uint8Array(value.byteLength + 1);
            combined[0] = tailByte;
            combined.set(value, 1);
            chunk = combined;
            tailByte = null;
          }

          if (chunk.byteLength % 2 === 1) {
            tailByte = chunk[chunk.byteLength - 1];
            chunk = chunk.subarray(0, chunk.byteLength - 1);
          }

          if (!chunk.byteLength) {
            continue;
          }

          totalBytes += chunk.byteLength;
          safePost({
            type: "chunk",
            audioBase64: encodeBase64(chunk),
            sampleRate
          });
        }
      } finally {
        reader.releaseLock();
      }

      if (controller.signal.aborted || isDisconnected()) {
        return;
      }

      if (tailByte !== null || totalBytes === 0) {
        throw new Error("BreezeTTS2 returned empty or truncated PCM audio");
      }

      safePost({
        type: "done",
        sampleRate,
        totalBytes
      });
    });
  } catch (error) {
    if (controller.signal.aborted || isDisconnected() || error?.name === "AbortError") {
      return;
    }
    safePost({
      type: "error",
      error: error?.message || "BreezeTTS2 synthesis failed"
    });
  }
}

async function toggleBilingualPage(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: "toggleBilingualPage" });
  } catch (error) {
    console.warn("Unable to toggle bilingual page", error);
  }
}

async function openPodcastPanel(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: "openPodcastPanel" });
  } catch (error) {
    console.warn("Unable to open podcast panel", error);
  }
}

async function translateBatch(texts, options = {}) {
  if (!Array.isArray(texts)) {
    throw new Error("texts must be an array");
  }

  const results = [];
  for (const text of texts) {
    results.push(await translateText(text, options));
    await delay(80);
  }
  return results;
}

async function translateText(text, options = {}) {
  const normalizedText = normalizeInput(text);
  if (!normalizedText) {
    return { original: "", translated: "" };
  }

  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const merged = { ...settings, ...options };
  const cacheKey = `${merged.provider}:${merged.targetLanguage}:${normalizedText}`;

  if (cache.has(cacheKey)) {
    return cache.get(cacheKey);
  }

  const translated =
    merged.provider === "libretranslate"
      ? await translateWithLibreTranslate(normalizedText, merged)
      : await translateWithGoogleWeb(normalizedText, merged);

  const result = {
    original: normalizedText,
    translated: cleanTranslation(translated)
  };

  remember(cacheKey, result);
  return result;
}

async function synthesizeSpeech(text, options = {}) {
  const normalizedText = normalizeInput(text);
  if (!normalizedText) {
    throw new Error("No text to synthesize");
  }

  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const merged = { ...settings, ...options };

  if (merged.ttsProvider === "mimo") {
    return synthesizeWithMimo(normalizedText, merged);
  }

  if (merged.ttsProvider === "breeze") {
    return synthesizeWithBreeze(normalizedText, merged);
  }

  return { provider: "browser", text: normalizedText };
}

async function checkBreezeHealth(options = {}) {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const merged = { ...settings, ...options };
  const baseUrl = normalizeBreezeBaseUrl(merged.breezeBaseUrl);

  const healthController = new AbortController();
  const timeoutId = setTimeout(() => healthController.abort(), 3500);
  let health;
  try {
    const response = await fetch(`${baseUrl}/health`, {
      method: "GET",
      cache: "no-store",
      signal: healthController.signal
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    health = await response.json();
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error(`BreezeTTS2 health check timed out (${baseUrl})`);
    }
    throw new Error(`Cannot reach local BreezeTTS2 at ${baseUrl}`);
  } finally {
    clearTimeout(timeoutId);
  }

  let voices = [];
  try {
    const voicesResult = await listBreezeVoices({ breezeBaseUrl: baseUrl });
    voices = voicesResult.voices;
  } catch (_) {
    voices = [];
  }

  return {
    baseUrl,
    status: health?.status || "unknown",
    ready: health?.status === "ok",
    sampleRate: Number(health?.sample_rate) || 24000,
    wsPort: Number(health?.ws_port) || 0,
    voices
  };
}

async function listBreezeVoices(options = {}) {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const merged = { ...settings, ...options };
  const baseUrl = normalizeBreezeBaseUrl(merged.breezeBaseUrl);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(`${baseUrl}/v1/voices`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`Failed to list BreezeTTS2 voices: HTTP ${response.status}`);
    }
    const data = await response.json();
    const list = Array.isArray(data) ? data : [];
    const voices = list
      .filter((item) => item && typeof item.id === "string" && item.id.trim())
      .map((item) => ({
        id: item.id,
        seconds: Number(item.seconds) || 0,
        saved: Boolean(item.saved),
        description: String(item.description || "").trim()
      }));
    return { baseUrl, voices };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function saveBreezeVoice(payload = {}) {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const baseUrl = normalizeBreezeBaseUrl(payload.breezeBaseUrl || settings.breezeBaseUrl);
  const name = String(payload.name || "").trim();
  const refText = normalizeInput(payload.refText || "", 2000);
  const description = String(payload.description || "").trim().slice(0, 4000);
  const sampleRate = Number(payload.sampleRate) || 24000;

  if (!name || !/^[A-Za-z0-9_-]{1,64}$/.test(name)) {
    throw new Error("Voice name must use 1-64 letters, digits, dash, or underscore.");
  }
  if (!refText) {
    throw new Error("Reference transcript is required to save a voice.");
  }
  if (!payload.pcmBase64) {
    throw new Error("No preview audio available to save.");
  }

  const pcmBytes = decodeBase64(payload.pcmBase64);
  if (!pcmBytes.byteLength || pcmBytes.byteLength % 2 !== 0) {
    throw new Error("Invalid PCM audio data.");
  }

  const wavBytes = pcm16ToWavBytes(pcmBytes, sampleRate, 1);
  const form = new FormData();
  form.append("name", name);
  form.append("ref_text", refText);
  if (description) {
    form.append("description", description);
  }
  form.append("ref_audio", new Blob([wavBytes], { type: "audio/wav" }), `${name}.wav`);

  const controller = new AbortController();
  return runSerializedBreezeTask(controller, async () => {
    for (let attempt = 0; attempt <= BREEZE_BUSY_RETRY_DELAYS_MS.length; attempt += 1) {
      const response = await fetch(`${baseUrl}/v1/voices`, {
        method: "POST",
        body: form,
        cache: "no-store",
        signal: controller.signal
      });

      if (response.status === 409) {
        await response.text().catch(() => {});
        if (attempt < BREEZE_BUSY_RETRY_DELAYS_MS.length) {
          await abortableDelay(BREEZE_BUSY_RETRY_DELAYS_MS[attempt], controller.signal);
          continue;
        }
        throw new Error("Local BreezeTTS2 is busy. Please try saving again.");
      }

      if (!response.ok) {
        const detail = await readErrorMessage(response);
        throw new Error(`Failed to save voice (${response.status}): ${detail}`);
      }

      const saved = await response.json();
      return {
        id: saved?.id || name,
        seconds: Number(saved?.seconds) || pcmBytes.byteLength / (sampleRate * 2),
        saved: Boolean(saved?.saved ?? true),
        description: String(saved?.description || description)
      };
    }

    throw new Error("Failed to save voice after retries.");
  });
}

async function synthesizeWithBreeze(text, settings) {
  const controller = new AbortController();
  return runSerializedBreezeTask(controller, async () => {
    const { response, sampleRate } = await fetchBreezeSpeechResponse(text, settings, controller.signal);
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.byteLength || bytes.byteLength % 2 !== 0) {
      throw new Error("BreezeTTS2 returned empty or invalid 16-bit PCM audio");
    }

    return {
      provider: "breeze",
      format: "pcm",
      sampleRate,
      audioBase64: encodeBase64(bytes)
    };
  });
}

function runSerializedBreezeTask(controller, task) {
  if (activeBreezeController && activeBreezeController !== controller) {
    try {
      activeBreezeController.abort();
    } catch (_) {
      /* ignore */
    }
  }
  activeBreezeController = controller;

  const run = breezeQueueTail.then(async () => {
    if (controller.signal.aborted) {
      throw createAbortError();
    }
    try {
      return await task();
    } finally {
      if (activeBreezeController === controller) {
        activeBreezeController = null;
      }
    }
  });

  breezeQueueTail = run.then(
    () => {},
    () => {}
  );
  return run;
}

async function fetchBreezeSpeechResponse(text, settings, signal) {
  const baseUrl = normalizeBreezeBaseUrl(settings.breezeBaseUrl);
  const voice = String(settings.breezeVoice || "").trim();
  const cfgScale = clampNumber(settings.breezeCfgScale, 1, 6, 1.5);
  const seed = Number.isFinite(Number(settings.breezeSeed))
    ? Math.trunc(Number(settings.breezeSeed))
    : 42;

  const payload = {
    input: text,
    response_format: "pcm",
    cfg_scale: cfgScale,
    seed
  };

  const temperature = Number(settings.breezeTemperature);
  if (Number.isFinite(temperature) && temperature > 0) {
    payload.temperature = clampNumber(temperature, 0.1, 2, 0.9);
  }
  const topP = Number(settings.breezeTopP);
  if (Number.isFinite(topP) && topP > 0) {
    payload.top_p = clampNumber(topP, 0.05, 1, 0.95);
  }
  const topK = Number(settings.breezeTopK);
  if (Number.isFinite(topK) && topK > 0) {
    payload.top_k = Math.max(1, Math.min(200, Math.trunc(topK)));
  }
  const repetitionPenalty = Number(settings.breezeRepetitionPenalty);
  if (Number.isFinite(repetitionPenalty) && repetitionPenalty > 0) {
    payload.repetition_penalty = clampNumber(repetitionPenalty, 1, 2, 1.1);
  }

  if (voice) {
    payload.voice = voice;
    const direction = resolveBreezeInstruction(text, settings, settings.speechLanguage);
    if (direction) {
      payload.instructions = direction;
    }
  } else {
    const instruction = resolveBreezeInstruction(text, settings, settings.speechLanguage);
    if (instruction) {
      payload.instructions = instruction;
    }
  }

  for (let attempt = 0; attempt <= BREEZE_BUSY_RETRY_DELAYS_MS.length; attempt += 1) {
    if (signal?.aborted) {
      throw createAbortError();
    }

    let response;
    try {
      response = await fetch(`${baseUrl}/v1/audio/speech`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal
      });
    } catch (error) {
      if (error?.name === "AbortError" || signal?.aborted) {
        throw createAbortError();
      }
      throw new Error(`Cannot reach local BreezeTTS2 (${baseUrl}). Please start the local TTS service.`);
    }

    if (response.status === 409) {
      await response.text().catch(() => {});
      if (attempt < BREEZE_BUSY_RETRY_DELAYS_MS.length) {
        await abortableDelay(BREEZE_BUSY_RETRY_DELAYS_MS[attempt], signal);
        continue;
      }
      throw new Error("Local BreezeTTS2 is busy handling another request. Please try again.");
    }

    if (!response.ok) {
      const detail = await readErrorMessage(response);
      if (response.status === 404 && voice) {
        throw new Error(`BreezeTTS2 voice "${voice}" not found (404). Refresh voices or switch to voice design mode.`);
      }
      throw new Error(`BreezeTTS2 failed (${response.status}): ${detail}`);
    }

    const contentType = (response.headers.get("Content-Type") || "").toLowerCase();
    if (!contentType.startsWith("audio/pcm")) {
      throw new Error(`Unexpected BreezeTTS2 Content-Type: ${contentType || "unknown"}`);
    }

    const sampleRate = Number(response.headers.get("X-Sample-Rate")) || 24000;
    return { response, sampleRate };
  }

  throw new Error("Local BreezeTTS2 request retries exhausted.");
}

async function readErrorMessage(response) {
  try {
    const text = await response.text();
    if (!text) {
      return response.statusText || "Unknown error";
    }
    try {
      const json = JSON.parse(text);
      if (typeof json?.error === "string") {
        return json.error;
      }
      if (typeof json?.error?.message === "string") {
        return json.error.message;
      }
    } catch (_) {
      /* not JSON */
    }
    return text.slice(0, 200);
  } catch (_) {
    return response.statusText || "Unknown error";
  }
}

async function synthesizeWithMimo(text, settings) {
  const apiKey = settings.mimoApiKey?.trim();
  if (!apiKey) {
    throw new Error("MiMo API Key is not configured");
  }

  const baseUrl = apiKey.startsWith("tp-")
    ? "https://token-plan-cn.xiaomimimo.com/v1"
    : "https://api.xiaomimimo.com/v1";

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: settings.mimoModel || "mimo-v2-tts",
      modalities: ["text", "audio"],
      messages: [
        {
          role: "user",
          content: settings.mimoInstruction || "自然、清晰、适合阅读网页内容。"
        },
        {
          role: "assistant",
          content: text.slice(0, 4000)
        }
      ],
      audio: {
        format: settings.mimoAudioFormat || "wav",
        voice: resolveMimoVoice(text, settings)
      }
    })
  });

  if (!response.ok) {
    let detail = `${response.status}`;
    try {
      const body = await response.json();
      if (body?.error?.message) detail += ` — ${body.error.message}`;
    } catch (_) {
      /* ignore */
    }
    throw new Error(`MiMo TTS failed: ${detail}`);
  }

  const data = await response.json();
  const audio = data?.choices?.[0]?.message?.audio;
  if (!audio?.data) {
    throw new Error("MiMo TTS returned no audio");
  }

  return {
    provider: "mimo",
    mimeType: getAudioMimeType(settings.mimoAudioFormat),
    audioBase64: audio.data
  };
}

function resolveMimoVoice(text, settings) {
  const model = settings.mimoModel || "mimo-v2-tts";
  const voice = settings.mimoVoice;

  const V25_VOICES = new Set(["mimo_default", "Mia", "Chloe", "Milo", "Dean"]);
  const V2_AUTO_VOICES = new Set(["auto", "mimo_default", "default_zh", "default_en"]);

  if (voice && voice !== "auto") {
    if (model === "mimo-v2.5-tts" && !V25_VOICES.has(voice)) {
      return "mimo_default";
    }
    if (model !== "mimo-v2.5-tts" && !V2_AUTO_VOICES.has(voice)) {
      const language =
        settings.mimoSpeechLanguage === "auto" ? detectSpeechLanguage(text) : settings.mimoSpeechLanguage;
      return language === "en" ? "default_en" : "default_zh";
    }
    return voice;
  }

  const language =
    settings.mimoSpeechLanguage === "auto" ? detectSpeechLanguage(text) : settings.mimoSpeechLanguage;
  if (model === "mimo-v2.5-tts") {
    return language === "en" ? "Mia" : "mimo_default";
  }
  return language === "en" ? "default_en" : "default_zh";
}

async function translateWithGoogleWeb(text, settings) {
  const url = new URL("https://translate.googleapis.com/translate_a/single");
  url.searchParams.set("client", "gtx");
  url.searchParams.set("sl", "auto");
  url.searchParams.set("tl", settings.targetLanguage);
  url.searchParams.set("dt", "t");
  url.searchParams.set("q", text);

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Translation failed: ${response.status}`);
  }

  const data = await response.json();
  return Array.isArray(data?.[0])
    ? data[0].map((part) => part?.[0] || "").join("")
    : "";
}

async function translateWithLibreTranslate(text, settings) {
  const baseUrl = settings.libreTranslateUrl?.trim();
  if (!baseUrl) {
    throw new Error("LibreTranslate URL is not configured");
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      q: text,
      source: "auto",
      target: settings.targetLanguage,
      format: "text",
      api_key: settings.libreTranslateApiKey || undefined
    })
  });

  if (!response.ok) {
    throw new Error(`Translation failed: ${response.status}`);
  }

  const data = await response.json();
  return data.translatedText || "";
}

function cleanTranslation(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function getAudioMimeType(format) {
  if (format === "mp3") {
    return "audio/mpeg";
  }

  return "audio/wav";
}

function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return Math.max(min, Math.min(num, max));
}

function createAbortError() {
  const error = new Error("Aborted");
  error.name = "AbortError";
  return error;
}

function abortableDelay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function resolvePodcastLlmConfig(settings) {
  let baseUrl = normalizeOpenAiBaseUrl(settings.podcastLlmBaseUrl);
  let apiKey = String(settings.podcastLlmApiKey || "").trim();
  const model = String(settings.podcastLlmModel || "").trim();

  if (!apiKey && settings.podcastLlmPreset === "mimo" && settings.mimoApiKey?.trim()) {
    apiKey = settings.mimoApiKey.trim();
  }
  if (settings.podcastLlmPreset === "mimo" && apiKey.startsWith("tp-")) {
    baseUrl = "https://token-plan-cn.xiaomimimo.com/v1";
  }

  const parsed = new URL(baseUrl);
  const isLocalHost = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost" || parsed.hostname === "::1";
  if (!apiKey && !isLocalHost) {
    throw new Error("Podcast LLM API Key is not configured. Open Options to set your API key or select local Ollama/LM Studio.");
  }
  if (!model) {
    throw new Error("Podcast LLM model name is not configured.");
  }

  return { baseUrl, apiKey, model };
}

async function testPodcastLlm(options = {}) {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const merged = { ...settings, ...options };
  const { baseUrl, apiKey, model } = resolvePodcastLlmConfig(merged);

  const headers = { "Content-Type": "application/json" };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: "user", content: "Reply with exactly: OK" }
        ],
        max_tokens: 16,
        temperature: 0
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const detail = await readErrorMessage(response);
      throw new Error(`LLM test failed (${response.status}): ${detail}`);
    }

    const data = await response.json();
    const reply = String(data?.choices?.[0]?.message?.content || "").trim();
    return {
      ok: true,
      model: data?.model || model,
      reply: reply || "OK"
    };
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error(`LLM test timed out (${baseUrl})`);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function generatePodcastScript(article = {}, options = {}) {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const merged = { ...settings, ...options };
  const { baseUrl, apiKey, model } = resolvePodcastLlmConfig(merged);

  const rawContent = String(article.content || "").trim().slice(0, 18000);
  if (rawContent.length < 40) {
    throw new Error("Not enough readable article content found on this page.");
  }

  const language = merged.podcastLanguage || "zh-CN";
  const style = merged.podcastStyle || "deep_dive";
  const duration = merged.podcastDuration || "medium";
  const customPrompt = String(merged.podcastCustomPrompt || "").trim();

  const segmentRange =
    duration === "short" ? "4-6" : duration === "long" ? "11-15" : "7-10";

  const languageRule =
    language === "en"
      ? "Write the entire podcast script in natural, idiomatic spoken English."
      : language === "bilingual"
        ? "Write primarily in natural spoken Chinese while naturally weaving key English terms, quotes, or short bilingual takeaways where helpful."
        : "使用自然、地道、口语化的中文撰写整期播客稿；必要的技术专有名词（如 Claude、Prompt、Agent、Context Window 等）可直接保留英文。";

  const styleRule = {
    deep_dive: "深度技术/观点拆解：像一位懂行又有洞察力的单人播客主播，把核心机制、实战方法、反直觉洞察与取舍讲透，给听众真正能带走的干货。",
    casual: "轻松有趣的单人闲聊：像一位聪明的朋友在跟你边喝咖啡边聊一篇好文章，节奏轻快、自然有共鸣、爱用生活化举例。",
    brief: "高效干货速览：直奔主题，快速提炼最关键的结论、实践建议与注意事项，不拖泥带水。",
    late_night: "深夜电台风格：温柔从容、娓娓道来、有画面感与陪伴感，适合晚上戴耳机一个人慢慢听完。"
  }[style] || "单人深度精讲，自然口语化。";

  const systemPrompt = [
    "You are an elite solo Podcast Host and Editorial Agent.",
    "This is a SINGLE-HOST podcast (one person speaking directly to the listener — NEVER write a multi-speaker dialogue).",
    "Your job is NOT to translate or mechanically summarize the webpage paragraph by paragraph.",
    "Instead, you MUST think like a sharp editor:",
    "1. Judge what truly matters in the article: core thesis, concrete practices, surprising insights, caveats, and real-world impact.",
    "2. Ruthlessly cut boilerplate, navigation artifacts, repetitive filler, and fluff.",
    "3. Restructure the material into an engaging spoken monologue arc: Hook -> Key Insights & Concrete Examples -> Nuances/Caveats -> Memorable Takeaway.",
    "4. Write strictly for the ear (TTS-ready): conversational first-person spoken cadence, smooth transitions between segments, verbalize code/diagrams conceptually instead of reading raw syntax, URLs, or Markdown symbols (NO **, ##, backticks, bullet prefixes, or raw links).",
    `5. Style requirement: ${styleRule}`,
    `6. Language requirement: ${languageRule}`,
    `7. Produce ${segmentRange} well-paced segments. Keep each segment around 80-180 Chinese characters (or 45-95 English words) so each segment plays cleanly and works great for per-segment playback.`,
    "8. Return ONLY a valid JSON object matching this exact schema (no extra commentary outside JSON):",
    '{"title":"Attractive episode title","summary":"One-sentence teaser","angle":"Brief note explaining your editorial judgment: what you highlighted, restructured, or skipped","segments":[{"heading":"Short section label","text":"Spoken monologue for this segment"}]}'
  ].join("\n");

  const userPrompt = [
    `Page Title: ${article.title || "Untitled"}`,
    article.url ? `Page URL: ${article.url}` : "",
    customPrompt ? `User Editorial Focus: ${customPrompt}` : "",
    "",
    "--- ARTICLE CONTENT ---",
    rawContent
  ].filter(Boolean).join("\n");

  const headers = { "Content-Type": "application/json" };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.7
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const detail = await readErrorMessage(response);
      throw new Error(`Podcast Agent failed (${response.status}): ${detail}`);
    }

    const data = await response.json();
    const content = String(data?.choices?.[0]?.message?.content || "").trim();
    if (!content) {
      throw new Error("Podcast Agent returned an empty response.");
    }

    return parsePodcastJson(content, article.title);
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("Podcast script generation timed out.");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

function parsePodcastJson(rawText, fallbackTitle) {
  let cleaned = String(rawText || "").trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  let parsed = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch (_) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    }
  }

  if (!parsed || !Array.isArray(parsed.segments) || parsed.segments.length === 0) {
    throw new Error("Podcast Agent did not return valid script segments.");
  }

  const segments = parsed.segments
    .map((seg, idx) => {
      const text = sanitizeSpokenScript(seg?.text || "");
      if (!text) {
        return null;
      }
      return {
        id: idx + 1,
        heading: String(seg?.heading || `Part ${idx + 1}`).trim(),
        text
      };
    })
    .filter(Boolean);

  if (!segments.length) {
    throw new Error("Podcast script contained no speakable segments.");
  }

  return {
    title: String(parsed.title || fallbackTitle || "Webpage Podcast").trim(),
    summary: String(parsed.summary || "").trim(),
    angle: String(parsed.angle || "").trim(),
    segments
  };
}

function sanitizeSpokenScript(text) {
  return String(text || "")
    .replace(/[*_`#]+/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function remember(key, value) {
  cache.set(key, value);
  if (cache.size <= CACHE_LIMIT) {
    return;
  }

  const firstKey = cache.keys().next().value;
  cache.delete(firstKey);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const {
  DEFAULT_SETTINGS,
  normalizeBreezeBaseUrl,
  resolveBreezeInstruction,
  splitTextForTts,
  decodeBase64
} = globalThis.SBRShared;
const SBRAudio = globalThis.SBRAudio;
const SBRPodcast = globalThis.SBRPodcast;

const I18N = {
  en: {
    translating: "Translating...",
    noTranslation: "No translation returned.",
    translationFailed: "Translation failed.",
    extensionRequestFailed: "Extension request failed",
    extensionContextInvalidated: "Extension was reloaded. Refresh this page and try again.",
    bilingualOff: "Bilingual page off",
    noReadableText: "No readable text found",
    reading: "Reading...",
    readingProgress: (current, total) => `Reading ${current}/${total}...`,
    readOriginal: "Read original",
    copyTranslation: "Copy",
    copied: "Copied",
    copyFailed: "Copy failed",
    readBlock: "Read this block",
    stopBlock: "Stop reading this block",
    readPage: "Read page",
    openPodcast: "Convert page to AI Podcast",
    stopReading: "Stop reading",
    ttsFailed: "Speech synthesis failed.",
    ttsFallbackNotice: (detail) => `${detail} (switched to browser speech)`,
    translatingBlocks: (count) => `Translating ${count} text blocks...`,
    bilingualOn: (count) => `Bilingual page on: ${count} blocks translated`
  },
  "zh-CN": {
    translating: "翻译中...",
    noTranslation: "没有返回译文。",
    translationFailed: "翻译失败。",
    extensionRequestFailed: "扩展请求失败",
    extensionContextInvalidated: "扩展已重新加载，请刷新当前网页后再试。",
    bilingualOff: "已关闭双语网页",
    noReadableText: "没有找到可翻译文本",
    reading: "朗读中...",
    readingProgress: (current, total) => `朗读中 ${current}/${total}...`,
    readOriginal: "朗读原文",
    copyTranslation: "复制",
    copied: "已复制",
    copyFailed: "复制失败",
    readBlock: "朗读这一段",
    stopBlock: "停止朗读这一段",
    readPage: "朗读全文",
    openPodcast: "生成网页 AI 播客",
    stopReading: "停止朗读",
    ttsFailed: "语音合成失败。",
    ttsFallbackNotice: (detail) => `${detail}（已回退浏览器朗读）`,
    translatingBlocks: (count) => `正在翻译 ${count} 个文本块...`,
    bilingualOn: (count) => `已开启双语网页：翻译 ${count} 个文本块`
  }
};

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEXTAREA",
  "INPUT",
  "SELECT",
  "OPTION",
  "CODE",
  "PRE",
  "SVG",
  "CANVAS"
]);

const READABLE_BLOCK_SELECTOR = [
  "article h1",
  "article h2",
  "article h3",
  "article h4",
  "article h5",
  "article h6",
  "article p",
  "article li",
  "article blockquote",
  "main h1",
  "main h2",
  "main h3",
  "main h4",
  "main h5",
  "main h6",
  "main p",
  "main li",
  "main blockquote",
  "section h1",
  "section h2",
  "section h3",
  "section h4",
  "section h5",
  "section h6",
  "section p",
  "section li",
  "section blockquote",
  "p",
  "li",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6"
].join(",");

let settings = { ...DEFAULT_SETTINGS };
let selectionCard;
let lastSelectionText = "";
let bilingualEnabled = false;
let bilingualBusy = false;
let hoverSpeakButton;
let pageSpeakButton;
let pagePodcastButton;
let podcastController;
let hoverBlock;
let activeReadingElement = null;
let isSpeaking = false;
let speechSessionId = 0;
let activePlayback = null;
let activeAudioCtx = null;
const speechCache = new Map();

init();

async function init() {
  settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") {
      return;
    }

    for (const [key, change] of Object.entries(changes)) {
      settings[key] = change.newValue;
    }

    refreshSelectionCardStatus();
    refreshSpeakButtons();
    podcastController?.syncFromSettings();
    podcastController?.localizeDrawer();
  });

  document.addEventListener("mouseup", handleSelection, true);
  document.addEventListener("keyup", handleSelectionKeyup, true);
  document.addEventListener("keydown", handleDocumentKeydown, true);
  document.addEventListener("scroll", hideSelectionCard, true);
  document.addEventListener("mousedown", handleDocumentMouseDown, true);
  document.addEventListener("mouseover", handleReadableBlockHover, true);
  document.addEventListener("scroll", repositionHoverSpeakButton, true);
  window.addEventListener("resize", repositionHoverSpeakButton);
  window.addEventListener("pagehide", stopSpeech);
  createPodcastControllerInstance();
  createPagePodcastButton();
  createPageSpeakButton();
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "toggleBilingualPage") {
    toggleBilingualPage()
      .then((result) => sendResponse({ ok: true, result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === "speakSelection") {
    const text = getSelectedText() || lastSelectionText;
    void speak(text);
    sendResponse({ ok: true });
  }

  if (message?.type === "stopSpeech") {
    stopSpeech();
    sendResponse({ ok: true });
  }

  if (message?.type === "openPodcastPanel") {
    podcastController?.toggle();
    sendResponse({ ok: true });
  }

  return false;
});

function handleDocumentKeydown(event) {
  if (event.key === "Escape" && isSpeaking) {
    stopSpeech();
  }
}

function handleSelectionKeyup(event) {
  if (event.key === "Shift" || event.key.startsWith("Arrow")) {
    handleSelection();
  }
}

async function handleSelection() {
  const text = getSelectedText();
  if (!isMeaningfulSelection(text)) {
    hideSelectionCard();
    return;
  }

  lastSelectionText = text;
  showSelectionCard(text, t("translating"), "");

  if (settings.autoSpeakSelection) {
    void speak(text);
  }

  try {
    const result = await translate(text);
    const translated = result.translated || "";
    showSelectionCard(text, translated || t("noTranslation"), translated);

    if (settings.speakTranslatedText && translated) {
      void speak(translated);
    }
  } catch (error) {
    showSelectionCard(text, error.message || t("translationFailed"), "");
  }
}

function handleDocumentMouseDown(event) {
  if (selectionCard?.contains(event.target)) {
    return;
  }

  hideSelectionCard();
}

function showSelectionCard(original, translatedDisplay, copyableTranslation = "") {
  const range = getSelectionRange();
  if (!range) {
    return;
  }

  selectionCard ||= createSelectionCard();
  selectionCard.dataset.translated = copyableTranslation;
  selectionCard.querySelector(".sbr-selection-original").textContent = original;
  selectionCard.querySelector(".sbr-selection-translated").textContent = translatedDisplay;

  const copyButton = selectionCard.querySelector("button[data-action='copy-translation']");
  if (copyButton) {
    copyButton.textContent = t("copyTranslation");
    copyButton.disabled = !copyableTranslation;
  }

  refreshSelectionCardStatus(selectionCard);
  selectionCard.hidden = false;

  const rect = range.getBoundingClientRect();
  const cardRect = selectionCard.getBoundingClientRect();
  const top = clamp(rect.bottom + 10, 12, window.innerHeight - cardRect.height - 12);
  const left = clamp(rect.left, 12, window.innerWidth - cardRect.width - 12);

  selectionCard.style.top = `${top}px`;
  selectionCard.style.left = `${left}px`;
}

function createSelectionCard() {
  const card = document.createElement("div");
  card.className = "sbr-selection-card";
  card.hidden = true;
  card.innerHTML = `
    <div class="sbr-selection-original-row">
      <span class="sbr-selection-original"></span>
      <button class="sbr-speak-button" type="button" data-action="speak-original">▶</button>
    </div>
    <div class="sbr-selection-translated"></div>
    <div class="sbr-selection-footer">
      <button class="sbr-copy-button" type="button" data-action="copy-translation"></button>
      <div class="sbr-selection-status"></div>
    </div>
  `;
  refreshSelectionCardStatus(card);

  card.addEventListener("mousedown", (event) => event.stopPropagation());
  card.addEventListener("click", (event) => {
    const speakButton = event.target.closest("button[data-action='speak-original']");
    if (speakButton) {
      void speak(card.querySelector(".sbr-selection-original").textContent);
      return;
    }

    const copyButton = event.target.closest("button[data-action='copy-translation']");
    if (copyButton && card.dataset.translated) {
      void copyTextToClipboard(card.dataset.translated, copyButton);
    }
  });

  document.documentElement.append(card);
  return card;
}

async function copyTextToClipboard(text, button) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
    }
    button.textContent = t("copied");
    setTimeout(() => {
      if (button.isConnected) {
        button.textContent = t("copyTranslation");
      }
    }, 1200);
  } catch (_) {
    toast(t("copyFailed"));
  }
}

function refreshSelectionCardStatus(card = selectionCard) {
  if (!card) {
    return;
  }

  const speakButton = card.querySelector("button[data-action='speak-original']");
  if (speakButton) {
    speakButton.title = t("readOriginal");
    speakButton.setAttribute("aria-label", t("readOriginal"));
  }

  const copyButton = card.querySelector("button[data-action='copy-translation']");
  if (copyButton && copyButton.textContent !== t("copied")) {
    copyButton.textContent = t("copyTranslation");
  }

  card.querySelector(".sbr-selection-status")?.replaceChildren(document.createTextNode(settings.targetLanguage));
}

function hideSelectionCard() {
  if (selectionCard) {
    selectionCard.hidden = true;
  }
}

function createPodcastControllerInstance() {
  if (!SBRPodcast) {
    return;
  }
  podcastController = SBRPodcast.createPodcastController({
    resolveUiLanguage,
    getSettings: () => settings,
    updateSetting: (key, value) => {
      settings[key] = value;
      void chrome.storage.sync.set({ [key]: value });
    },
    openOptionsPage: () => sendRuntimeMessage({ type: "openOptionsPage" }),
    generatePodcastScript: (article, options) =>
      sendRuntimeMessage({ type: "generatePodcastScript", article, options }),
    playPodcastSegments: (segments, callbacks) => speakPodcastSegments(segments, callbacks),
    stopSpeech
  });
}

function createPagePodcastButton() {
  pagePodcastButton = document.createElement("button");
  pagePodcastButton.className = "sbr-page-podcast-button";
  pagePodcastButton.type = "button";
  pagePodcastButton.textContent = "🎙";
  pagePodcastButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    podcastController?.toggle();
  });
  document.documentElement.append(pagePodcastButton);
}

function createPageSpeakButton() {
  pageSpeakButton = document.createElement("button");
  pageSpeakButton.className = "sbr-page-speak-button";
  pageSpeakButton.type = "button";
  refreshSpeakButtons();
  pageSpeakButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    void speakPage();
  });
  document.documentElement.append(pageSpeakButton);
}

function refreshSpeakButtons() {
  if (pageSpeakButton) {
    pageSpeakButton.textContent = isSpeaking ? "■" : "▶";
    pageSpeakButton.classList.toggle("is-speaking", isSpeaking);
    const label = isSpeaking ? t("stopReading") : t("readPage");
    pageSpeakButton.title = label;
    pageSpeakButton.setAttribute("aria-label", label);
  }

  if (pagePodcastButton) {
    pagePodcastButton.title = t("openPodcast");
    pagePodcastButton.setAttribute("aria-label", t("openPodcast"));
  }

  if (hoverSpeakButton) {
    const isActiveHoverBlock = Boolean(isSpeaking && hoverBlock && hoverBlock === activeReadingElement);
    hoverSpeakButton.textContent = isActiveHoverBlock ? "■" : "▶";
    hoverSpeakButton.classList.toggle("is-speaking", isActiveHoverBlock);
    const hoverLabel = isActiveHoverBlock ? t("stopBlock") : t("readBlock");
    hoverSpeakButton.title = hoverLabel;
    hoverSpeakButton.setAttribute("aria-label", hoverLabel);
  }
}

function setSpeakingState(active) {
  isSpeaking = Boolean(active);
  refreshSpeakButtons();
}

function handleReadableBlockHover(event) {
  if (
    event.target.closest(
      ".sbr-selection-card, .sbr-podcast-drawer, .sbr-page-toast, .sbr-hover-speak-button, .sbr-page-speak-button, .sbr-page-podcast-button"
    )
  ) {
    return;
  }

  const block = event.target.closest(READABLE_BLOCK_SELECTOR);
  if (!block || !isReadableBlock(block)) {
    return;
  }

  hoverBlock = block;
  showHoverSpeakButton(block);
}

function showHoverSpeakButton(block) {
  hoverSpeakButton ||= createHoverSpeakButton();
  hoverSpeakButton.hidden = false;
  refreshSpeakButtons();
  repositionHoverSpeakButton(block);
}

function createHoverSpeakButton() {
  const button = document.createElement("button");
  button.className = "sbr-hover-speak-button";
  button.type = "button";
  button.textContent = "▶";
  button.hidden = true;
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!hoverBlock) {
      return;
    }
    if (isSpeaking && activeReadingElement === hoverBlock) {
      stopSpeech();
      return;
    }
    void speak(getElementText(hoverBlock), { highlightElement: hoverBlock });
  });
  document.documentElement.append(button);
  return button;
}

function repositionHoverSpeakButton(block = hoverBlock) {
  if (!hoverSpeakButton || hoverSpeakButton.hidden || !block) {
    return;
  }

  const rect = block.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    hoverSpeakButton.hidden = true;
    return;
  }

  const top = clamp(rect.top + 2, 8, window.innerHeight - 34);
  const left = clamp(rect.left - 32, 8, window.innerWidth - 34);
  hoverSpeakButton.style.top = `${top}px`;
  hoverSpeakButton.style.left = `${left}px`;
}

async function speakPage() {
  const blocks = collectReadableBlocks();
  if (!blocks.length) {
    toast(t("noReadableText"));
    return;
  }

  const maxChars = settings.ttsProvider === "breeze"
    ? { cjkMaxChars: 160, latinMaxChars: 320 }
    : { cjkMaxChars: 500, latinMaxChars: 1000 };

  const chunks = [];
  for (const block of blocks.slice(0, 60)) {
    chunks.push(...splitTextForTts(block.text, maxChars));
  }

  if (!chunks.length) {
    toast(t("noReadableText"));
    return;
  }

  await speakChunks(chunks);
}

async function toggleBilingualPage() {
  if (bilingualBusy) {
    return { enabled: bilingualEnabled, busy: true };
  }

  if (bilingualEnabled) {
    removeBilingualTranslations();
    bilingualEnabled = false;
    toast(t("bilingualOff"));
    return { enabled: false };
  }

  bilingualBusy = true;
  try {
    const blocks = collectReadableBlocks().slice(0, getBilingualMaxBlocks());
    if (!blocks.length) {
      toast(t("noReadableText"));
      return { enabled: false, translated: 0 };
    }

    toast(t("translatingBlocks", blocks.length));
    let translated = 0;
    for (const group of chunk(blocks, 8)) {
      const results = await translateBatch(group.map((block) => block.text));
      for (let index = 0; index < group.length; index += 1) {
        if (insertBlockTranslation(group[index], results[index]?.translated)) {
          translated += 1;
        }
      }
    }

    bilingualEnabled = true;
    toast(t("bilingualOn", translated));
    return { enabled: true, translated };
  } finally {
    bilingualBusy = false;
  }
}

function collectReadableBlocks() {
  const blocks = [];
  const seen = new Set();

  for (const element of document.querySelectorAll(READABLE_BLOCK_SELECTOR)) {
    if (seen.has(element) || !isReadableBlock(element)) {
      continue;
    }

    seen.add(element);
    blocks.push({
      element,
      text: getElementText(element)
    });
  }

  if (blocks.length) {
    return blocks;
  }

  return collectTextNodes().map((node) => ({
    element: getTranslationAnchor(node, node.parentElement),
    text: normalizeReadableText(node.nodeValue)
  }));
}

function collectTextNodes() {
  const nodes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!isReadableTextNode(node)) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  while (walker.nextNode()) {
    nodes.push(walker.currentNode);
  }

  return nodes;
}

function isReadableBlock(element) {
  if (!element || SKIP_TAGS.has(element.tagName)) {
    return false;
  }

  if (element.closest(".sbr-selection-card, .sbr-podcast-drawer, .sbr-bilingual-translation, .sbr-page-toast")) {
    return false;
  }

  if (element.querySelector(".sbr-bilingual-translation")) {
    return false;
  }

  const text = getElementText(element);
  if (text.length < getBilingualMinCharacters() || text.length > 1200) {
    return false;
  }

  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  return rect.width > 20 && rect.height > 8;
}

function isReadableTextNode(node) {
  const text = normalizeReadableText(node.nodeValue);
  if (text.length < getBilingualMinCharacters() || text.length > 500) {
    return false;
  }

  const parent = node.parentElement;
  if (!parent || SKIP_TAGS.has(parent.tagName)) {
    return false;
  }

  if (parent.closest(".sbr-selection-card, .sbr-podcast-drawer, .sbr-bilingual-translation, .sbr-page-toast")) {
    return false;
  }

  const style = window.getComputedStyle(parent);
  if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
    return false;
  }

  const rect = parent.getBoundingClientRect();
  return rect.width > 20 && rect.height > 8;
}

function insertBlockTranslation(block, translated) {
  const clean = String(translated || "").trim();
  if (!clean || clean === block.text) {
    return false;
  }

  const anchor = block.element;
  if (!anchor || getNextElement(anchor)?.classList.contains("sbr-bilingual-translation")) {
    return false;
  }

  const translation = document.createElement("div");
  translation.className = "sbr-bilingual-translation";
  translation.textContent = clean;
  applyMatchedTranslationStyle(translation, anchor);
  insertAfter(anchor, translation);
  return true;
}

function removeBilingualTranslations() {
  document.querySelectorAll(".sbr-bilingual-translation").forEach((node) => node.remove());
}

function translate(text) {
  return sendRuntimeMessage({ type: "translate", text });
}

function translateBatch(texts) {
  return sendRuntimeMessage({ type: "translateBatch", texts });
}

async function sendRuntimeMessage(message) {
  let response;
  try {
    response = await chrome.runtime.sendMessage(message);
  } catch (error) {
    if (String(error?.message || error).includes("Extension context invalidated")) {
      throw new Error(t("extensionContextInvalidated"));
    }
    throw error;
  }
  if (!response?.ok) {
    throw new Error(response?.error || t("extensionRequestFailed"));
  }
  return response.result;
}

function resolveUiLanguage(language = settings.uiLanguage) {
  if (language === "en" || language === "zh-CN") {
    return language;
  }

  if (settings.targetLanguage?.startsWith("zh")) {
    return "zh-CN";
  }

  return navigator.language?.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
}

function t(key, ...args) {
  const dict = I18N[resolveUiLanguage()] || I18N.en;
  const value = dict[key] || I18N.en[key] || key;
  return typeof value === "function" ? value(...args) : value;
}

async function speak(text, options = {}) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) {
    return;
  }

  const maxChars = settings.ttsProvider === "breeze"
    ? { cjkMaxChars: 160, latinMaxChars: 320 }
    : { cjkMaxChars: 600, latinMaxChars: 1200 };

  const chunks = splitTextForTts(clean, maxChars);
  await speakChunks(chunks.length ? chunks : [clean], options);
}

async function speakChunks(chunks, options = {}) {
  if (!Array.isArray(chunks) || !chunks.length) {
    return;
  }

  stopSpeech();
  const sessionId = speechSessionId;
  setActiveReadingElement(options.highlightElement || null);

  if (settings.ttsProvider !== "mimo" && settings.ttsProvider !== "breeze") {
    await speakWithBrowserChunks(chunks, sessionId);
    return;
  }

  // Create AudioContext synchronously before async awaits to preserve user gesture.
  const ctx = SBRAudio.createAudioContext();
  activeAudioCtx = ctx;
  setSpeakingState(true);

  let handedOffToBrowser = false;
  try {
    await SBRAudio.ensureAudioContextRunning(ctx);

    for (let index = 0; index < chunks.length; index += 1) {
      if (sessionId !== speechSessionId) {
        return;
      }

      const textChunk = chunks[index];
      toast(chunks.length > 1 ? t("readingProgress", index + 1, chunks.length) : t("reading"));

      if (settings.ttsProvider === "breeze") {
        await playBreezeChunk(ctx, textChunk, sessionId);
      } else {
        await playMimoChunk(ctx, textChunk, sessionId);
      }
    }
  } catch (error) {
    if (sessionId !== speechSessionId) {
      return;
    }

    closeAudioContext(ctx);
    activePlayback = null;
    const detail = error?.message || t("ttsFailed");

    if (settings.ttsFallbackToBrowser !== false) {
      handedOffToBrowser = true;
      toast(t("ttsFallbackNotice", detail));
      await speakWithBrowserChunks(chunks, sessionId);
    } else {
      toast(detail);
    }
  } finally {
    if (!handedOffToBrowser && sessionId === speechSessionId) {
      closeAudioContext(ctx);
      activePlayback = null;
      setActiveReadingElement(null);
      setSpeakingState(false);
    }
  }
}

async function speakPodcastSegments(segments, callbacks = {}) {
  if (!Array.isArray(segments) || !segments.length) {
    callbacks.onFinished?.();
    return;
  }

  stopSpeech();
  const sessionId = speechSessionId;

  const useExternal = settings.ttsProvider === "breeze" || settings.ttsProvider === "mimo";
  const ctx = useExternal ? SBRAudio.createAudioContext() : null;
  if (ctx) {
    activeAudioCtx = ctx;
  }
  setSpeakingState(true);

  try {
    if (ctx) {
      await SBRAudio.ensureAudioContextRunning(ctx);
    }

    const maxChars = settings.ttsProvider === "breeze"
      ? { cjkMaxChars: 160, latinMaxChars: 320 }
      : { cjkMaxChars: 500, latinMaxChars: 1000 };

    for (let segIndex = 0; segIndex < segments.length; segIndex += 1) {
      if (sessionId !== speechSessionId) {
        return;
      }
      const seg = segments[segIndex];
      callbacks.onSegmentStart?.(segIndex);

      const parts = splitTextForTts(seg.text, maxChars);
      const speakParts = parts.length ? parts : [seg.text];

      for (const part of speakParts) {
        if (sessionId !== speechSessionId) {
          return;
        }
        if (settings.ttsProvider === "breeze") {
          await playBreezeChunk(ctx, part, sessionId);
        } else if (settings.ttsProvider === "mimo") {
          await playMimoChunk(ctx, part, sessionId);
        } else {
          await speakSingleBrowserUtterance(part);
        }
      }
    }
  } catch (error) {
    if (sessionId !== speechSessionId) {
      return;
    }
    toast(error?.message || t("ttsFailed"));
  } finally {
    if (sessionId === speechSessionId) {
      closeAudioContext(ctx);
      activePlayback = null;
      setSpeakingState(false);
      callbacks.onFinished?.();
    }
  }
}

async function playBreezeChunk(ctx, text, sessionId, overrides = {}) {
  const isCancelled = () => sessionId !== speechSessionId;
  const merged = { ...settings, ...overrides };
  const cacheKey = getBreezeCacheKey(text, merged);
  const cached = speechCache.get(cacheKey);

  if (cached?.pcmBytes) {
    const handle = SBRAudio.playPcm16Buffer(ctx, cached.pcmBytes, cached.sampleRate, { isCancelled });
    activePlayback = handle;
    await handle.promise;
    if (activePlayback === handle) {
      activePlayback = null;
    }
    return;
  }

  if (merged.breezeStream !== false) {
    const handle = SBRAudio.playBreezeStream(
      ctx,
      text,
      { ...overrides, prebufferSeconds: Number(merged.breezePrebufferSeconds) || 0.9 },
      { isCancelled }
    );
    activePlayback = handle;
    const result = await handle.promise;
    if (activePlayback === handle) {
      activePlayback = null;
    }
    if (!result?.cancelled && result?.pcmBytes) {
      rememberSpeech(cacheKey, {
        provider: "breeze",
        sampleRate: result.sampleRate,
        pcmBytes: result.pcmBytes
      });
    }
    return;
  }

  const result = await sendRuntimeMessage({ type: "synthesizeSpeech", text, options: overrides });
  if (isCancelled()) {
    return;
  }
  if (result.provider !== "breeze" || !result.audioBase64) {
    throw new Error(t("ttsFailed"));
  }

  const pcmBytes = decodeBase64(result.audioBase64);
  const sampleRate = Number(result.sampleRate) || 24000;
  rememberSpeech(cacheKey, { provider: "breeze", sampleRate, pcmBytes });

  const handle = SBRAudio.playPcm16Buffer(ctx, pcmBytes, sampleRate, { isCancelled });
  activePlayback = handle;
  await handle.promise;
  if (activePlayback === handle) {
    activePlayback = null;
  }
}

async function playMimoChunk(ctx, text, sessionId) {
  const isCancelled = () => sessionId !== speechSessionId;
  const cacheKey = getMimoCacheKey(text);
  let audioBytes = speechCache.get(cacheKey)?.audioBytes;

  if (!audioBytes) {
    const result = await sendRuntimeMessage({ type: "synthesizeSpeech", text });
    if (isCancelled()) {
      return;
    }
    if (result.provider !== "mimo" || !result.audioBase64) {
      throw new Error(t("ttsFailed"));
    }
    audioBytes = decodeBase64(result.audioBase64);
    rememberSpeech(cacheKey, { provider: "mimo", audioBytes });
  }

  const handle = SBRAudio.playEncodedBuffer(ctx, audioBytes.buffer, { isCancelled });
  activePlayback = handle;
  await handle.promise;
  if (activePlayback === handle) {
    activePlayback = null;
  }
}

function speakSingleBrowserUtterance(part, pitchMultiplier = 1) {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(part);
    utterance.rate = Number(settings.speechRate) || 1;
    utterance.pitch = clamp((Number(settings.speechPitch) || 1) * pitchMultiplier, 0.5, 1.8);
    utterance.lang = /[\u4e00-\u9fff]/.test(part) ? "zh-CN" : "en-US";
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

async function speakWithBrowserChunks(chunks, sessionId) {
  if (!chunks.length) {
    return;
  }

  setSpeakingState(true);
  window.speechSynthesis.cancel();

  try {
    for (const part of chunks) {
      if (sessionId !== speechSessionId) {
        return;
      }
      await speakSingleBrowserUtterance(part, 1);
    }
  } finally {
    if (sessionId === speechSessionId) {
      setActiveReadingElement(null);
      setSpeakingState(false);
    }
  }
}

function setActiveReadingElement(element) {
  if (activeReadingElement && activeReadingElement !== element) {
    activeReadingElement.classList.remove("sbr-reading-block");
  }
  activeReadingElement = element || null;
  if (activeReadingElement) {
    activeReadingElement.classList.add("sbr-reading-block");
  }
  refreshSpeakButtons();
}

function stopSpeech() {
  speechSessionId += 1;

  if (activePlayback) {
    try {
      activePlayback.stop();
    } catch (_) {
      /* ignore */
    }
    activePlayback = null;
  }

  if (activeAudioCtx) {
    closeAudioContext(activeAudioCtx);
  }

  window.speechSynthesis.cancel();
  setActiveReadingElement(null);
  setSpeakingState(false);
  podcastController?.notifyStopped();
}

function closeAudioContext(ctx) {
  if (!ctx) {
    return;
  }
  if (activeAudioCtx === ctx) {
    activeAudioCtx = null;
  }
  try {
    if (ctx.state !== "closed") {
      void ctx.close();
    }
  } catch (_) {
    /* ignore */
  }
}

function getBreezeCacheKey(text, merged = settings) {
  let baseUrl = merged.breezeBaseUrl || "";
  try {
    baseUrl = normalizeBreezeBaseUrl(baseUrl);
  } catch (_) {
    /* keep raw */
  }
  const voice = String(merged.breezeVoice || "").trim();
  const instruction = resolveBreezeInstruction(text, merged);
  return [
    "breeze",
    baseUrl,
    voice,
    merged.breezeCfgScale,
    merged.breezeSeed,
    merged.breezeTemperature,
    merged.breezeTopP,
    merged.breezeTopK,
    merged.breezeRepetitionPenalty,
    instruction,
    text
  ].join(":");
}

function getMimoCacheKey(text) {
  return `mimo:${settings.mimoModel}:${settings.mimoSpeechLanguage}:${settings.mimoVoice}:${settings.mimoInstruction}:${settings.mimoAudioFormat}:${text}`;
}

function rememberSpeech(key, value) {
  speechCache.set(key, value);
  if (speechCache.size > 30) {
    speechCache.delete(speechCache.keys().next().value);
  }
}

function getSelectedText() {
  return String(window.getSelection()?.toString() || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

function getSelectionRange() {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }

  return selection.getRangeAt(0);
}

function isMeaningfulSelection(text) {
  return text && text.length >= 2 && /[\p{L}\p{N}]/u.test(text);
}

function toast(message) {
  const oldToast = document.querySelector(".sbr-page-toast");
  oldToast?.remove();

  const node = document.createElement("div");
  node.className = "sbr-page-toast";
  node.textContent = message;
  document.documentElement.append(node);
  setTimeout(() => node.remove(), 2800);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

function chunk(items, size) {
  const chunks = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

function getTranslationAnchor(textNode, parent) {
  if (parent.matches("li, dt, dd, figcaption, blockquote") && isInlineElement(parent)) {
    return textNode;
  }

  if (isInlineElement(parent)) {
    const inlineGroup = parent.closest("p, li, h1, h2, h3, h4, h5, h6, article, section, div");
    return inlineGroup && inlineGroup !== document.body ? inlineGroup : parent;
  }

  return parent;
}

function shouldUseBlockTranslation(parent) {
  return !isInlineElement(parent);
}

function isInlineElement(element) {
  const display = window.getComputedStyle(element).display;
  return display.includes("inline");
}

function applyMatchedTranslationStyle(translation, source) {
  const style = window.getComputedStyle(source);
  const textProperties = [
    "fontFamily",
    "fontSize",
    "fontStyle",
    "fontWeight",
    "fontStretch",
    "fontVariant",
    "letterSpacing",
    "lineHeight",
    "textAlign",
    "textDecoration",
    "textIndent",
    "textTransform",
    "wordSpacing",
    "writingMode"
  ];

  for (const property of textProperties) {
    translation.style[property] = style[property];
  }

  if (shouldUseBlockTranslation(source)) {
    applyMatchedLayoutStyle(translation, source, style);
  }

  translation.style.color = settings.bilingualStyleMode === "highlight" ? "#2367c8" : style.color;
  translation.style.opacity = String(getBilingualOpacity());
  translation.style.background = settings.bilingualStyleMode === "subtle" ? "rgba(35, 103, 200, 0.08)" : "transparent";
  translation.style.borderRadius = settings.bilingualStyleMode === "subtle" ? "4px" : "0";
  translation.style.padding = settings.bilingualStyleMode === "subtle" ? "0.08em 0.18em" : "0";
  if (shouldUseBlockTranslation(source)) {
    translation.style.marginTop = "0.16em";
    translation.style.marginBottom = "0.42em";
  } else {
    translation.style.margin = "0 0 0 0.32em";
  }
}

function applyMatchedLayoutStyle(translation, source, style) {
  const rect = source.getBoundingClientRect();
  const layoutProperties = [
    "boxSizing",
    "display",
    "width",
    "maxWidth",
    "minWidth",
    "marginLeft",
    "marginRight",
    "paddingLeft",
    "paddingRight"
  ];

  for (const property of layoutProperties) {
    translation.style[property] = style[property];
  }

  translation.style.display = style.display === "list-item" ? "block" : style.display;
  if (rect.width > 0 && style.width === "auto") {
    translation.style.width = `${rect.width}px`;
  }
}

function getBilingualOpacity() {
  return clamp(Number(settings.bilingualOpacity) || 0.82, 0.45, 1);
}

function getBilingualMaxBlocks() {
  return Math.max(10, Math.min(Number(settings.bilingualMaxBlocks) || 180, 500));
}

function getBilingualMinCharacters() {
  return Math.max(2, Math.min(Number(settings.bilingualMinCharacters) || 18, 120));
}

function getElementText(element) {
  return normalizeReadableText(element.innerText || element.textContent);
}

function normalizeReadableText(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function insertAfter(anchor, node) {
  anchor.parentNode.insertBefore(node, anchor.nextSibling);
}

function getNextElement(anchor) {
  let sibling = anchor.nextSibling;
  while (sibling && sibling.nodeType !== Node.ELEMENT_NODE) {
    sibling = sibling.nextSibling;
  }
  return sibling;
}

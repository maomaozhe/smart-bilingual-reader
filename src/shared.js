(function initSBRShared(root) {
  const DEFAULT_BREEZE_URL = "http://127.0.0.1:8080";
  const DEFAULT_BREEZE_INSTRUCTION_ZH = "一位温柔知性的年轻女性，声音清亮柔和、吐字自然流畅，适合长时间听书与阅读网页。";
  const DEFAULT_BREEZE_INSTRUCTION_EN = "A warm, thoughtful young woman with a clear, smooth voice and a calm, natural reading delivery.";

  const BREEZE_PRESETS = {
    yujie_sultry: {
      cfgScale: 1.75,
      seed: 42,
      temperature: 0.85,
      zh: "成熟迷人的御姐女声，音色偏低沉微沙、带一丝轻柔气声与慵懒磁性，语速从容舒缓，尾音优雅撩人。",
      en: "A mature, sultry woman with a low, velvety, slightly breathy voice, speaking unhurriedly with effortless allure and warm intimacy.",
      previewZh: "这么晚了还在看文章呀？别着急，放轻松，让我慢慢读给你听。",
      previewEn: "Still reading this late? Sit back and relax, let me read this to you slowly."
    },
    yujie_cool: {
      cfgScale: 1.75,
      seed: 108,
      temperature: 0.8,
      zh: "成熟干练的高冷御姐女声，音色低沉清冷有质感，吐字利落克制，自带优雅从容的气场。",
      en: "A poised, sophisticated mature woman with a cool, rich alto voice, crisp articulation, and calm, commanding confidence.",
      previewZh: "重点我已经帮你标好了。认真听完这一段，不要走神。",
      previewEn: "I have already highlighted the key points. Listen closely and stay focused."
    },
    late_night_radio: {
      cfgScale: 1.75,
      seed: 77,
      temperature: 0.85,
      zh: "温柔贴耳的深夜电台女主播，声音轻缓柔软、富有呼吸感与亲密感，节奏舒缓治愈。",
      en: "An intimate late-night radio host with a soft, breathy, soothing female voice and a gentle, unhurried cadence.",
      previewZh: "夜深了，外面的风渐渐安静下来。戴上耳机，我们一起读完这一页吧。",
      previewEn: "The night is quiet now. Put on your headphones, and let us finish this page together."
    },
    gentle_intellectual: {
      cfgScale: 1.5,
      seed: 42,
      temperature: 0.85,
      zh: DEFAULT_BREEZE_INSTRUCTION_ZH,
      en: DEFAULT_BREEZE_INSTRUCTION_EN,
      previewZh: "你好，这是温柔知性女声的中文试听，音色自然清晰，适合日常网页双语阅读。",
      previewEn: "Hello, this is a warm and clear reading voice designed for comfortable bilingual browsing."
    },
    sweet_lively: {
      cfgScale: 1.75,
      seed: 21,
      temperature: 0.9,
      zh: "清脆甜美的年轻女孩，音色明亮柔和，语气轻快灵动、带微笑感，充满活力。",
      en: "A bright, sweet young woman with a melodic, lively voice and a warm, cheerful smile in her tone.",
      previewZh: "哇，这段内容写得真有意思！快听我给你念一遍吧。",
      previewEn: "Oh, this part is super interesting! Let me read it out loud for you."
    },
    deep_baritone: {
      cfgScale: 1.75,
      seed: 36,
      temperature: 0.85,
      zh: "低沉磁性的成熟男声，音色浑厚温暖、共鸣感强，语速稳重从容，宛如电影旁白与播客主播。",
      en: "A deep, velvety mature man with a warm, resonant baritone voice, speaking smoothly like a podcast narrator.",
      previewZh: "欢迎收听。真正决定阅读体验的，往往是声音里的温度与节奏。",
      previewEn: "Welcome back. What truly shapes a great reading experience is the warmth and rhythm of the voice."
    },
    warm_youth_male: {
      cfgScale: 1.5,
      seed: 19,
      temperature: 0.85,
      zh: "干净清朗的年轻男性，声音温和阳光、吐字清晰自然，听感轻松舒适。",
      en: "A clean, warm young man with a clear, friendly voice and relaxed, natural pacing.",
      previewZh: "嗨，这段资料我已经整理好了，我来帮你顺一遍核心思路。",
      previewEn: "Hey, I have the notes ready. Let me walk you through the main idea."
    },
    studio_bilingual: {
      cfgScale: 1.5,
      seed: 7,
      temperature: 0.75,
      zh: "标准清晰的专业播音女声，音色饱满端庄、断句精准，适合新闻、专栏与技术文章朗读。",
      en: "A polished bilingual news presenter with crisp diction, poised tone, and studio-grade clarity.",
      previewZh: "接下来为您播报本页核心内容，语言清晰流畅，适合深度专栏与技术文档。",
      previewEn: "Here is today's briefing, delivered with crisp diction and balanced studio pacing."
    }
  };

  const PODCAST_LLM_PRESETS = {
    deepseek: {
      baseUrl: "https://api.deepseek.com/v1",
      model: "deepseek-chat"
    },
    openai: {
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini"
    },
    dashscope: {
      baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
      model: "qwen-plus"
    },
    mimo: {
      baseUrl: "https://api.xiaomimimo.com/v1",
      model: "mimo-v2-flash"
    },
    openrouter: {
      baseUrl: "https://openrouter.ai/api/v1",
      model: "anthropic/claude-sonnet-4"
    },
    ollama: {
      baseUrl: "http://127.0.0.1:11434/v1",
      model: "qwen2.5:7b"
    },
    lmstudio: {
      baseUrl: "http://127.0.0.1:1234/v1",
      model: "local-model"
    }
  };

  const DEFAULT_SETTINGS = {
    provider: "google",
    targetLanguage: "zh-CN",
    libreTranslateUrl: "",
    libreTranslateApiKey: "",
    autoSpeakSelection: false,
    speakTranslatedText: false,
    speechRate: 1,
    speechPitch: 1,
    uiLanguage: "auto",
    ttsProvider: "browser",
    ttsFallbackToBrowser: true,
    breezeBaseUrl: DEFAULT_BREEZE_URL,
    breezeVoice: "",
    breezePreset: "yujie_sultry",
    breezeInstructionZh: BREEZE_PRESETS.yujie_sultry.zh,
    breezeInstructionEn: BREEZE_PRESETS.yujie_sultry.en,
    breezeDirection: "",
    breezeCfgScale: 1.75,
    breezeSeed: 42,
    breezeTemperature: 0,
    breezeTopP: 0,
    breezeTopK: 0,
    breezeRepetitionPenalty: 0,
    breezePrebufferSeconds: 0.9,
    breezeStream: true,
    podcastLlmPreset: "deepseek",
    podcastLlmBaseUrl: "https://api.deepseek.com/v1",
    podcastLlmApiKey: "",
    podcastLlmModel: "deepseek-chat",
    podcastLanguage: "zh-CN",
    podcastStyle: "deep_dive",
    podcastDuration: "medium",
    podcastCustomPrompt: "",
    mimoModel: "mimo-v2-tts",
    mimoApiKey: "",
    mimoSpeechLanguage: "auto",
    mimoVoice: "auto",
    mimoInstruction: "自然、清晰、适合阅读网页内容。",
    mimoAudioFormat: "mp3",
    bilingualStyleMode: "match",
    bilingualOpacity: 0.82,
    bilingualMaxBlocks: 180,
    bilingualMinCharacters: 18
  };

  function normalizeInput(text, maxLength = 4000) {
    const cleaned = String(text || "").replace(/\s+/g, " ").trim();
    return maxLength > 0 ? cleaned.slice(0, maxLength) : cleaned;
  }

  function detectSpeechLanguage(text) {
    const sample = String(text || "");
    const cjkMatches = sample.match(/[\u4e00-\u9fff]/g);
    const latinMatches = sample.match(/[A-Za-z]/g);
    const cjkCount = cjkMatches ? cjkMatches.length : 0;
    const latinCount = latinMatches ? latinMatches.length : 0;
    if (cjkCount === 0) {
      return "en";
    }
    if (latinCount === 0) {
      return "zh";
    }
    return cjkCount * 3 >= latinCount ? "zh" : "en";
  }

  function normalizeBreezeBaseUrl(rawUrl) {
    const candidate = String(rawUrl || DEFAULT_BREEZE_URL).trim() || DEFAULT_BREEZE_URL;
    let parsed;
    try {
      parsed = new URL(candidate);
    } catch (_) {
      throw new Error(`Invalid BreezeTTS2 URL: ${candidate}`);
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error(`Unsupported BreezeTTS2 protocol: ${parsed.protocol}`);
    }

    let pathname = parsed.pathname.replace(/\/+$/, "");
    pathname = pathname
      .replace(/\/v1\/audio\/speech$/i, "")
      .replace(/\/v1\/voices$/i, "")
      .replace(/\/health$/i, "")
      .replace(/\/v1$/i, "");

    return `${parsed.origin}${pathname}`;
  }

  function normalizeOpenAiBaseUrl(rawUrl) {
    const candidate = String(rawUrl || "").trim();
    if (!candidate) {
      throw new Error("Podcast LLM Base URL is not configured");
    }
    let parsed;
    try {
      parsed = new URL(candidate);
    } catch (_) {
      throw new Error(`Invalid LLM Base URL: ${candidate}`);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error(`Unsupported LLM URL protocol: ${parsed.protocol}`);
    }
    let pathname = parsed.pathname.replace(/\/+$/, "");
    pathname = pathname.replace(/\/chat\/completions$/i, "");
    return `${parsed.origin}${pathname}`;
  }

  function resolveBreezeInstruction(text, settings, languageOverride) {
    const voice = String(settings?.breezeVoice || "").trim();
    if (voice) {
      return String(settings?.breezeDirection || "").trim();
    }

    const language =
      languageOverride === "zh" || languageOverride === "en"
        ? languageOverride
        : detectSpeechLanguage(text);

    const zh = String(settings?.breezeInstructionZh ?? DEFAULT_BREEZE_INSTRUCTION_ZH).trim();
    const en = String(settings?.breezeInstructionEn ?? DEFAULT_BREEZE_INSTRUCTION_EN).trim();

    if (language === "zh") {
      return zh || DEFAULT_BREEZE_INSTRUCTION_ZH;
    }
    return en || DEFAULT_BREEZE_INSTRUCTION_EN;
  }

  function splitTextForTts(text, options = {}) {
    const raw = String(text || "").replace(/\r\n?/g, "\n").trim();
    if (!raw) {
      return [];
    }

    const cjkMaxChars = Number(options.cjkMaxChars) || 160;
    const latinMaxChars = Number(options.latinMaxChars) || 320;
    const paragraphs = raw
      .split(/\n+/)
      .map((part) => part.replace(/\s+/g, " ").trim())
      .filter(Boolean);

    const chunks = [];
    for (const paragraph of paragraphs) {
      const lang = detectSpeechLanguage(paragraph);
      const maxChars = lang === "zh" ? cjkMaxChars : latinMaxChars;
      if (paragraph.length <= maxChars) {
        chunks.push(paragraph);
        continue;
      }

      const sentences = splitIntoSentences(paragraph);
      let current = "";
      for (const sentence of sentences) {
        if (!sentence) {
          continue;
        }

        if (sentence.length > maxChars) {
          if (current) {
            chunks.push(current);
            current = "";
          }
          chunks.push(...splitLongSentence(sentence, maxChars));
          continue;
        }

        const joiner = current && !/[\u4e00-\u9fff]$/.test(current) ? " " : "";
        if (!current) {
          current = sentence;
        } else if (current.length + joiner.length + sentence.length <= maxChars) {
          current = `${current}${joiner}${sentence}`;
        } else {
          chunks.push(current);
          current = sentence;
        }
      }

      if (current) {
        chunks.push(current);
      }
    }

    return chunks.filter((item) => /[\p{L}\p{N}]/u.test(item));
  }

  function splitIntoSentences(text) {
    const result = [];
    let buffer = "";
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      buffer += ch;
      const next = text[i + 1] || "";
      const isCjkEnd = "。！？；…".includes(ch);
      const isLatinEnd = ".!?;".includes(ch) && (!next || /\s|["”’)\]]/.test(next));
      if (isCjkEnd || isLatinEnd) {
        if (next && /["”’)\]]/.test(next)) {
          buffer += next;
          i += 1;
        }
        const trimmed = buffer.trim();
        if (trimmed) {
          result.push(trimmed);
        }
        buffer = "";
      }
    }
    const tail = buffer.trim();
    if (tail) {
      result.push(tail);
    }
    return result;
  }

  function splitLongSentence(sentence, maxChars) {
    const parts = [];
    let rest = sentence.trim();
    while (rest.length > maxChars) {
      let cut = -1;
      for (let i = maxChars; i >= Math.floor(maxChars * 0.45); i -= 1) {
        if ("，,、：: ".includes(rest[i])) {
          cut = i + 1;
          break;
        }
      }
      if (cut <= 0) {
        cut = maxChars;
      }
      const head = rest.slice(0, cut).trim();
      if (head) {
        parts.push(head);
      }
      rest = rest.slice(cut).trim();
    }
    if (rest) {
      parts.push(rest);
    }
    return parts;
  }

  function encodeBase64(bytes) {
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const chunkSize = 0x8000;
    let binary = "";
    for (let i = 0; i < view.length; i += chunkSize) {
      const slice = view.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary);
  }

  function decodeBase64(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function pcm16ToWavBytes(pcmBytes, sampleRate = 24000, channels = 1) {
    const pcm = pcmBytes instanceof Uint8Array ? pcmBytes : new Uint8Array(pcmBytes);
    const wav = new Uint8Array(44 + pcm.byteLength);
    const view = new DataView(wav.buffer);
    const byteRate = sampleRate * channels * 2;
    const blockAlign = channels * 2;

    writeAscii(view, 0, "RIFF");
    view.setUint32(4, 36 + pcm.byteLength, true);
    writeAscii(view, 8, "WAVE");
    writeAscii(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeAscii(view, 36, "data");
    view.setUint32(40, pcm.byteLength, true);
    wav.set(pcm, 44);
    return wav;
  }

  function writeAscii(view, offset, text) {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  }

  root.SBRShared = {
    DEFAULT_BREEZE_URL,
    DEFAULT_BREEZE_INSTRUCTION_ZH,
    DEFAULT_BREEZE_INSTRUCTION_EN,
    BREEZE_PRESETS,
    PODCAST_LLM_PRESETS,
    DEFAULT_SETTINGS,
    normalizeInput,
    detectSpeechLanguage,
    normalizeBreezeBaseUrl,
    normalizeOpenAiBaseUrl,
    resolveBreezeInstruction,
    splitTextForTts,
    encodeBase64,
    decodeBase64,
    pcm16ToWavBytes
  };
})(typeof globalThis !== "undefined" ? globalThis : self);

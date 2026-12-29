const {
  DEFAULT_SETTINGS,
  BREEZE_PRESETS,
  PODCAST_LLM_PRESETS,
  detectSpeechLanguage,
  normalizeBreezeBaseUrl,
  encodeBase64,
  decodeBase64
} = globalThis.SBRShared;
const SBRAudio = globalThis.SBRAudio;

const I18N = {
  en: {
    appName: "Smart Bilingual Reader",
    subtitle: "Configure translation, bilingual page rendering, and reading behavior.",
    restoreDefaults: "Restore defaults",
    translation: "Translation",
    uiLanguage: "Interface language",
    langAuto: "Auto",
    langZh: "中文",
    langEn: "English",
    targetLanguage: "Target language",
    targetZhCn: "Chinese Simplified",
    targetZhTw: "Chinese Traditional",
    targetEn: "English",
    targetJa: "Japanese",
    targetKo: "Korean",
    targetFr: "French",
    targetDe: "German",
    targetEs: "Spanish",
    targetRu: "Russian",
    targetIt: "Italian",
    provider: "Provider",
    providerGoogle: "Google public endpoint",
    providerLibre: "LibreTranslate compatible endpoint",
    libreUrl: "LibreTranslate URL",
    libreApiKey: "LibreTranslate API key",
    testText: "Test text",
    testTranslation: "Test translation",
    bilingualPage: "Bilingual Page",
    translationStyle: "Translation style",
    styleMatch: "Match original style",
    styleSubtle: "Matched style with soft background",
    styleHighlight: "Matched style with blue text",
    translationOpacity: "Translation opacity",
    maxBlocks: "Maximum text blocks",
    minCharacters: "Minimum characters per block",
    speech: "Speech",
    ttsProvider: "TTS provider",
    ttsBrowser: "Browser built-in speech",
    ttsBreeze: "Local BreezeTTS2",
    ttsMimo: "Xiaomi MiMo TTS",
    breezeDetectedTip: "Local BreezeTTS2 server is running. Switch now to use custom voices and presets.",
    switchToBreeze: "Switch to Local BreezeTTS2",
    breezeStatusIdle: "Not checked",
    breezeStatusChecking: "Checking local server...",
    breezeStatusOnline: (sampleRate, count) => `Online · ${sampleRate} Hz · ${count} voice(s)`,
    breezeStatusOffline: (detail) => `Offline · ${detail}`,
    breezeCheckServer: "Check server & refresh voices",
    breezeOpenWebUi: "Open Web UI",
    breezeBaseUrl: "BreezeTTS2 URL",
    breezeVoice: "Voice source",
    breezeVoiceDesign: "Voice design (use preset / instructions)",
    breezeVoiceSavedTag: "saved",
    breezeVoiceCachedTag: "cached",
    breezeVoiceCustomTag: "configured",
    breezePreset: "Voice style preset",
    presetYujieSultry: "Sultry mature woman (velvety, breathy)",
    presetYujieCool: "Cool sophisticated woman (rich alto)",
    presetLateNight: "Late-night radio (soft, intimate)",
    presetGentle: "Gentle & clear (daily reading)",
    presetSweet: "Sweet & lively young woman",
    presetDeepBaritone: "Deep velvety baritone (male)",
    presetWarmMale: "Warm young man",
    presetStudio: "Bilingual news broadcaster",
    presetCustom: "Custom instructions",
    breezeSeed: "Voice seed (different seeds = different voices)",
    breezeRollSeed: "Roll seed",
    breezeCfgScale: "Style strength (CFG)",
    breezePrebufferSeconds: "Stream prebuffer (s)",
    breezeInstructionZh: "Chinese voice instruction",
    breezeInstructionEn: "English voice instruction",
    breezeDirection: "Delivery direction for saved voice (optional)",
    breezeStream: "Stream audio while generating (faster first audio)",
    breezeAdvanced: "Advanced sampling parameters (0 = model default)",
    breezeTemperature: "Temperature",
    breezeTopP: "Top-P",
    breezeTopK: "Top-K (0 = default 50)",
    breezeRepetitionPenalty: "Repetition penalty",
    breezeHint:
      "Tip: CFG 1.5–2.0 follows persona prompts (such as sultry/mature voice) much better than 1.0 without harshness. Roll the seed to audition different voices, then lock your favorite preview into BreezeTTS2's permanent voice library for 100% consistent timbre.",
    mimoModel: "MiMo model",
    mimoApiKey: "MiMo API Key",
    mimoSpeechLanguage: "Speech language",
    speechLangAuto: "Auto",
    speechLangZh: "Chinese",
    speechLangEn: "English",
    mimoVoice: "MiMo voice",
    voiceAuto: "Auto by language",
    voiceMimoDefault: "MiMo default",
    voiceDefaultZh: "Chinese female (v2)",
    voiceDefaultEn: "English female (v2)",
    voiceMia: "Mia (v2.5)",
    voiceChloe: "Chloe (v2.5)",
    voiceMilo: "Milo (v2.5)",
    voiceDean: "Dean (v2.5)",
    mimoInstruction: "MiMo speaking style",
    mimoAudioFormat: "MiMo audio format",
    speechPreviewTextPlain: "Custom preview text",
    speechPreviewTextLabel: "Custom preview text (BreezeTTS2 vocal tags: [笑], [叹气], (sigh), (laugh), (whispers))",
    previewZh: "Preview Chinese",
    previewEn: "Preview English",
    previewCustom: "Preview text above",
    rollAndPreview: "Roll new voice & preview",
    stopPreview: "Stop",
    savePreviewVoice: "Lock last preview as saved voice",
    savingVoice: "Saving voice to BreezeTTS2...",
    voiceSaved: (id, sec) => `Saved voice "${id}" (${sec.toFixed(1)}s) and selected it for future reading.`,
    previewing: (engine) => `[${engine}] Synthesizing & playing...`,
    previewDone: (engine) => `[${engine}] Preview finished.`,
    previewDoneBrowserHint: "[Browser built-in speech] Preview finished. To use Local BreezeTTS2, switch TTS provider above.",
    previewDoneWithSeed: (seed, sec) => `[Local BreezeTTS2 · Seed ${seed}] Preview finished (${sec.toFixed(1)}s). Like this voice? Lock it below.`,
    previewStopped: "Preview stopped.",
    autoSpeakSelection: "Read selected text automatically",
    speakTranslatedText: "Read translation automatically after selection",
    ttsFallbackToBrowser: "Fall back to browser speech if local or cloud TTS fails",
    speechRate: "Speech rate (browser speech)",
    speechPitch: "Speech pitch (browser speech)",
    save: "Save",
    saved: "Saved",
    defaultsRestored: "Defaults restored",
    translating: "Translating...",
    noTranslation: "No translation returned.",
    translationFailed: "Translation failed",
    defaultTag: "default",
    podcastSection: "AI Podcast Agent",
    podcastSectionHint:
      "Turn any technical blog or long article into a spoken podcast script via an OpenAI-compatible LLM (local Ollama/LM Studio or cloud API), then play the full episode or any single segment with BreezeTTS2 / MiMo / Browser speech.",
    podcastLlmPreset: "LLM provider preset",
    llmPresetDeepseek: "DeepSeek",
    llmPresetOpenai: "OpenAI",
    llmPresetDashscope: "Alibaba DashScope (Qwen)",
    llmPresetMimo: "Xiaomi MiMo (can reuse MiMo key)",
    llmPresetOpenrouter: "OpenRouter",
    llmPresetOllama: "Ollama (local, no API key needed)",
    llmPresetLmstudio: "LM Studio (local, no API key needed)",
    llmPresetCustom: "Custom OpenAI-compatible endpoint",
    podcastLlmModel: "LLM model",
    podcastLlmBaseUrl: "LLM Base URL",
    podcastLlmApiKey: "LLM API Key (optional for localhost)",
    podcastLanguage: "Podcast language",
    podcastLangZh: "Chinese (natural spoken)",
    podcastLangEn: "English",
    podcastLangBilingual: "Bilingual (ZH + EN terms/highlights)",
    podcastStyle: "Podcast style",
    podcastStyleDeep: "Deep technical / insight breakdown",
    podcastStyleCasual: "Casual storytelling",
    podcastStyleBrief: "Concise executive brief",
    podcastStyleLateNight: "Late-night radio storytelling",
    podcastDuration: "Episode length",
    podcastDurShort: "Short (4–6 segments)",
    podcastDurMedium: "Medium (7–10 segments)",
    podcastDurLong: "Deep (11–15 segments)",
    podcastCustomPrompt: "Default Agent editorial focus (optional)",
    testPodcastLlm: "Test LLM connection",
    testingLlm: "Testing LLM connection...",
    llmTestOk: (model, reply) => `Connected · ${model} replied: ${reply}`
  },
  "zh-CN": {
    appName: "Smart Bilingual Reader",
    subtitle: "配置翻译、双语网页渲染和朗读行为。",
    restoreDefaults: "恢复默认",
    translation: "翻译",
    uiLanguage: "界面语言",
    langAuto: "自动",
    langZh: "中文",
    langEn: "English",
    targetLanguage: "目标语言",
    targetZhCn: "简体中文",
    targetZhTw: "繁体中文",
    targetEn: "英语",
    targetJa: "日语",
    targetKo: "韩语",
    targetFr: "法语",
    targetDe: "德语",
    targetEs: "西班牙语",
    targetRu: "俄语",
    targetIt: "意大利语",
    provider: "翻译服务",
    providerGoogle: "Google 公共接口",
    providerLibre: "LibreTranslate 兼容接口",
    libreUrl: "LibreTranslate 地址",
    libreApiKey: "LibreTranslate API Key",
    testText: "测试文本",
    testTranslation: "测试翻译",
    bilingualPage: "双语网页",
    translationStyle: "译文样式",
    styleMatch: "匹配原文样式",
    styleSubtle: "匹配样式并添加浅色背景",
    styleHighlight: "匹配样式并使用蓝色文字",
    translationOpacity: "译文透明度",
    maxBlocks: "单页最大翻译块数",
    minCharacters: "每块最少字符数",
    speech: "朗读",
    ttsProvider: "朗读服务",
    ttsBrowser: "浏览器内置朗读",
    ttsBreeze: "本地 BreezeTTS2",
    ttsMimo: "小米 MiMo TTS",
    breezeDetectedTip: "检测到本地 BreezeTTS2 服务正在运行，可一键切换使用御姐/电台等本地音色。",
    switchToBreeze: "一键切换到本地 BreezeTTS2",
    breezeStatusIdle: "尚未检测",
    breezeStatusChecking: "正在检测本地服务...",
    breezeStatusOnline: (sampleRate, count) => `已连接 · ${sampleRate} Hz · ${count} 个音色`,
    breezeStatusOffline: (detail) => `未连接 · ${detail}`,
    breezeCheckServer: "检查服务并刷新音色",
    breezeOpenWebUi: "打开 Web UI",
    breezeBaseUrl: "BreezeTTS2 服务地址",
    breezeVoice: "声音来源",
    breezeVoiceDesign: "声音设计（按预设 / 指令生成）",
    breezeVoiceSavedTag: "已保存",
    breezeVoiceCachedTag: "缓存",
    breezeVoiceCustomTag: "当前已配置",
    breezePreset: "音色风格预设",
    presetYujieSultry: "魅力御姐 · 慵懒性感（低沉微沙、带气声）",
    presetYujieCool: "高冷御姐 · 霸气知性（清冷低音）",
    presetLateNight: "深夜电台 · 轻柔贴耳（温柔气声）",
    presetGentle: "温柔知性 · 清晰耐听（日常阅读）",
    presetSweet: "甜美少女 · 灵动活泼",
    presetDeepBaritone: "磁性低音 · 质感男声",
    presetWarmMale: "清朗温柔 · 青年男声",
    presetStudio: "专业播音 · 双语新闻",
    presetCustom: "自定义指令",
    breezeSeed: "声线种子（不同 Seed 会生成不同声线）",
    breezeRollSeed: "随机换声线",
    breezeCfgScale: "风格贴合度 (CFG)",
    breezePrebufferSeconds: "流式预缓冲 (秒)",
    breezeInstructionZh: "中文声音指令",
    breezeInstructionEn: "英文声音指令",
    breezeDirection: "已保存音色的语气指导（可选，留空为纯克隆）",
    breezeStream: "流式边生成边朗读（首音更快）",
    breezeAdvanced: "高级采样参数（0 表示使用模型默认值）",
    breezeTemperature: "采样温度 (Temperature)",
    breezeTopP: "Top-P",
    breezeTopK: "Top-K（0 = 默认 50）",
    breezeRepetitionPenalty: "重复惩罚 (Repetition Penalty)",
    breezeHint:
      "调音技巧：CFG 设为 1.5–2.0 会比 1.0 明显更贴合御姐/性感等人设且不易发糙；同一指令换不同 Seed 会出不同声线，试听到喜欢的声音后可直接在下方「锁定为固定音色」，之后每句话都保持完全一致的音色且速度更快。",
    mimoModel: "MiMo 模型",
    mimoApiKey: "MiMo API Key",
    mimoSpeechLanguage: "朗读语言",
    speechLangAuto: "自动",
    speechLangZh: "中文",
    speechLangEn: "英文",
    mimoVoice: "MiMo 音色",
    voiceAuto: "根据语言自动选择",
    voiceMimoDefault: "MiMo 默认音色",
    voiceDefaultZh: "中文女声 (v2)",
    voiceDefaultEn: "英文女声 (v2)",
    voiceMia: "Mia (v2.5)",
    voiceChloe: "Chloe (v2.5)",
    voiceMilo: "Milo (v2.5)",
    voiceDean: "Dean (v2.5)",
    mimoInstruction: "MiMo 朗读风格",
    mimoAudioFormat: "MiMo 音频格式",
    speechPreviewTextPlain: "自定义试听台词",
    speechPreviewTextLabel: "自定义试听台词（BreezeTTS2 支持气息/情绪标签：[笑]、[叹气]、(sigh)、(laugh)、(whispers)）",
    previewZh: "试听中文",
    previewEn: "试听英文",
    previewCustom: "试听上方台词",
    rollAndPreview: "随机换声线并试听",
    stopPreview: "停止试听",
    savePreviewVoice: "锁定当前声线为固定音色",
    savingVoice: "正在编码并保存到 BreezeTTS2 声音库...",
    voiceSaved: (id, sec) => `已保存固定音色「${id}」（${sec.toFixed(1)} 秒）并已自动切换使用。`,
    previewing: (engine) => `【${engine}】正在合成并播放...`,
    previewDone: (engine) => `【${engine}】试听完成。`,
    previewDoneBrowserHint: "【浏览器内置朗读】试听完成。当前未启用本地 BreezeTTS2，请在上方「朗读服务」下拉框切换为「本地 BreezeTTS2」。",
    previewDoneWithSeed: (seed, sec) => `【本地 BreezeTTS2 · Seed ${seed}】试听完成（${sec.toFixed(1)} 秒）。喜欢这个声线的话，可在下方命名并锁定为固定音色。`,
    previewStopped: "已停止试听。",
    autoSpeakSelection: "划词后自动朗读原文",
    speakTranslatedText: "划词翻译后自动朗读译文",
    ttsFallbackToBrowser: "本地或云端朗读失败时回退到浏览器朗读",
    speechRate: "朗读速度（浏览器内置）",
    speechPitch: "朗读音调（浏览器内置）",
    save: "保存",
    saved: "已保存",
    defaultsRestored: "已恢复默认",
    translating: "翻译中...",
    noTranslation: "没有返回译文。",
    translationFailed: "翻译失败",
    defaultTag: "默认",
    podcastSection: "AI 网页播客（Podcast Agent）",
    podcastSectionHint:
      "通过任意 OpenAI 兼容大模型（支持本地 Ollama / LM Studio 或 DeepSeek / OpenAI / 千问 / MiMo 等），像专业播客编辑一样先判断提炼长文与技术博客，重构为自然口语播客稿，再由 BreezeTTS2 / MiMo / 浏览器朗读整期或单段一键播放。",
    podcastLlmPreset: "大模型服务预设",
    llmPresetDeepseek: "DeepSeek",
    llmPresetOpenai: "OpenAI",
    llmPresetDashscope: "阿里云百炼 / 通义千问 (DashScope)",
    llmPresetMimo: "小米 MiMo（可复用上方 MiMo Key）",
    llmPresetOpenrouter: "OpenRouter",
    llmPresetOllama: "Ollama（本机运行，无需 API Key）",
    llmPresetLmstudio: "LM Studio（本机运行，无需 API Key）",
    llmPresetCustom: "自定义 OpenAI 兼容接口",
    podcastLlmModel: "模型名称",
    podcastLlmBaseUrl: "接口 Base URL",
    podcastLlmApiKey: "API Key（本地 localhost 可留空）",
    podcastLanguage: "播客语言",
    podcastLangZh: "中文精讲（保留必要英文术语）",
    podcastLangEn: "英文原声播客",
    podcastLangBilingual: "中英双语穿插",
    podcastStyle: "播客风格",
    podcastStyleDeep: "深度技术 / 观点拆解",
    podcastStyleCasual: "轻松自然的单人闲聊",
    podcastStyleBrief: "高效干货速览",
    podcastStyleLateNight: "深夜电台娓娓道来",
    podcastDuration: "节目篇幅",
    podcastDurShort: "精简（4–6 段）",
    podcastDurMedium: "标准（7–10 段）",
    podcastDurLong: "深度（11–15 段）",
    podcastCustomPrompt: "默认 Agent 编排侧重点（可选）",
    testPodcastLlm: "测试大模型连接",
    testingLlm: "正在测试大模型连接...",
    llmTestOk: (model, reply) => `连接成功 · 模型 ${model} 返回：${reply}`
  }
};

const fields = Object.fromEntries(
  Object.keys(DEFAULT_SETTINGS).map((key) => [key, document.getElementById(key)])
);
const saveButton = document.getElementById("save");
const resetButton = document.getElementById("reset");
const testButton = document.getElementById("testTranslate");
const previewZhButton = document.getElementById("previewZh");
const previewEnButton = document.getElementById("previewEn");
const previewCustomButton = document.getElementById("previewCustom");
const rollAndPreviewButton = document.getElementById("rollAndPreview");
const stopPreviewButton = document.getElementById("stopPreview");
const checkBreezeButton = document.getElementById("checkBreeze");
const openBreezeWebUiButton = document.getElementById("openBreezeWebUi");
const rollBreezeSeedButton = document.getElementById("rollBreezeSeed");
const breezeStatusNode = document.getElementById("breezeStatus");
const breezePresetWrap = document.getElementById("breezePresetWrap");
const breezeDesignFields = document.getElementById("breezeDesignFields");
const breezeDirectionWrap = document.getElementById("breezeDirectionWrap");
const breezeDetectBanner = document.getElementById("breezeDetectBanner");
const switchToBreezeButton = document.getElementById("switchToBreeze");
const speechPreviewLabel = document.getElementById("speechPreviewLabel");
const speechPreviewText = document.getElementById("speechPreviewText");
const vocalTagChips = document.getElementById("vocalTagChips");
const saveVoiceBar = document.getElementById("saveVoiceBar");
const saveVoiceName = document.getElementById("saveVoiceName");
const savePreviewVoiceButton = document.getElementById("savePreviewVoice");
const statusNode = document.getElementById("status");
const testText = document.getElementById("testText");
const testResult = document.getElementById("testResult");
const speechResult = document.getElementById("speechResult");
const testPodcastLlmButton = document.getElementById("testPodcastLlm");
const podcastLlmResult = document.getElementById("podcastLlmResult");

let cachedBreezeVoices = [];
let lastBreezeHealth = null;
let previewSessionId = 0;
let activePreviewHandle = null;
let activePreviewCtx = null;
let lastCapturedPreview = null;

loadSettings();
saveButton.addEventListener("click", saveSettings);
resetButton.addEventListener("click", resetSettings);
testButton.addEventListener("click", testTranslation);
previewZhButton.addEventListener("click", () => previewSpeech("zh"));
previewEnButton.addEventListener("click", () => previewSpeech("en"));
previewCustomButton.addEventListener("click", () => previewSpeech("custom"));
rollAndPreviewButton.addEventListener("click", () => {
  rollRandomSeed();
  const text = speechPreviewText.value.trim();
  void previewSpeech(text ? "custom" : "zh");
});
stopPreviewButton.addEventListener("click", () => {
  stopPreview();
  speechResult.textContent = t("previewStopped");
});
checkBreezeButton.addEventListener("click", () => void checkBreezeServer());
openBreezeWebUiButton.addEventListener("click", openBreezeWebUi);
rollBreezeSeedButton.addEventListener("click", () => {
  rollRandomSeed();
  void saveField(fields.breezeSeed);
});
switchToBreezeButton.addEventListener("click", async () => {
  fields.ttsProvider.value = "breeze";
  await saveField(fields.ttsProvider);
  updateProviderPanels();
  syncPreviewPlaceholder(true);
  void checkBreezeServer();
});
savePreviewVoiceButton.addEventListener("click", () => void saveLastPreviewAsVoice());
testPodcastLlmButton.addEventListener("click", () => void testPodcastLlm());

fields.podcastLlmPreset.addEventListener("change", () => {
  const preset = PODCAST_LLM_PRESETS[fields.podcastLlmPreset.value];
  if (preset) {
    fields.podcastLlmBaseUrl.value = preset.baseUrl;
    fields.podcastLlmModel.value = preset.model;
  }
  void saveSettings();
});
fields.podcastLlmBaseUrl.addEventListener("input", markLlmPresetCustom);
fields.podcastLlmModel.addEventListener("input", markLlmPresetCustom);

vocalTagChips.addEventListener("click", (event) => {
  const chip = event.target.closest("button[data-tag]");
  if (!chip) {
    return;
  }
  const tag = chip.dataset.tag;
  const start = speechPreviewText.selectionStart ?? speechPreviewText.value.length;
  const end = speechPreviewText.selectionEnd ?? start;
  const current = speechPreviewText.value;
  speechPreviewText.value = `${current.slice(0, start)}${tag}${current.slice(end)}`;
  speechPreviewText.focus();
  speechPreviewText.selectionStart = speechPreviewText.selectionEnd = start + tag.length;
});

fields.uiLanguage.addEventListener("change", async () => {
  const language = fields.uiLanguage.value;
  localize(resolveUiLanguage(language));
  renderBreezeVoices(fields.breezeVoice.value);
  renderBreezeStatus();
  updateRangeLabels();
  await chrome.storage.sync.set({ uiLanguage: language });
});
fields.targetLanguage.addEventListener("change", () => {
  if (fields.uiLanguage.value === "auto") {
    localize(resolveUiLanguage("auto"));
    renderBreezeVoices(fields.breezeVoice.value);
    renderBreezeStatus();
    updateRangeLabels();
  }
});
fields.provider.addEventListener("change", updateProviderPanels);
fields.ttsProvider.addEventListener("change", () => {
  updateProviderPanels();
  syncPreviewPlaceholder(true);
  if (fields.ttsProvider.value === "breeze") {
    void checkBreezeServer();
  }
});
fields.breezeVoice.addEventListener("change", updateBreezeVoiceMode);
fields.breezePreset.addEventListener("change", () => {
  applyBreezePreset(fields.breezePreset.value);
  void saveSettings();
});
fields.breezeInstructionZh.addEventListener("input", markPresetCustom);
fields.breezeInstructionEn.addEventListener("input", markPresetCustom);

for (const field of Object.values(fields)) {
  if (field?.type === "range") {
    field.addEventListener("input", () => {
      updateRangeLabels();
      void saveField(field);
    });
  } else if (field && field !== fields.breezePreset && field !== fields.podcastLlmPreset) {
    field.addEventListener("change", () => {
      void saveField(field);
    });
  }
}

window.addEventListener("pagehide", stopPreview);

async function loadSettings() {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  for (const [key, field] of Object.entries(fields)) {
    if (!field) {
      continue;
    }

    if (field.type === "checkbox") {
      field.checked = Boolean(settings[key]);
    } else {
      field.value = settings[key];
    }
  }

  localize(resolveUiLanguage(settings.uiLanguage));
  renderBreezeVoices(settings.breezeVoice);
  updateProviderPanels();
  updateRangeLabels();
  syncPreviewPlaceholder();

  if (settings.ttsProvider === "breeze") {
    void checkBreezeServer();
  } else {
    renderBreezeStatus();
    void probeLocalBreezeAvailability();
  }
}

async function probeLocalBreezeAvailability() {
  try {
    const response = await chrome.runtime.sendMessage({
      type: "checkBreezeHealth",
      options: { breezeBaseUrl: fields.breezeBaseUrl.value.trim() }
    });
    if (response?.ok && response.result?.ready && fields.ttsProvider.value !== "breeze") {
      cachedBreezeVoices = Array.isArray(response.result.voices) ? response.result.voices : [];
      renderBreezeVoices(fields.breezeVoice.value);
      lastBreezeHealth = {
        state: "online",
        sampleRate: response.result.sampleRate,
        voiceCount: cachedBreezeVoices.length,
        error: ""
      };
      renderBreezeStatus();
      breezeDetectBanner.hidden = false;
    }
  } catch (_) {
    /* local server offline; keep banner hidden */
  }
}

function applyBreezePreset(presetKey) {
  const preset = BREEZE_PRESETS[presetKey];
  if (!preset) {
    return;
  }

  fields.breezeInstructionZh.value = preset.zh;
  fields.breezeInstructionEn.value = preset.en;
  fields.breezeCfgScale.value = String(preset.cfgScale);
  fields.breezeSeed.value = String(preset.seed);
  if (typeof preset.temperature === "number") {
    fields.breezeTemperature.value = String(preset.temperature);
  }
  speechPreviewText.value = resolveUiLanguage(fields.uiLanguage.value) === "zh-CN"
    ? preset.previewZh
    : preset.previewEn;
  saveVoiceName.value = `${presetKey}_${preset.seed}`;
  updateRangeLabels();
}

function markPresetCustom() {
  if (fields.breezePreset.value !== "custom") {
    fields.breezePreset.value = "custom";
    void saveField(fields.breezePreset);
  }
}

function markLlmPresetCustom() {
  if (fields.podcastLlmPreset.value !== "custom") {
    fields.podcastLlmPreset.value = "custom";
    void saveField(fields.podcastLlmPreset);
  }
}

function syncPreviewPlaceholder(force = false) {
  if (!force && speechPreviewText.value.trim()) {
    return;
  }
  const isZh = resolveUiLanguage(fields.uiLanguage.value) === "zh-CN";
  if (fields.ttsProvider.value === "breeze") {
    const preset = BREEZE_PRESETS[fields.breezePreset.value] || BREEZE_PRESETS.yujie_sultry;
    speechPreviewText.value = isZh ? preset.previewZh : preset.previewEn;
  } else {
    speechPreviewText.value = isZh
      ? "你好，这是当前朗读服务的中文试听。"
      : "Hello, this is a speech preview for the current TTS provider.";
  }
}

function rollRandomSeed() {
  const nextSeed = Math.floor(Math.random() * 99999) + 1;
  fields.breezeSeed.value = String(nextSeed);
  const baseName = fields.breezePreset.value && fields.breezePreset.value !== "custom"
    ? fields.breezePreset.value
    : "voice";
  saveVoiceName.value = `${baseName}_${nextSeed}`;
}

function updateProviderPanels() {
  const translationProvider = fields.provider.value;
  for (const node of document.querySelectorAll("[data-translation-panel]")) {
    node.hidden = node.dataset.translationPanel !== translationProvider;
  }

  const ttsProvider = fields.ttsProvider.value;
  for (const panel of document.querySelectorAll("[data-tts-panel]")) {
    panel.hidden = panel.dataset.ttsPanel !== ttsProvider;
  }

  updateBreezeVoiceMode();
}

function updateBreezeVoiceMode() {
  const isBreeze = fields.ttsProvider.value === "breeze";
  const usingSavedVoice = Boolean(fields.breezeVoice.value.trim());

  if (breezeDetectBanner && isBreeze) {
    breezeDetectBanner.hidden = true;
  }
  if (vocalTagChips) {
    vocalTagChips.hidden = !isBreeze;
  }
  if (speechPreviewLabel) {
    const key = isBreeze ? "speechPreviewTextLabel" : "speechPreviewTextPlain";
    speechPreviewLabel.dataset.i18n = key;
    speechPreviewLabel.textContent = t(key);
  }
  if (breezePresetWrap) {
    breezePresetWrap.hidden = usingSavedVoice;
  }
  if (breezeDesignFields) {
    breezeDesignFields.hidden = usingSavedVoice;
  }
  if (breezeDirectionWrap) {
    breezeDirectionWrap.hidden = !usingSavedVoice;
  }
  if (rollAndPreviewButton) {
    rollAndPreviewButton.hidden = !isBreeze || usingSavedVoice;
  }
  if (saveVoiceBar) {
    saveVoiceBar.hidden = !isBreeze || usingSavedVoice || !lastCapturedPreview;
  }
}

function collectCurrentSettings() {
  const settings = {};
  for (const [key, field] of Object.entries(fields)) {
    if (!field) {
      continue;
    }

    if (field.type === "checkbox") {
      settings[key] = field.checked;
    } else if (field.type === "range" || field.type === "number") {
      settings[key] = Number(field.value);
    } else {
      settings[key] = field.value.trim();
    }
  }
  return settings;
}

async function saveSettings() {
  const settings = collectCurrentSettings();
  await chrome.storage.sync.set(settings);
  statusNode.textContent = t("saved");
  setTimeout(() => {
    statusNode.textContent = "";
  }, 1500);
}

async function saveField(field) {
  const entry = Object.entries(fields).find(([, current]) => current === field);
  if (!entry) {
    return;
  }

  const [key] = entry;
  let value;
  if (field.type === "checkbox") {
    value = field.checked;
  } else if (field.type === "range" || field.type === "number") {
    value = Number(field.value);
  } else {
    value = field.value.trim();
  }

  await chrome.storage.sync.set({ [key]: value });
}

async function resetSettings() {
  stopPreview();
  lastCapturedPreview = null;
  await chrome.storage.sync.set(DEFAULT_SETTINGS);
  lastBreezeHealth = null;
  cachedBreezeVoices = [];
  speechPreviewText.value = "";
  await loadSettings();
  statusNode.textContent = t("defaultsRestored");
  setTimeout(() => {
    statusNode.textContent = "";
  }, 1500);
}

async function checkBreezeServer() {
  lastBreezeHealth = { state: "checking" };
  renderBreezeStatus();
  checkBreezeButton.disabled = true;

  try {
    await saveField(fields.breezeBaseUrl);
    const response = await chrome.runtime.sendMessage({
      type: "checkBreezeHealth",
      options: {
        breezeBaseUrl: fields.breezeBaseUrl.value.trim()
      }
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Health check failed");
    }

    const result = response.result;
    cachedBreezeVoices = Array.isArray(result.voices) ? result.voices : [];
    renderBreezeVoices(fields.breezeVoice.value);
    lastBreezeHealth = {
      state: result.ready ? "online" : "offline",
      sampleRate: result.sampleRate,
      voiceCount: cachedBreezeVoices.length,
      error: result.ready ? "" : `status=${result.status}`
    };
  } catch (error) {
    lastBreezeHealth = {
      state: "offline",
      error: error?.message || "Unavailable"
    };
  } finally {
    checkBreezeButton.disabled = false;
    renderBreezeStatus();
  }
}

function renderBreezeStatus() {
  if (!breezeStatusNode) {
    return;
  }

  breezeStatusNode.classList.remove("is-online", "is-offline");
  if (!lastBreezeHealth) {
    breezeStatusNode.textContent = t("breezeStatusIdle");
    return;
  }

  if (lastBreezeHealth.state === "checking") {
    breezeStatusNode.textContent = t("breezeStatusChecking");
    return;
  }

  if (lastBreezeHealth.state === "online") {
    breezeStatusNode.classList.add("is-online");
    breezeStatusNode.textContent = t("breezeStatusOnline", lastBreezeHealth.sampleRate, lastBreezeHealth.voiceCount);
    return;
  }

  breezeStatusNode.classList.add("is-offline");
  breezeStatusNode.textContent = t("breezeStatusOffline", lastBreezeHealth.error || "offline");
}

function renderBreezeVoices(selectedVoice = "") {
  populateVoiceSelect(fields.breezeVoice, selectedVoice, t("breezeVoiceDesign"));
  updateBreezeVoiceMode();
}

function populateVoiceSelect(select, selectedVoice, defaultLabel) {
  if (!select) {
    return;
  }

  const current = String(selectedVoice || "").trim();
  select.replaceChildren();

  const designOption = document.createElement("option");
  designOption.value = "";
  designOption.textContent = defaultLabel;
  select.append(designOption);

  let foundCurrent = current === "";
  for (const voice of cachedBreezeVoices) {
    const option = document.createElement("option");
    option.value = voice.id;
    const tag = voice.saved ? t("breezeVoiceSavedTag") : t("breezeVoiceCachedTag");
    const duration = voice.seconds ? ` · ${voice.seconds.toFixed(1)}s` : "";
    const desc = voice.description ? ` — ${voice.description.slice(0, 40)}` : "";
    option.textContent = `${voice.id} (${tag}${duration})${desc}`;
    select.append(option);
    if (voice.id === current) {
      foundCurrent = true;
    }
  }

  if (current && !foundCurrent) {
    const customOption = document.createElement("option");
    customOption.value = current;
    customOption.textContent = `${current} (${t("breezeVoiceCustomTag")})`;
    select.append(customOption);
  }

  select.value = current;
}

function openBreezeWebUi() {
  try {
    const baseUrl = normalizeBreezeBaseUrl(fields.breezeBaseUrl.value);
    window.open(`${baseUrl}/`, "_blank", "noopener");
  } catch (error) {
    speechResult.textContent = error.message;
  }
}

async function saveLastPreviewAsVoice() {
  if (!lastCapturedPreview?.pcmBytes?.byteLength) {
    return;
  }

  const rawName = saveVoiceName.value.trim() || `${fields.breezePreset.value || "voice"}_${fields.breezeSeed.value || 42}`;
  const safeName = rawName.replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 64) || "custom_voice";
  saveVoiceName.value = safeName;

  savePreviewVoiceButton.disabled = true;
  speechResult.textContent = t("savingVoice");

  try {
    const response = await chrome.runtime.sendMessage({
      type: "saveBreezeVoice",
      payload: {
        breezeBaseUrl: fields.breezeBaseUrl.value.trim(),
        name: safeName,
        refText: lastCapturedPreview.text,
        description: lastCapturedPreview.description,
        sampleRate: lastCapturedPreview.sampleRate,
        pcmBase64: encodeBase64(lastCapturedPreview.pcmBytes)
      }
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Failed to save voice");
    }

    const saved = response.result;
    await checkBreezeServer();
    fields.breezeVoice.value = saved.id;
    await saveField(fields.breezeVoice);
    updateBreezeVoiceMode();
    speechResult.textContent = t("voiceSaved", saved.id, saved.seconds);
  } catch (error) {
    speechResult.textContent = error.message;
  } finally {
    savePreviewVoiceButton.disabled = false;
  }
}

async function testPodcastLlm() {
  podcastLlmResult.textContent = t("testingLlm");
  testPodcastLlmButton.disabled = true;
  try {
    await saveSettings();
    const response = await chrome.runtime.sendMessage({
      type: "testPodcastLlm",
      options: collectCurrentSettings()
    });
    if (!response?.ok) {
      throw new Error(response?.error || "LLM test failed");
    }
    podcastLlmResult.textContent = t("llmTestOk", response.result.model, response.result.reply);
  } catch (error) {
    podcastLlmResult.textContent = error.message;
  } finally {
    testPodcastLlmButton.disabled = false;
  }
}

async function testTranslation() {
  testResult.textContent = t("translating");
  try {
    await saveSettings();
    const response = await chrome.runtime.sendMessage({
      type: "translate",
      text: testText.value
    });

    if (!response?.ok) {
      throw new Error(response?.error || t("translationFailed"));
    }

    testResult.textContent = response.result.translated || t("noTranslation");
  } catch (error) {
    testResult.textContent = error.message;
  }
}

function stopPreview() {
  previewSessionId += 1;
  if (activePreviewHandle) {
    try {
      activePreviewHandle.stop();
    } catch (_) {
      /* ignore */
    }
    activePreviewHandle = null;
  }
  if (activePreviewCtx) {
    try {
      if (activePreviewCtx.state !== "closed") {
        void activePreviewCtx.close();
      }
    } catch (_) {
      /* ignore */
    }
    activePreviewCtx = null;
  }
  window.speechSynthesis.cancel();
}

async function previewSpeech(mode) {
  stopPreview();
  const sessionId = previewSessionId;
  const isCancelled = () => sessionId !== previewSessionId;

  const provider = fields.ttsProvider.value;
  const engineName = provider === "breeze"
    ? t("ttsBreeze")
    : provider === "mimo"
      ? t("ttsMimo")
      : t("ttsBrowser");
  speechResult.textContent = t("previewing", engineName);

  const preset = BREEZE_PRESETS[fields.breezePreset.value] || BREEZE_PRESETS.yujie_sultry;
  let text;
  let language;

  if (mode === "custom") {
    text = speechPreviewText.value.trim() || preset.previewZh;
    language = detectSpeechLanguage(text);
  } else if (mode === "zh") {
    text = provider === "breeze" ? preset.previewZh : "你好，这是当前朗读服务的中文试听。";
    language = "zh";
    speechPreviewText.value = text;
  } else {
    text = provider === "breeze" ? preset.previewEn : "Hello, this is an English speech preview.";
    language = "en";
    speechPreviewText.value = text;
  }

  let ctx = null;
  if (provider === "breeze" || provider === "mimo") {
    ctx = SBRAudio.createAudioContext();
    activePreviewCtx = ctx;
  }

  try {
    await saveSettings();
    if (isCancelled()) {
      return;
    }

    const currentSettings = collectCurrentSettings();

    if (provider === "browser") {
      await new Promise((resolve) => {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = Number(currentSettings.speechRate) || 1;
        utterance.pitch = Number(currentSettings.speechPitch) || 1;
        utterance.lang = language === "zh" ? "zh-CN" : "en-US";
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      });
      if (!isCancelled()) {
        speechResult.textContent = t("previewDoneBrowserHint");
      }
      return;
    }

    if (provider === "breeze") {
      const options = {
        ...currentSettings,
        speechLanguage: language,
        prebufferSeconds: Number(currentSettings.breezePrebufferSeconds) || 0.9
      };

      let pcmBytes = null;
      let sampleRate = 24000;

      if (currentSettings.breezeStream) {
        const handle = SBRAudio.playBreezeStream(ctx, text, options, { isCancelled });
        activePreviewHandle = handle;
        const result = await handle.promise;
        if (!result?.cancelled) {
          pcmBytes = result?.pcmBytes || null;
          sampleRate = result?.sampleRate || 24000;
        }
      } else {
        const response = await chrome.runtime.sendMessage({
          type: "synthesizeSpeech",
          text,
          options
        });
        if (isCancelled()) {
          return;
        }
        if (!response?.ok) {
          throw new Error(response?.error || "BreezeTTS2 preview failed");
        }
        pcmBytes = decodeBase64(response.result.audioBase64);
        sampleRate = response.result.sampleRate || 24000;
        const handle = SBRAudio.playPcm16Buffer(ctx, pcmBytes, sampleRate, { isCancelled });
        activePreviewHandle = handle;
        await handle.promise;
      }

      if (!isCancelled()) {
        if (pcmBytes && pcmBytes.byteLength > 0 && !currentSettings.breezeVoice) {
          const seconds = pcmBytes.byteLength / (sampleRate * 2);
          lastCapturedPreview = {
            pcmBytes,
            sampleRate,
            text,
            description: language === "zh" ? currentSettings.breezeInstructionZh : currentSettings.breezeInstructionEn
          };
          if (!saveVoiceName.value.trim()) {
            const prefix = currentSettings.breezePreset && currentSettings.breezePreset !== "custom"
              ? currentSettings.breezePreset
              : "voice";
            saveVoiceName.value = `${prefix}_${currentSettings.breezeSeed}`;
          }
          updateBreezeVoiceMode();
          speechResult.textContent = t("previewDoneWithSeed", currentSettings.breezeSeed, seconds);
        } else {
          speechResult.textContent = t("previewDone", engineName);
        }
      }
      return;
    }

    const response = await chrome.runtime.sendMessage({
      type: "synthesizeSpeech",
      text,
      options: {
        ...currentSettings,
        mimoSpeechLanguage: language
      }
    });

    if (isCancelled()) {
      return;
    }

    if (!response?.ok) {
      throw new Error(response?.error || "Speech synthesis failed");
    }

    const bytes = decodeBase64(response.result.audioBase64);
    const handle = SBRAudio.playEncodedBuffer(ctx, bytes.buffer, { isCancelled });
    activePreviewHandle = handle;
    await handle.promise;
    if (!isCancelled()) {
      speechResult.textContent = t("previewDone", engineName);
    }
  } catch (error) {
    if (!isCancelled()) {
      speechResult.textContent = error.message;
    }
  } finally {
    if (sessionId === previewSessionId) {
      activePreviewHandle = null;
      if (ctx) {
        try {
          if (ctx.state !== "closed") {
            void ctx.close();
          }
        } catch (_) {
          /* ignore */
        }
        if (activePreviewCtx === ctx) {
          activePreviewCtx = null;
        }
      }
    }
  }
}

function updateRangeLabels() {
  const zeroDefaultFields = new Set([
    "breezeTemperature",
    "breezeTopP",
    "breezeRepetitionPenalty"
  ]);

  for (const label of document.querySelectorAll("[data-value-for]")) {
    const key = label.dataset.valueFor;
    const field = fields[key];
    if (!field) {
      label.textContent = "";
      continue;
    }
    if (zeroDefaultFields.has(key) && Number(field.value) === 0) {
      label.textContent = `(${t("defaultTag")})`;
    } else {
      label.textContent = `(${field.value})`;
    }
  }
}

function localize(language) {
  document.documentElement.lang = language === "zh-CN" ? "zh-CN" : "en";
  for (const node of document.querySelectorAll("[data-i18n]")) {
    const value = I18N[language][node.dataset.i18n] || I18N.en[node.dataset.i18n];
    if (typeof value === "string") {
      node.textContent = value;
    }
  }
}

function resolveUiLanguage(language) {
  if (language === "en" || language === "zh-CN") {
    return language;
  }

  if (fields.targetLanguage?.value?.startsWith("zh")) {
    return "zh-CN";
  }

  return navigator.language?.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
}

function t(key, ...args) {
  const dict = I18N[resolveUiLanguage(fields.uiLanguage.value)] || I18N.en;
  const value = dict[key] || I18N.en[key] || key;
  return typeof value === "function" ? value(...args) : value;
}

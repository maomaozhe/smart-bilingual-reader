(function initSBRPodcast(root) {
  const SKIP_CONTAINER_SELECTOR = [
    "nav",
    "header",
    "footer",
    "aside",
    "[role='navigation']",
    "[role='banner']",
    "[role='contentinfo']",
    "[role='complementary']",
    ".sbr-selection-card",
    ".sbr-podcast-drawer",
    ".sbr-page-toast",
    ".sbr-bilingual-translation"
  ].join(",");

  const MAIN_CANDIDATE_SELECTORS = [
    "article",
    "main article",
    "[role='main'] article",
    "main",
    "[role='main']",
    ".post-content",
    ".article-content",
    ".entry-content",
    ".markdown-body",
    ".prose"
  ];

  const I18N = {
    en: {
      drawerTitle: "AI Podcast",
      openOptions: "Settings",
      close: "Close",
      styleDeepDive: "Deep Dive",
      styleCasual: "Casual Chat",
      styleBrief: "Quick Brief",
      styleLateNight: "Late-Night Radio",
      langZh: "Chinese",
      langEn: "English",
      langBilingual: "Bilingual",
      durShort: "Short",
      durMedium: "Medium",
      durLong: "Long",
      focusPlaceholder: "Optional focus (e.g. emphasize practical tips & pitfalls, skip marketing fluff)",
      generate: "Generate Podcast Script",
      regenerate: "Regenerate",
      generating: "Agent is reading the article and crafting a podcast script...",
      playAll: "Play Episode",
      stopPlayback: "Stop",
      copyScript: "Copy Script",
      copied: "Copied",
      angleLabel: "Agent Editorial Angle",
      playSegment: "Play this segment",
      stopSegment: "Stop",
      playFromHere: "Play from here",
      playingStatus: (idx, total) => `Playing segment ${idx}/${total}`,
      readyStatus: (count) => `Ready · ${count} segments (click any segment to play)`,
      configureLlm: "Open Options to configure LLM",
      emptyHint: "Click \"Generate Podcast Script\" to let the Agent digest this page into a natural solo spoken podcast (not a literal translation).",
      sourceInfo: (chars) => `Extracted ~${chars} chars from current page`
    },
    "zh-CN": {
      drawerTitle: "AI 网页播客",
      openOptions: "配置",
      close: "关闭",
      styleDeepDive: "深度拆解",
      styleCasual: "轻松闲聊",
      styleBrief: "干货速览",
      styleLateNight: "深夜电台",
      langZh: "中文",
      langEn: "英文",
      langBilingual: "中英穿插",
      durShort: "精简",
      durMedium: "标准",
      durLong: "深度",
      focusPlaceholder: "可选：给 Agent 的侧重点（例如：重点讲实战技巧与踩坑，去掉营销废话）",
      generate: "生成播客稿",
      regenerate: "重新生成",
      generating: "Agent 正在阅读全文并判断编排播客稿...",
      playAll: "播放整期",
      stopPlayback: "停止播放",
      copyScript: "复制文稿",
      copied: "已复制",
      angleLabel: "Agent 编排判断",
      playSegment: "播放这一段",
      stopSegment: "停止",
      playFromHere: "从此段连播",
      playingStatus: (idx, total) => `正在播放第 ${idx}/${total} 段`,
      readyStatus: (count) => `已生成 ${count} 段播客稿（每段均可一键播放）`,
      configureLlm: "去选项页配置 LLM",
      emptyHint: "点击「生成播客稿」，Agent 会先理解文章主线、筛选干货并重构为自然口语化的单人播客稿（不是机械翻译），支持整期连播与每段一键播放。",
      sourceInfo: (chars) => `已提取当前正文约 ${chars} 字`
    }
  };

  function extractArticleFromPage() {
    const title = (
      document.querySelector("article h1, main h1, h1")?.innerText ||
      document.title ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim();

    let container = findBestArticleContainer();
    if (!container) {
      container = document.body;
    }

    const lines = [];
    const seenText = new Set();
    const nodes = container.querySelectorAll("h1, h2, h3, h4, p, li, blockquote, pre");

    for (const node of nodes) {
      if (node.closest(SKIP_CONTAINER_SELECTOR)) {
        continue;
      }
      if (!isElementVisible(node)) {
        continue;
      }

      const tag = node.tagName;
      if (tag === "PRE") {
        const snippet = String(node.innerText || node.textContent || "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 180);
        if (snippet.length >= 12) {
          lines.push(`[Code example: ${snippet}]`);
        }
        continue;
      }

      // Skip list items that contain nested paragraphs already collected, or duplicate nested blocks
      if (tag === "LI" && node.querySelector("p")) {
        continue;
      }

      const text = String(node.innerText || node.textContent || "")
        .replace(/\s+/g, " ")
        .trim();
      if (text.length < 10) {
        continue;
      }
      if (seenText.has(text)) {
        continue;
      }
      seenText.add(text);

      if (/^H[1-4]$/.test(tag)) {
        lines.push(`\n## ${text}`);
      } else if (tag === "BLOCKQUOTE") {
        lines.push(`> ${text}`);
      } else if (tag === "LI") {
        lines.push(`- ${text}`);
      } else {
        lines.push(text);
      }
    }

    let content = lines.join("\n").trim();
    if (content.length < 100 && container) {
      content = String(container.innerText || "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }

    return {
      title,
      url: window.location.href,
      content: content.slice(0, 18000)
    };
  }

  function findBestArticleContainer() {
    let best = null;
    let bestScore = 0;

    for (const selector of MAIN_CANDIDATE_SELECTORS) {
      for (const el of document.querySelectorAll(selector)) {
        if (el.closest(SKIP_CONTAINER_SELECTOR) || !isElementVisible(el)) {
          continue;
        }
        const paragraphs = el.querySelectorAll("p, li");
        let textLen = 0;
        for (const p of paragraphs) {
          if (!p.closest(SKIP_CONTAINER_SELECTOR)) {
            textLen += (p.innerText || "").trim().length;
          }
        }
        const score = textLen + (el.tagName === "ARTICLE" ? 300 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = el;
        }
      }
    }

    return bestScore >= 160 ? best : document.body;
  }

  function isElementVisible(element) {
    if (!element) {
      return false;
    }
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
      return false;
    }
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function createPodcastController(hooks) {
    let drawer = null;
    let currentScript = null;
    let isGenerating = false;
    let activeSegmentIndex = -1;
    let isPlayingPodcast = false;

    function t(key, ...args) {
      const lang = hooks.resolveUiLanguage();
      const dict = I18N[lang] || I18N.en;
      const val = dict[key] || I18N.en[key] || key;
      return typeof val === "function" ? val(...args) : val;
    }

    function ensureDrawer() {
      if (drawer) {
        return drawer;
      }

      drawer = document.createElement("aside");
      drawer.className = "sbr-podcast-drawer";
      drawer.hidden = true;
      drawer.innerHTML = `
        <div class="sbr-podcast-header">
          <div class="sbr-podcast-title-wrap">
            <span class="sbr-podcast-icon" aria-hidden="true">🎙</span>
            <strong class="sbr-podcast-heading"></strong>
          </div>
          <div class="sbr-podcast-header-actions">
            <button type="button" class="sbr-podcast-ghost" data-action="open-options"></button>
            <button type="button" class="sbr-podcast-close" data-action="close" aria-label="Close">×</button>
          </div>
        </div>

        <div class="sbr-podcast-controls">
          <div class="sbr-podcast-select-row">
            <select data-field="podcastStyle">
              <option value="deep_dive"></option>
              <option value="casual"></option>
              <option value="brief"></option>
              <option value="late_night"></option>
            </select>
            <select data-field="podcastLanguage">
              <option value="zh-CN"></option>
              <option value="en"></option>
              <option value="bilingual"></option>
            </select>
            <select data-field="podcastDuration">
              <option value="short"></option>
              <option value="medium"></option>
              <option value="long"></option>
            </select>
          </div>

          <input type="text" class="sbr-podcast-focus" data-field="podcastCustomPrompt">

          <div class="sbr-podcast-generate-row">
            <button type="button" class="sbr-podcast-primary" data-action="generate"></button>
            <span class="sbr-podcast-source-info"></span>
          </div>
        </div>

        <div class="sbr-podcast-error" hidden>
          <span class="sbr-podcast-error-text"></span>
          <button type="button" class="sbr-podcast-ghost" data-action="open-options"></button>
        </div>

        <div class="sbr-podcast-body">
          <div class="sbr-podcast-empty"></div>
          <div class="sbr-podcast-episode" hidden>
            <div class="sbr-podcast-meta">
              <h3 class="sbr-podcast-ep-title"></h3>
              <p class="sbr-podcast-ep-summary"></p>
              <div class="sbr-podcast-angle" hidden>
                <span class="sbr-podcast-angle-label"></span>
                <span class="sbr-podcast-angle-text"></span>
              </div>
            </div>

            <div class="sbr-podcast-toolbar">
              <button type="button" class="sbr-podcast-primary" data-action="toggle-play-all"></button>
              <button type="button" class="sbr-podcast-ghost" data-action="copy-script"></button>
              <span class="sbr-podcast-status"></span>
            </div>

            <div class="sbr-podcast-segments"></div>
          </div>
        </div>
      `;

      drawer.addEventListener("mousedown", (e) => e.stopPropagation());
      drawer.addEventListener("mouseup", (e) => e.stopPropagation());

      drawer.addEventListener("click", (event) => {
        const actionEl = event.target.closest("[data-action]");
        if (!actionEl) {
          return;
        }
        const action = actionEl.dataset.action;

        if (action === "close") {
          hide();
        } else if (action === "open-options") {
          void hooks.openOptionsPage();
        } else if (action === "generate") {
          void generate();
        } else if (action === "toggle-play-all") {
          if (isPlayingPodcast) {
            hooks.stopSpeech();
          } else if (currentScript?.segments?.length) {
            void playSegmentsFrom(0, true);
          }
        } else if (action === "copy-script") {
          void copyFullScript(actionEl);
        } else if (action === "play-segment") {
          const index = Number(actionEl.dataset.index);
          if (isPlayingPodcast && activeSegmentIndex === index) {
            hooks.stopSpeech();
          } else {
            void playSegmentsFrom(index, false);
          }
        } else if (action === "play-from-here") {
          const index = Number(actionEl.dataset.index);
          void playSegmentsFrom(index, true);
        }
      });

      drawer.addEventListener("change", (event) => {
        const field = event.target.closest("[data-field]");
        if (!field) {
          return;
        }
        const key = field.dataset.field;
        const value = field.value.trim();
        hooks.updateSetting(key, value);
      });

      document.documentElement.append(drawer);
      syncFromSettings();
      localizeDrawer();
      return drawer;
    }

    function syncFromSettings() {
      if (!drawer) {
        return;
      }
      const settings = hooks.getSettings();
      for (const el of drawer.querySelectorAll("[data-field]")) {
        const key = el.dataset.field;
        if (settings[key] !== undefined) {
          el.value = settings[key];
        }
      }
    }

    function localizeDrawer() {
      if (!drawer) {
        return;
      }
      drawer.querySelector(".sbr-podcast-heading").textContent = t("drawerTitle");
      drawer.querySelector(".sbr-podcast-header-actions [data-action='open-options']").textContent = t("openOptions");
      drawer.querySelector(".sbr-podcast-close").title = t("close");
      drawer.querySelector(".sbr-podcast-error [data-action='open-options']").textContent = t("configureLlm");

      const setOption = (field, val, key) => {
        const opt = drawer.querySelector(`[data-field='${field}'] option[value='${val}']`);
        if (opt) opt.textContent = t(key);
      };
      setOption("podcastStyle", "deep_dive", "styleDeepDive");
      setOption("podcastStyle", "casual", "styleCasual");
      setOption("podcastStyle", "brief", "styleBrief");
      setOption("podcastStyle", "late_night", "styleLateNight");
      setOption("podcastLanguage", "zh-CN", "langZh");
      setOption("podcastLanguage", "en", "langEn");
      setOption("podcastLanguage", "bilingual", "langBilingual");
      setOption("podcastDuration", "short", "durShort");
      setOption("podcastDuration", "medium", "durMedium");
      setOption("podcastDuration", "long", "durLong");

      drawer.querySelector("[data-field='podcastCustomPrompt']").placeholder = t("focusPlaceholder");
      drawer.querySelector(".sbr-podcast-empty").textContent = t("emptyHint");
      drawer.querySelector(".sbr-podcast-angle-label").textContent = t("angleLabel");
      updateGenerateButton();
      updatePlaybackUi();
    }

    function updateGenerateButton() {
      if (!drawer) {
        return;
      }
      const btn = drawer.querySelector("[data-action='generate']");
      btn.disabled = isGenerating;
      if (isGenerating) {
        btn.textContent = t("generating");
      } else {
        btn.textContent = currentScript ? t("regenerate") : t("generate");
      }
    }

    function showError(message) {
      if (!drawer) {
        return;
      }
      const box = drawer.querySelector(".sbr-podcast-error");
      const text = drawer.querySelector(".sbr-podcast-error-text");
      if (!message) {
        box.hidden = true;
        text.textContent = "";
      } else {
        text.textContent = message;
        box.hidden = false;
      }
    }

    async function generate() {
      if (isGenerating) {
        return;
      }
      ensureDrawer();
      hooks.stopSpeech();
      showError("");

      const article = extractArticleFromPage();
      drawer.querySelector(".sbr-podcast-source-info").textContent = t("sourceInfo", article.content.length);

      isGenerating = true;
      updateGenerateButton();

      const overrides = {
        podcastStyle: drawer.querySelector("[data-field='podcastStyle']").value,
        podcastLanguage: drawer.querySelector("[data-field='podcastLanguage']").value,
        podcastDuration: drawer.querySelector("[data-field='podcastDuration']").value,
        podcastCustomPrompt: drawer.querySelector("[data-field='podcastCustomPrompt']").value.trim()
      };

      try {
        const script = await hooks.generatePodcastScript(article, overrides);
        currentScript = script;
        activeSegmentIndex = -1;
        renderEpisode();
      } catch (error) {
        showError(error?.message || "Failed to generate podcast script.");
      } finally {
        isGenerating = false;
        updateGenerateButton();
      }
    }

    function renderEpisode() {
      if (!drawer || !currentScript) {
        return;
      }
      drawer.querySelector(".sbr-podcast-empty").hidden = true;
      drawer.querySelector(".sbr-podcast-episode").hidden = false;
      drawer.querySelector(".sbr-podcast-ep-title").textContent = currentScript.title;
      drawer.querySelector(".sbr-podcast-ep-summary").textContent = currentScript.summary || "";

      const angleWrap = drawer.querySelector(".sbr-podcast-angle");
      if (currentScript.angle) {
        angleWrap.hidden = false;
        drawer.querySelector(".sbr-podcast-angle-text").textContent = currentScript.angle;
      } else {
        angleWrap.hidden = true;
      }

      const list = drawer.querySelector(".sbr-podcast-segments");
      list.replaceChildren();

      currentScript.segments.forEach((seg, idx) => {
        const card = document.createElement("div");
        card.className = "sbr-podcast-segment";
        card.dataset.index = String(idx);

        const numLabel = String(idx + 1).padStart(2, "0");
        card.innerHTML = `
          <div class="sbr-podcast-seg-head">
            <span class="sbr-podcast-seg-num"></span>
            <span class="sbr-podcast-seg-title"></span>
            <div class="sbr-podcast-seg-actions">
              <button type="button" class="sbr-podcast-seg-btn" data-action="play-segment" data-index="${idx}">▶</button>
              <button type="button" class="sbr-podcast-seg-btn secondary" data-action="play-from-here" data-index="${idx}">⏭</button>
            </div>
          </div>
          <p class="sbr-podcast-seg-text"></p>
        `;

        card.querySelector(".sbr-podcast-seg-num").textContent = numLabel;
        card.querySelector(".sbr-podcast-seg-title").textContent = seg.heading;
        card.querySelector(".sbr-podcast-seg-text").textContent = seg.text;
        card.querySelector("[data-action='play-segment']").title = t("playSegment");
        card.querySelector("[data-action='play-from-here']").title = t("playFromHere");
        list.append(card);
      });

      updatePlaybackUi();
    }

    async function playSegmentsFrom(startIndex, playToEnd) {
      if (!currentScript?.segments?.length) {
        return;
      }
      const slice = playToEnd
        ? currentScript.segments.slice(startIndex)
        : [currentScript.segments[startIndex]];

      if (!slice.length) {
        return;
      }

      isPlayingPodcast = true;
      await hooks.playPodcastSegments(slice, {
        onSegmentStart: (offset) => {
          activeSegmentIndex = startIndex + offset;
          updatePlaybackUi();
          const activeCard = drawer?.querySelector(`.sbr-podcast-segment[data-index='${activeSegmentIndex}']`);
          activeCard?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        },
        onFinished: () => {
          isPlayingPodcast = false;
          activeSegmentIndex = -1;
          updatePlaybackUi();
        }
      });
    }

    function updatePlaybackUi() {
      if (!drawer) {
        return;
      }

      const playAllBtn = drawer.querySelector("[data-action='toggle-play-all']");
      const copyBtn = drawer.querySelector("[data-action='copy-script']");
      const statusEl = drawer.querySelector(".sbr-podcast-status");

      if (playAllBtn) {
        playAllBtn.textContent = isPlayingPodcast ? `■ ${t("stopPlayback")}` : `▶ ${t("playAll")}`;
      }
      if (copyBtn && copyBtn.textContent !== t("copied")) {
        copyBtn.textContent = t("copyScript");
      }

      if (statusEl && currentScript) {
        if (isPlayingPodcast && activeSegmentIndex >= 0) {
          statusEl.textContent = t("playingStatus", activeSegmentIndex + 1, currentScript.segments.length);
        } else {
          statusEl.textContent = t("readyStatus", currentScript.segments.length);
        }
      }

      for (const card of drawer.querySelectorAll(".sbr-podcast-segment")) {
        const idx = Number(card.dataset.index);
        const active = isPlayingPodcast && idx === activeSegmentIndex;
        card.classList.toggle("is-playing", active);
        const btn = card.querySelector("[data-action='play-segment']");
        if (btn) {
          btn.textContent = active ? "■" : "▶";
          btn.title = active ? t("stopSegment") : t("playSegment");
        }
      }
    }

    async function copyFullScript(button) {
      if (!currentScript) {
        return;
      }
      const md = [
        `# ${currentScript.title}`,
        currentScript.summary ? `\n> ${currentScript.summary}` : "",
        currentScript.angle ? `\n_${t("angleLabel")}: ${currentScript.angle}_` : "",
        "",
        ...currentScript.segments.map((seg, idx) => `### ${String(idx + 1).padStart(2, "0")}. ${seg.heading}\n${seg.text}`)
      ]
        .filter((line) => line !== "")
        .join("\n\n");

      try {
        await navigator.clipboard.writeText(md);
        button.textContent = t("copied");
        setTimeout(() => {
          if (button.isConnected) {
            button.textContent = t("copyScript");
          }
        }, 1200);
      } catch (_) {
        /* ignore */
      }
    }

    function open() {
      ensureDrawer();
      syncFromSettings();
      localizeDrawer();
      const article = extractArticleFromPage();
      drawer.querySelector(".sbr-podcast-source-info").textContent = t("sourceInfo", article.content.length);
      drawer.hidden = false;
    }

    function hide() {
      if (drawer) {
        drawer.hidden = true;
      }
    }

    function toggle() {
      if (!drawer || drawer.hidden) {
        open();
      } else {
        hide();
      }
    }

    function notifyStopped() {
      if (isPlayingPodcast || activeSegmentIndex !== -1) {
        isPlayingPodcast = false;
        activeSegmentIndex = -1;
        updatePlaybackUi();
      }
    }

    return {
      open,
      hide,
      toggle,
      syncFromSettings,
      localizeDrawer,
      notifyStopped
    };
  }

  root.SBRPodcast = {
    extractArticleFromPage,
    createPodcastController
  };
})(typeof globalThis !== "undefined" ? globalThis : self);

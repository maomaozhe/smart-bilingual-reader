# Smart Bilingual Reader

Chrome 双语阅读扩展：划词翻译、划词朗读、一键网页双语，支持浏览器内置朗读、本地 BreezeTTS2 与小米 MiMo TTS。

**默认翻译接口是Google public endpoint，不需要API key**

[English README](README_EN.md)

## 功能

- 划词后弹出小型翻译卡片。
- 翻译卡片支持朗读原文和一键复制译文。
- 鼠标悬停在正文段落上时显示小型朗读按钮，可一键朗读或停止当前段落（朗读中自动高亮当前段落）。
- 右下角提供 **AI 网页播客按钮（`🎙`，快捷键 `Alt+Shift+P`）**，由大模型 Agent 提炼判断并重构长文/技术博客为自然口语的单人播客稿，支持整期连播与每段一键播放。
- 右下角提供全文朗读 / 停止按钮，支持长文自动分段朗读，按 `Esc` 也可随时停止。
- 可选择划词后自动朗读原文，或翻译后自动朗读译文。
- 点击扩展图标即可开启/关闭整页双语。
- 整页双语会尽量保持原网页的字体、字号、颜色、行高、对齐和布局宽度。
- 支持带粗体、链接等行内元素的完整段落翻译，减少只翻译半句的问题。
- 配置页支持中文/英文界面。
- 可配置目标语言、翻译服务、朗读服务、双语样式、译文透明度和单页翻译范围。

## 效果演示

翻译后效果如图
划词可以自动翻译，以及朗诵。

<img width="956" height="945" alt="image" src="https://github.com/user-attachments/assets/d42f4387-7385-40c7-8b3c-f1f3cf8175c6" />

## 本地安装

1. 打开 Chrome，进入 `chrome://extensions`。
2. 打开右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」。
4. 选择本项目目录。
5. 如果已经加载过旧版本，点击扩展卡片上的刷新按钮，再刷新目标网页。

## 使用方式

- 划词：显示翻译卡片。
- 翻译卡片里的播放按钮：朗读原文。
- 翻译卡片里的 复制 / Copy：复制译文。
- 悬停段落左侧的播放按钮：朗读当前段落。
- 右下角播放按钮：朗读当前页面正文；朗读中再次点击或按 `Esc` 停止朗读。
- 点击扩展图标：开启整页双语；再次点击关闭。
- 快捷键：`Alt+Shift+T` 开启/关闭整页双语。
- 配置页：在 `chrome://extensions` 找到扩展，进入「详情」或「扩展选项」。

## 配置项

- 界面语言：自动、中文、English。
- 目标语言：简体中文、繁体中文、英文、日文、韩文、法文、德文、西班牙文等。
- 翻译服务：默认使用 Google 公共翻译接口，也支持 LibreTranslate 兼容接口。
- 双语样式：匹配原文样式、浅色背景、蓝色高亮。
- 译文透明度：控制整页双语译文的视觉强度。
- 单页最大翻译块数：限制一次整页翻译处理的段落数量。
- 每块最少字符数：过滤过短文本，减少误翻导航和按钮。
- 朗读设置：自动朗读原文、自动朗读译文、失败时回退浏览器朗读、浏览器朗读速度与音调。
- TTS 服务：浏览器内置朗读、本地 BreezeTTS2、小米 MiMo TTS。
- 语音试听：配置页支持「试听中文」「试听英文」和「停止试听」。

## 翻译服务说明

默认翻译服务使用 Google 公共 Web 翻译接口，不需要 API Key。这个接口适合个人使用和快速测试，但稳定性取决于网络环境。

如果你想使用自己的翻译服务，可以在配置页切换到 LibreTranslate 兼容接口，并填写服务地址和 API Key。

## 本地 BreezeTTS2

配置页中可以将「朗读服务」切换为 **本地 BreezeTTS2**，直接调用本机运行的 BreezeTTS2 HTTP 服务（默认 `http://127.0.0.1:8080`）：

- 通过扩展后台 Service Worker 访问本地 `GET /health`、`GET /v1/voices` 与 `POST /v1/audio/speech`，无需为 BreezeTTS2 单独开启 `--cors`，也不会受 HTTPS 网页混合内容限制。
- 使用 `response_format: "pcm"`（24,000Hz 单声道 s16le 原始 PCM）并通过 Web Audio API 流式预缓冲播放，首音延迟低、无流式 WAV 占位头兼容问题。
- 自动串行排队并在遇 `409 busy` 时退避重试，切段或停止朗读时自动中止正在进行的请求，适配单实例 GPU 服务。
- 内置 8 套精选声音设计预设（魅力御姐/慵懒性感、高冷御姐、深夜电台、温柔知性、甜美少女、磁性低音男声、清朗青年男声、专业双语播音），支持按中/英文文本自动切换指令，并可调节风格贴合度（CFG）、采样参数（Temperature / Top-P / Top-K / Repetition Penalty）及流式预缓冲。
- 支持「随机换声线并试听」与自定义试听台词（支持 `[轻笑]`、`[叹气]`、`(sigh)`、`(whispers)` 等语气/气息标签）；试听到满意的声线后，可一键「锁定为固定音色」通过 `POST /v1/voices` 保存到 BreezeTTS2 声音库，并支持对已保存音色附加语气指导（Voice Direction）。
- 长段落与全文朗读会自动按句分段并按段检测中英文，避免超过模型单段帧上限。

若本机使用后台脚本启动 BreezeTTS2，可先执行你的启动脚本（例如）：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "<BreezeTTS2路径>\local\scripts\start-background.ps1"
```

服务就绪后，在扩展配置页点击「检查服务并刷新音色」即可确认连接状态并试听中/英文效果。

## MiMo TTS

配置页中可以把朗读服务切换为「小米 MiMo TTS」。扩展不会内置或提交 API Key，你需要在本机配置页中填写自己的 Key。

当前接入方式参考小米 MiMo 文档：`POST https://api.xiaomimimo.com/v1/chat/completions`（支持 `tp-` Token Plan 端点），可选择 `mimo-v2-tts` 或 `mimo-v2.5-tts`，返回音频后在页面内通过 Web Audio API 播放。旧版 `mimo-v2-tts` 支持 `mimo_default`、`default_zh`、`default_en` 音色。

## 开发

本项目不需要构建步骤，Chrome 可以直接加载源码目录。

```bash
npm run lint
npm run zip
```

- `npm run lint`：检查 Manifest 引用文件和 JavaScript 语法。
- `npm run zip`：生成可发布的压缩包，输出到 `dist/smart-bilingual-reader.zip`。

## 注意事项

- Chrome 内置页面、Chrome 网上应用店、部分受保护页面不允许扩展注入脚本。
- 加载或更新扩展后，需要刷新已经打开的网页。
- 不同网站的正文结构差异很大，如果遇到漏译或对齐异常，可以继续补对应页面结构的兼容策略。

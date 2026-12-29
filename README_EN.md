# Smart Bilingual Reader

A lightweight Chrome extension for reading foreign-language webpages with selection translation, text-to-speech (Browser Speech, local BreezeTTS2, and Xiaomi MiMo TTS), and one-click bilingual pages.

[中文 README](README.md)

## Features

- Translate selected text in a compact floating card.
- Read the selected original text and copy translations from the selection card.
- Show a compact read/stop button when hovering readable text blocks (highlights the active paragraph while reading).
- Built-in **AI Podcast drawer (`🎙` button or `Alt+Shift+P`)** powered by an OpenAI-compatible LLM Agent that digests long articles/tech blogs into a natural spoken solo podcast script (with per-segment one-click playback).
- Read or stop reading the current page's main text from a small page-level button (or press `Esc` to stop).
- Optional auto-read when text is selected.
- One-click bilingual page mode that keeps the original text and inserts translations near it.
- Bilingual translations inherit the original page's font, size, line height, color, alignment, and layout width where possible.
- Full readable block translation for paragraphs with inline formatting such as bold text and links.
- Chinese and English options UI.
- Configurable interface language, target language, TTS provider, speech settings, translation provider, bilingual style, opacity, and page translation limits.

## Install Locally

1. Open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder.
5. If an older version is already loaded, reload the extension card and refresh the target page.

## Usage

- Select text on any page to open the translation card.
- Click the play button in the card to read the original text.
- Click **Copy** to copy the translation.
- Hover a paragraph and click the floating play button to read that block.
- Click the bottom-right play button to read the page; click again (now a stop button) or press `Esc` to stop.
- Click the extension button once to translate the current page in place. Click it again to remove bilingual translations.
- Press `Alt+Shift+T` to toggle bilingual mode from the keyboard.
- Open the extension's **Options** page from Chrome's extension manager to configure translation, bilingual styles, and TTS providers.

## Options

- Interface language: Auto, Chinese, or English.
- Target language: Chinese, English, Japanese, Korean, French, German, Spanish, and more.
- Translation provider: Google public endpoint or a LibreTranslate-compatible endpoint.
- Bilingual style: match original style, soft background, or blue highlight.
- Translation opacity, maximum text blocks per page, and minimum characters per block.
- TTS provider: Browser built-in speech, Local BreezeTTS2, or Xiaomi MiMo TTS.
- Speech behavior, optional fallback to browser speech, and Chinese/English preview controls with Stop.

## Translation Providers

The default provider uses Google's public web translate endpoint and does not require an API key. It is convenient for personal testing, but availability depends on your network environment.

You can switch to a LibreTranslate-compatible endpoint in Options if you prefer to use your own translation service.

## Local BreezeTTS2

Switch **TTS provider** to **Local BreezeTTS2** in Options to use a local BreezeTTS2 HTTP server (default `http://127.0.0.1:8080`):

- Requests (`GET /health`, `GET /v1/voices`, `POST /v1/audio/speech`) are made from the extension background service worker, so BreezeTTS2 does not need `--cors` and works on HTTPS pages.
- Requests raw 24 kHz s16le mono PCM (`response_format: "pcm"`) and streams chunks to Web Audio API with level-based prebuffering for low time-to-first-audio.
- Serializes requests, retries `409 busy` with bounded backoff, and aborts active server requests immediately when you stop or switch speech.
- Includes 8 curated bilingual voice design presets (sultry mature woman, cool alto, late-night radio, gentle reading, sweet & lively, deep baritone, warm young man, bilingual broadcaster) plus CFG strength, sampling controls (`temperature`, `top_p`, `top_k`, `repetition_penalty`), and stream prebuffer tuning.
- Supports rolling random voice seeds, custom preview lines with vocal tags (`[轻笑]`, `[叹气]`, `(sigh)`, `(whispers)`), one-click saving of a favorite preview into BreezeTTS2's voice library (`POST /v1/voices`), and optional Voice Direction for saved voices.
- Automatically splits long paragraphs and full-page text on sentence boundaries so each chunk stays within frame limits and matches the detected language.

Start your local BreezeTTS2 server first (for example via its background launcher script), then click **Check server & refresh voices** in Options.

## MiMo TTS

The options page can switch speech to Xiaomi MiMo TTS. The extension does not include or commit an API key; configure your own key locally.

The integration uses `POST https://api.xiaomimimo.com/v1/chat/completions` (and supports `tp-` Token Plan keys), supports `mimo-v2-tts` and `mimo-v2.5-tts`, and plays the returned audio via Web Audio API.

## Development

The extension does not require a build step.

```bash
npm run lint
npm run zip
```

- `npm run lint` checks manifest assets and JavaScript syntax.
- `npm run zip` creates `dist/smart-bilingual-reader.zip`.

## Notes

- Chrome internal pages, the Chrome Web Store, and some protected pages do not allow extension content scripts.
- Refresh already-open webpages after loading or updating the extension.
- Website structures vary a lot. If a page still has missing translations or alignment issues, add a compatibility strategy for that layout.

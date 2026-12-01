![hana media: draw, animate and transcribe inside the chat](assets/readme/hero.svg)

# dsh-hana-media · Media

> Adds media capabilities to DeepSeek Harness (dsh): **image generation / video generation / speech recognition**.
> Ported from OpenHanako (hana)'s Media section (`plugins/media` + `core/media`), with provider configuration
> inspired by the open-source LLM client [Kelivo](https://github.com/Chevey339/kelivo).

![Media settings panel: Image / Video sections; add providers, choose protocol, set default model & params](assets/screenshots/media-panel.png)

## Tools

| Capability | Tool |
| --- | --- |
| Image | `media_generate_image` |
| Video | `media_generate_video` |
| Speech recognition | `media_transcribe_audio` |
| Options | `media_describe_options` |
| Guide | `media_get_guide` |

Generated files are stored under `<DSH_HOME>/hana-media/generated/`; tool results return file paths and markdown image references.

## Settings panel (Image / Video sections)

Settings → Media is **configuration only** — generation happens through the `media_*` tools when the model is called in chat:

- **Two sections**: Image / Video, managed independently.
- **Add providers**: each section can hold multiple providers. Start from a preset (OpenAI / Volcengine / Gemini / DashScope / MiniMax / Agnes) or "Custom OpenAI-compatible", **choose a protocol** (determines the request format), fill Base URL & API Key, and maintain the model list. Custom providers can be edited or removed.
- **Default model & parameters**: pick a default model per section and set default ratio / resolution (video also duration; OpenAI image also quality). These are used as defaults when a tool call omits them.

## Providers (built-in adapters)

OpenAI, Volcengine (Seedream/Seedance/BigASR), Google Gemini, DashScope, MiniMax, Agnes, and a local Magpie gateway (OpenAI-compatible, image `a6api/gpt-image-2.5` / video `MiniMax-H3`).

Configure each provider's API key in Settings → Media. Keys are stored locally.

## Install (Desktop app)

This is a **desktop app plugin**. It lives in the `desktop` profile, which is managed exclusively by the Electron app (the `dsh plugin --profile desktop ...` CLI is refused).

- Via the app's Plugins page: install a local plugin and pick this directory.
- Or manually: add `"dsh-hana-media": "link:<this-dir>"` to the desktop `package.json` dependencies and to `dsh.profile.bundles`, create a junction/symlink `node_modules/dsh-hana-media` to this directory, then restart the app.

After restart, configure providers and default models in Settings → Media.

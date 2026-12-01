![hana 多媒体：在对话里画图、生成视频、转写音频](assets/readme/hero.svg)

# dsh-hana-media · 多媒体

> 给 DeepSeek Harness（dsh）增加多媒体能力：**图片生成 / 视频生成 / 语音识别**。
> 移植自 OpenHanako（hana）的「多媒体」板块（`plugins/media` + `core/media` 体系），
> 并参考开源 LLM 客户端 [Kelivo](https://github.com/Chevey339/kelivo) 的 provider 配置思路。

![「多媒体」设置面板：图片 / 视频两板块，可添加供应商、选协议、配默认模型与参数](assets/screenshots/media-panel.png)

## 一句话

在 dsh 里让模型直接**画图、生成视频、转写音频**：一套 `media_*` 工具 + 一个「设置 → 多媒体」配置面板（按**图片 / 视频**两板块组织，可添加供应商、选协议、设默认模型与参数）。

## 能力

| 能力 | 工具 | 说明 |
| --- | --- | --- |
| 图片生成 | `media_generate_image` | 文生图 / 改图 / 多图融合；支持 ratio / resolution / quality |
| 视频生成 | `media_generate_video` | 文生视频 / 图生视频；支持 duration / ratio / resolution |
| 语音识别 | `media_transcribe_audio` | 本地音频 → 文字 |
| 选项查询 | `media_describe_options` | 查看可选 provider / model / mode（只读，非必选） |
| 使用指南 | `media_get_guide` | 工具路由与参数规则 |

生成的文件保存在 `<DSH_HOME>/hana-media/generated/`；工具结果会返回文件路径与 markdown 图片引用，模型可在回复中直接展示。

## 设置面板（图片 / 视频两板块）

「设置 → 多媒体」只做**配置**，不在此直接生成；配置供 DSH 模型通过 `media_*` 工具调用：

- **两个板块**：图片 / 视频，各自独立管理，互不干扰。
- **添加供应商**：每个板块可添加多个供应商；从预设（OpenAI / 火山方舟 / Gemini / DashScope / MiniMax / Agnes / Magpie 网关）或「自定义 OpenAI 兼容」开始。**选择预设后会自动填好 Base URL，并强制套用该预设协议**（协议决定接口格式）；填 API Key、维护模型列表即可。自定义供应商可随时编辑或删除。
- **默认模型与参数**：每个板块选一个默认模型；按该模型协议配置默认比例 / 分辨率（视频还有默认时长，OpenAI 图片另有质量）。生成时若未显式传参即采用这些默认值。

## 支持的 Provider（内置 adapter）

| Provider | 图片 | 视频 | 语音 |
| --- | --- | --- | --- |
| OpenAI（含兼容网关） | ✅ gpt-image / DALL·E | — | ✅ Whisper / GPT-4o transcribe |
| 火山方舟 Volcengine | ✅ Seedream | ✅ Seedance | ✅ BigASR |
| Google Gemini | ✅ Gemini / Imagen | — | — |
| 阿里云百炼 DashScope | ✅ 通义万相 / 千问图像 | — | ✅ Qwen ASR |
| MiniMax | ✅ image-01 | — | — |
| Agnes | ✅ | ✅ | — |
| Magpie 网关（本地） | ✅ GPT Image 2.5 | ✅ MiniMax-H3 | — |

> 「Magpie 网关」指本机 magpie 的 OpenAI 兼容端点（默认 http://127.0.0.1:3425/v1），复用其已接入的账号出图/出视频；视频需该账号有可用额度或改用火山 Seedance / Agnes。
>
> 全部 provider 采用「插件独立配置」：在「设置 → 多媒体」里为每个 provider 填写 API Key（本地保存，不外发），无需修改 dsh 核心。

## 安装（桌面版）

「多媒体」是**桌面版插件**，装入 `desktop` profile（该 profile 由桌面应用独占管理，`dsh plugin --profile desktop ...` 会被拒绝）。两种方式：

**方式一：桌面版「插件」页（推荐）**

打开侧栏「插件」→ 安装本地插件 / 开发者模式，选择本仓库目录，重启桌面版。

**方式二：手动接入**

1. 在 `%USERPROFILE%\.dsh\profiles\desktop\package.json` 的 `dependencies` 增加：
   `"dsh-hana-media": "link:<本目录>"`，并把 `"dsh-hana-media"` 加入 `dsh.profile.bundles`。
2. 在 `%USERPROFILE%\.dsh\profiles\desktop\node_modules` 建立一个指向本目录的 junction/symlink，名为 `dsh-hana-media`。
3. 重启桌面版（DeepSeek Harness）生效。

重启后在「设置 → 多媒体」配置 provider 与默认模型即可。

## 数据目录

```
<DSH_HOME>/hana-media/
  settings.json      provider 配置（含 API Key）、默认模型、参数
  generated/         生成的图片 / 视频
  tasks/             生成任务记录
```

## 设计说明

- **纯 dsh 原生插件**：不改 dsh 核心，host 用 `ctx.tools` / `ctx.systemPrompt` / `ctx.webServer`，客户端用 `settings.section` 插槽。
- **移植而非重造**：adapter 体系（registry / protocol 推断 / 参数校验 / 尺寸换算 / 各 provider adapter）均从 hana `core/media` 移植，去掉了 hana 内部的 bus / deferred-store / session-file 等宿主耦合，改为 dsh 的同步工具调用 + 统一异步轮询。
- **本地存储**：配置与生成文件都在本机 `<DSH_HOME>/hana-media`，不依赖云端。

## 相关插件

- [dsh-hana](https://github.com/hayou2002/dsh-hana) · hana 经验与记忆
- [dsh-hana-cards](https://github.com/hayou2002/dsh-hana-cards) · hana 卡片
- [dsh-hana-ui](https://github.com/hayou2002/dsh-hana-ui) · hana 界面

## 与 hana 的差异

hana 的多媒体是「设置面板 + 异步占位块 + deferred 结果投递」的桌面体验；dsh 没有对应的客户端媒体占位组件，因此本插件把生成改为**同步工具调用**（adapter 内部对异步 provider 自动轮询），工具结果直接返回文件路径与 markdown 图片引用，模型可在回复里展示。

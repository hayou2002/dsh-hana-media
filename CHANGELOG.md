# CHANGELOG

## 0.2.1

- 选择预设后自动带出 Base URL，并强制套用该预设协议；新增供应商后若该板块无默认模型，自动设为其第一个模型作为默认。
- 媒体工具在每次调用前 `manager.reload()`，外部或多窗口修改配置后即时生效，不再使用陈旧内存配置。
- 新增「Magpie 网关」预设（图片 `a6api/gpt-image-2.5` / 视频 `MiniMax-H3`）与 `magpie-video` 适配器（OpenAI 风格 `/v1/videos`：创建 → 轮询 → 下载），可直接用本地 magpie 网关的账号出图 / 出视频。
- 实测：经 magpie 网关真实生成图片成功（1254×1254）；视频链路已打通（请求到达 magpie/MiniMax），当前 MiniMax-H3 因账户每周额度/积分不足返回 502，充值或改用火山 Seedance / Agnes 视频 key 即可出片。
- 单元测试增至 20 项。

## 0.2.0

- 设置面板按「图片 / 视频」两板块重构，去掉语音板块与媒体库，界面更精简、不再拥挤；面板只做配置，不在此直接生成。
- 每个板块可**添加多个供应商并选择执行协议**，填 Base URL / API Key、维护模型列表；支持编辑与删除自定义供应商。
- 每个板块的默认模型 + 默认参数（比例 / 分辨率 / 视频时长 / OpenAI 质量）随供应商一同配置，生成时作为默认值。
- 后端：`getSettingsPublic` 暴露协议目录（`listProtocols`）与预设模板（`presetTemplates`）；`setSettings` 支持 `providers[x]=null` 删除与 `mediaDefaults`；`resolveTarget` 合并板块级默认参数。
- 单元测试增至 19 项（新增协议目录、预设模板、自定义供应商增删、板块参数注入）。

## 0.1.0

- 首个版本：移植 hana「多媒体」板块为独立 dsh 插件。
- 工具：`media_generate_image` / `media_generate_video` / `media_transcribe_audio` / `media_describe_options` / `media_get_guide`。
- Provider adapter：OpenAI、Volcengine（Seedream/Seedance/BigASR）、Gemini、DashScope、MiniMax、Agnes。
- 设置面板「多媒体」：provider 配置（API Key / Base URL）、默认模型、媒体库预览。
- 数据存储：`<DSH_HOME>/hana-media/`（settings.json / generated / tasks）。

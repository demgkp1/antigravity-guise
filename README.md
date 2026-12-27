<div align="center">
  <img src="assets/logo.svg" alt="AGY Guise Logo" width="84" height="84" />
  <h1>AGY Guise</h1>
  <p>
    <a href="https://github.com/demgkp1/antigravity-guise/releases"><img src="https://img.shields.io/github/v/release/demgkp1/antigravity-guise?style=flat-square&color=3B82F6" alt="Latest Release" /></a>
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22-339933?style=flat-square" alt="Node.js >= 22" />
    <img src="https://img.shields.io/badge/runtime%20deps-0-10B981?style=flat-square" alt="Zero Runtime Dependencies" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-64748B?style=flat-square" alt="MIT License" /></a>
  </p>
  <p>专为 <strong>Antigravity (AGY)</strong> 打造的零运行时依赖外观美化插件（<code>v0.6.0</code>）：纯 CDP 无损双视觉引擎（<strong>AGY Guise 原生引擎</strong> × <strong>LONE TRAIL 完整引擎与 Flight Control Studio</strong>）一键热切换、回合圆点导航丝滑滚动、自定义壁纸自适应配色、WebGL2 光影粒子，以及像素四宠与独立 <strong>Gemini 娘</strong>桌宠生态。</p>
  <p>
    <a href="#效果演示">效果演示</a> ·
    <a href="#快速开始">快速开始</a> ·
    <a href="#核心特性">核心特性</a> ·
    <a href="#版本检测与一键更新">一键更新</a> ·
    <a href="#cli-命令与-43-项配置参考">CLI 与配置</a> ·
    <a href="#二次开发与构建">二次开发</a> ·
    <a href="#常见问题">常见问题</a>
  </p>
  <br />
  <img src="docs/previews/showcase-obsidian.png" alt="AGY Guise 外观与光影实机预览" width="100%" />
</div>

---

## 效果演示

> 以下截图均由 `agy-guise` 真实渲染引擎（皮肤 CSS + WebGL2 底部微光 + 四风格背景粒子 + 像素桌宠舞台 + 设置面板）实机截取。

| 黑曜石 Obsidian · 外观与预设 | 赛博霓虹 · 星座粒子与光影 |
| :---: | :---: |
| <img src="docs/previews/showcase-obsidian.png" alt="黑曜石主题与外观面板预览" width="100%" /><br/><sub>黑曜石 × 钴蓝 × 字符波纹 × 底部微光 × 像素四宠全家福</sub> | <img src="docs/previews/showcase-particles.png" alt="光影面板与星座连线粒子预览" width="100%" /><br/><sub>利落圆角 × 紫罗兰 × 星座连线粒子 × 霓虹微光</sub> |

| 暖灰陶土 · 星尘粒子与桌宠舞台 | 极简白 Light · 极简雨丝与柔和圆角 |
| :---: | :---: |
| <img src="docs/previews/showcase-warm-mascot.png" alt="暖灰主题与桌宠面板预览" width="100%" /><br/><sub>暖灰 × 陶土暖调 × 衬线阅读 × 悬浮星尘 × 11 款摆件互动</sub> | <img src="docs/previews/showcase-light.png" alt="极简白浅色主题与极简雨丝预览" width="100%" /><br/><sub>极简白 × 紫罗兰 × 极简雨丝 × 柔和圆角</sub> |

---

## 快速开始

### 1. 一键安装（推荐，免克隆）

要求本地已安装 **Node.js >= 22**。

**Windows (PowerShell):**

```powershell
irm https://github.com/demgkp1/antigravity-guise/releases/latest/download/install.ps1 | iex
```

**macOS / Linux (Shell):**

```bash
curl -fsSL https://github.com/demgkp1/antigravity-guise/releases/latest/download/install.sh | sh
```

安装脚本会自动完成：
1. 检测 `Node.js >= 22` 环境（Linux / macOS 自动扫描常见 `nvm` / `fnm` / Homebrew 路径）。
2. 从 GitHub Releases 下载安装包并校验 `SHA256SUMS.txt`，安装后自动清理临时下载目录。
3. 将插件安全安装至 `~/.gemini/config/plugins/agy-guise`，并原子更新 `~/.gemini/config/config.json`（完整保留既有插件与用户配置）。
4. 若检测到 Antigravity 正在运行，尝试立即热注入；否则重启 Antigravity 后由 Sidecar 自动拉起。

> **可选环境变量**：
> - `AGY_GUISE_VERSION=v0.6.0`：安装指定版本（默认 `latest`）。
> - `AGY_GUISE_SKIP_VERIFY=1`：跳过 SHA256 校验（仅调试用，默认强制开启校验）。
> - `AG_CDP_PORT=9222` 或 `DevToolsActivePort` 文件路径：自定义 CDP 端口或端口文件位置。

### 2. 开启远程调试端口（首次必看）

`agy-guise` 全程通过本地 CDP 端口向 Antigravity 无损注入界面，**无需修改 `app.asar`**。首次使用请为 Antigravity 开启 `--remote-debugging-port=9222`：

- **Windows**：完全退出 Antigravity（含托盘进程）→ 右键快捷方式 → **属性** → 在「目标」引号末尾空一格追加 `--remote-debugging-port=9222`，保存后通过该快捷方式启动。
- **macOS**：完全退出 Antigravity 后在终端执行：
  ```bash
  open -a "Antigravity" --args --remote-debugging-port=9222
  ```
- **Linux**：在 `.desktop` 文件的 `Exec=` 行末尾追加 `--remote-debugging-port=9222`，或终端运行：
  ```bash
  antigravity --remote-debugging-port=9222
  ```

### 3. 打开设置面板

- **原生侧边栏面板（推荐）**：安装后在 Antigravity 原生 **Plugins 辅助侧边栏（Aux Pane）** 打开单一 **AGY Guise** 入口，即可在顶栏一键热切 **AGY Guise 原生引擎** 与 **LONE TRAIL · Flight Control Studio** 完整面板。
- **页面内快捷键**：
  - 原生引擎抽屉：`Alt+Shift+G` 或 `Ctrl+Alt+G`（或终端运行 `agy-guise toggle`）随时呼出 / 收起设置抽屉。
  - LONE TRAIL 引擎快捷操作：`Alt+Shift+A`（开启 / 旁路）、`Alt+Shift+B`（重放开机启动序列）、`Alt+Shift+P`（循环切换孤星相位）、`Alt+Shift+T`（切换深浅极性）。

### 4. 从源码安装

仓库已预编译并内置完整的 `vendor/ad-astra/` 产物，**无需运行 `npm install`**，克隆后即可直接安装使用：

```bash
git clone https://github.com/demgkp1/antigravity-guise.git
cd antigravity-guise
npm run install-plugin
```

> 若需进行二次开发并修改 `packages/*` 中的 LONE TRAIL 源码，再执行 `npm install && npm run typecheck:ad-astra && npm run build:ad-astra` 重新构建产物（详见[二次开发与构建](#二次开发与构建)）。

### 5. 从旧版独立 `ad-astra-studio` 迁移提示

`v0.6.0` 已在 **AGY Guise** 内部原生整合 LONE TRAIL 引擎、侧边栏 Flight Control Studio、MCP Server（`ad-astra`）与 `ad-astra` Skill，并沿用原有的 `~/.gemini/antigravity/ad-astra/config.json` 配置文件，**原有相位、日程、字栈与题词会自动无缝继承**。

若你此前安装过独立的 `ad-astra-studio` 插件（或曾对 Antigravity 的 `app.asar` 打过补丁）：
1. 建议在 Plugins 管理器或 `~/.gemini/config/config.json` 中禁用 / 移除独立的 `ad-astra-studio`，避免重复注册同名 MCP 与 Skill；安装时 `agy-guise` 也会自动检测并给出友好提醒。
2. 如曾通过旧工具修改过 `app.asar`，请先还原为官方原版 `app.asar`（或重新覆盖安装官方 Antigravity 客户端），之后由 `agy-guise` 通过纯 CDP 无损接管。

---

## 核心特性

### 1. 双视觉引擎一键热切换（纯 CDP，免改 `app.asar`）

在侧边栏顶部或通过 `agy-guise set engineMode guise|ad-astra` 即可实时热切换两套完全独立的视觉引擎，支持多窗口自动同步且不侵入任何客户端安装文件：

#### AGY Guise 原生引擎（`engineMode: "guise"`）

- **6 款精选纯色皮肤 + 「碎镜星穹」主题**：内置 `obsidian`（黑曜石）、`warm`（暖灰）、`light`（极简白）、`midnight`（午夜蓝）、`forest`（苍松墨）、`paper`（柔纸白）6 款日常纯色主题，以及专为 Gemini 娘打造的 **「碎镜星穹（`starvault`）」** 主题。
- **自定义壁纸与 K-means 自适应取色**：支持上传 **PNG / JPEG / WebP / GIF**（前端自动压缩，后端魔数校验与 3 MiB 上限，独立持久化至 `wallpaper.json`），通过 64×64 中心加权降采样与 `k=6` 聚类提色，按 WCAG 对比度标准（正文 ≥ 7.0、主色/链接 ≥ 4.5）自动生成配色变量，独立可调 `bgOpacity`、`bgBlur`、`bgTintStrength` 与 `bgTone`。
- **精细化外观与排版**：4 档强调色（`cobalt` / `iris` / `amber` / `mono`）+ 任意十六进制 `customAccent`、圆角（`sharp` / `balanced` / `soft`）、字体（默认保留原厂字体，可选 `system` / `serif` / `mono`）、聊天字号缩放（`90%..120%`）、阅读栏宽、3 种用户气泡材质（`glass` / `prism` / `aura`）、4 档毛玻璃强度、CSS Custom Highlight API 流式逐词淡入（`streamFeather`），以及 **极夜专注 / 暖绒阅读 / 赛博霓虹 / 极简省电** 4 套一键预设与 JSON 导入导出。
- **WebGL2 底部微光与 4 风格粒子场**：可调亮度、高度、8 种色调、作用范围与速度的底部微光；支持 `ripple`（字符波纹）、`stardust`（悬浮星尘）、`rain`（极简雨丝）、`constellation`（星座连线）4 种粒子风格及指针互动开关。
- **三层合成与 Browser-Hole 保护**：Layer-0 背景画布与羽化遮罩 → Layer-1 对话透出与侧边栏单层磨砂 → Layer-2 保护 Monaco 编辑器、xterm 终端、代码块、弹窗、菜单与 `[data-has-browser-hole="true"]` 浏览器镂空区域高可读且不被遮挡。

#### AGY Guise · LONE TRAIL 完整引擎（`engineMode: "ad-astra"`）

完整移植自 [`astra-theme-antigravity`](https://github.com/Apollyonin/astra-theme-antigravity) `v1.3.2`（MIT），完成纯 CDP 无损改造与 `AGY GUISE` 品牌统一：

- **6 套莱茵生命 / 孤星工业相位**：

| 代号 | 相位 ID | 名称 |
| :--- | :--- | :--- |
| `RL-01 // TRIMOUNT` | `lunar` | 特里蒙穹顶 · 白昼 |
| `RL-02 // AGY GUISE` | `starfield` | 星荚破穹 · 孤星 |
| `RL-03 // PIONEER` | `rhine` | 先驱计划 · 莱茵卷宗 |
| `RL-04 // ARC-01` | `stasis` | 能量井 · 静止大厅 |
| `RL-05 // PRESERVER` | `monochrome` | 保存者 · 旧日显像 |
| `RL-06 // FRISTON` | `cathode` | 弗里斯顿 · 石棺终端 |

- **侧边栏 1:1 原生 Flight Control Studio**：直接嵌入 AGY Guise 辅助侧边栏，插件列表仅保留单一 **AGY Guise** 入口；完整提供 6 相位微缩预览、4 枚轨道勋章、昼夜自动日程、5 级离线字栈排版工坊、自定义题词、布局密度、低功耗与遥测协同等全套控制项。
- **多窗口 CDP 同步与自动持久化**：通过右上角快捷胶囊或快捷键（`Alt+Shift+A` / `Alt+Shift+B` / `Alt+Shift+P` / `Alt+Shift+T`）所做的相位与开关操作会自动写回 `~/.gemini/antigravity/ad-astra/config.json`，并热广播至所有已连接的 Antigravity 窗口，重启后完整保留。
- **内置 `ad-astra` Skill 与 MCP 工具**：在对话中可直接唤起 `open_flight_control` 打开控制台，或调用 `ad_astra_get_status` 查询当前相位、日程与 CDP 同步状态。
- **可选保留桌宠**：设置 `adAstraKeepMascot: true` 后，即使切换至 LONE TRAIL 引擎也可在底部同步保留 AGY Guise 像素桌宠或 Gemini 娘。

### 2. 回合圆点导航丝滑滚动

- **双引擎一致体验**：无论是原生引擎还是 LONE TRAIL 引擎，点击左侧回合圆点导航（`conversation-navigator`）均自动接管为 `easeOutCubic` 缓动平滑滚动，动画时长根据跳转距离在 **240–480ms** 之间自适应。
- **绝不抢夺交互**：完全不影响 AI 流式输出时的自动追底；滚动过程中用户使用鼠标滚轮或方向键 / 翻页键 / `Home` / `End` / 空格键会立即打断动画并将控制权无延迟让渡给用户。
- **尊重减弱动效**：遵循 `reducedMotion` 配置及系统 `prefers-reduced-motion: reduce` 偏好，开启减弱动效时自动退回原生即时跳转。

### 3. 像素桌宠与独立 Gemini 娘

- **像素四宠生态**：内置 4 只原创像素宠物（火蟹 `c`、暗影猫 `k`、白龙 `d`、蓝鲸 `w`）及迷你三宠（`+m`），提供 `crab` / `minis` / `quad` / `quad-minis` 与自定义阵容 `r:<slots>[+m]`，搭配 11 款栖息地摆件与 5 种互动动作（喂甜甜圈、喂咖啡、叠叠乐、欢呼、小剧场）。
- **独立 Gemini 娘（`mascot: "gemini"`）**：
  - **极致轻量的待机态**：采用纯 CSS 合成器呼吸微动（零 JS 循环、`<0.1%` GPU 开销）配合轻量静态 PNG 眨眼（`rest.png` / `drowsy.png` / `sleep.png`），久置自动打盹休息；
  - **状态感知互动**：在思考、流式编码、任务成功庆祝、错误提示与点击摸头互动时按需加载 WebP 精灵表并带单槽 LRU 内存回收，窗口失焦或进入浏览器镂空区域时自动避让暂停。

### 4. 伴随插件无冲突共存

- **原生引擎 × `antigravity-pulse`（Antigrative Dashboard）**：保持完全只读、非侵入式换肤，不修改其插件目录与业务逻辑；在 `pulseSkin: true` 时自动同步所有深浅主题与自定义壁纸自适应配色，并支持 `pulseCompact` 紧凑展示。
- **LONE TRAIL 引擎 × `agy-capsule` / `antigravity-pulse`**：内置智能遥测探测机制，自动检测当前页面是否已挂载 `agy-capsule`——**未安装 AGY Capsule 时，自动完整保留 Antigrative Dashboard 的 Gemini / Claude 5h 与周额度显示**，不误隐关键配额信息；安装 AGY Capsule 后则按 Flight Control Studio 遥测协同设置统一排布。

### 5. 轻量与跨平台工程底座

- **零第三方运行时依赖**：运行期仅依赖 Node.js >= 22 标准库与原生浏览器能力（WebGL2 / Canvas2D / CSS），预编译产物开箱即用。
- **稳健注入与自恢复**：自动应对窗口启动延迟挂载、重载竞态重试、WebGL 不可用时的 Canvas2D 降级，以及 Windows 热更新时的目录句柄释放。
- **Linux Niri 窗口管理器适配**：自动识别 `NIRI_SOCKET` 或桌面环境变量，注入 `data-guise-wm="niri"` 自动隐藏无意义的最小化 / 最大化按钮并保留关闭按钮。

---

## 版本检测与一键更新

`agy-guise` 内置完整的在线版本检测与安全自更新机制：

- **后台自动检测**：Sidecar 启动后延迟检查 GitHub Releases 最新版本，结果缓存在 `update-cache.json`（默认 12 小时内不重复请求）；遇 GitHub API 限流时自动回退至网页重定向解析，离线或网络异常时静默跳过，不阻塞启动。
- **面板提示 + 一键更新**：检测到新版本后，原生侧边栏面板与应用内设置抽屉顶部都会出现更新横幅；点击 **一键更新** 即在本地后台完成：下载对应平台安装包 → 强制校验 `SHA256SUMS.txt` → 原子覆写插件目录（完整保留配置、壁纸与 LONE TRAIL 配置）→ Sidecar 自动重启并刷新面板。
- **随时手动检查或终端更新**：点击面板 / 抽屉顶栏版本号可立即触发检查，也可在终端运行：

```bash
agy-guise update --check   # 仅检查是否有新版本
agy-guise update           # 检查并一键更新至最新版本
agy-guise update --force   # 强制重新下载并覆盖安装最新版本
```

---

## CLI 命令与 43 项配置参考

### CLI 命令

| 命令 | 说明 |
| :--- | :--- |
| `agy-guise watch`（默认） | 启动后台 CDP 监听守护进程，自动多窗口注入并监听配置热重载 |
| `agy-guise once` | 单次向当前打开的所有符合条件的 AGY 页面注入或刷新 |
| `agy-guise remove` | 从所有已注入页面安全移除样式、LONE TRAIL 覆盖层、壁纸、粒子与桌宠 |
| `agy-guise toggle` / `open` / `drawer` | 切换运行中 AGY 页面里的内嵌设置抽屉显隐 |
| `agy-guise status` | 查看守护进程、CDP 端口、目标页面与当前完整配置 |
| `agy-guise set <key> <value>` | 修改单个配置项并原子持久化至 `config.json` |
| `agy-guise reset` | 将全部 43 项配置重置为默认值 |
| `agy-guise update [--check] [--force]` | 检查或一键安装 GitHub 最新 Release |
| `agy-guise install-plugin` | 安装并注册为 AGY Sidecar 插件 |
| `agy-guise uninstall-plugin [--purge-data]` | 卸载插件（加 `--purge-data` 时同步清理配置、壁纸与日志） |

<details>
<summary><strong>展开查看全部 43 项扁平配置说明</strong></summary>

#### 视觉引擎、外观与阅读（11 项）

| 配置键 | 可选值 / 范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `engineMode` | `guise` \| `ad-astra` | `guise` | 视觉引擎模式：AGY Guise 原生引擎 / LONE TRAIL 完整引擎 |
| `adAstraKeepMascot` | `true` \| `false` | `false` | 启用 LONE TRAIL 引擎时是否同步保留 AGY Guise 桌宠 |
| `theme` | `obsidian` \| `warm` \| `light` \| `midnight` \| `forest` \| `paper` \| `starvault`（兼容历史主题 ID） | `obsidian` | 原生引擎全局主题色板 |
| `accent` | `cobalt` \| `iris` \| `amber` \| `mono` | `cobalt` | 强调色方案 |
| `customAccent` | `#RGB` \| `#RRGGBB` \| `off` \| `none` \| `clear` | `""` | 自定义十六进制主色（留空则使用 `accent`） |
| `corners` | `sharp` \| `balanced` \| `soft` | `balanced` | 界面圆角风格 |
| `fontFamily` | `default` \| `system` \| `serif` \| `mono` | `default` | 字体方案（`default` 保持 AGY 原厂字体） |
| `chatFontScale` | `90..120` | `100` | 对话正文缩放百分比 |
| `readingWidth` | `full` \| `comfortable` \| `focused` | `full` | 对话阅读栏宽 |
| `bubbleStyle` | `glass` \| `prism` \| `aura` | `prism` | 用户消息气泡材质 |
| `surfaceBlur` | `off` \| `light` \| `standard` \| `rich` | `standard` | 浮层与面板毛玻璃强度 |

#### 背景与自定义壁纸（11 项）

| 配置键 | 可选值 / 范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `bgMode` | `none` \| `shader` \| `wallpaper` | `none` | 背景模式：关闭 / 着色器场景 / 自定义图片壁纸 |
| `bgShader` | `starvault` \| `astra`（兼容历史场景 ID） | `eclipse` | 着色器场景 ID（仅在 `bgMode: "shader"` 时生效） |
| `bgShaderSpeed` | `calm` \| `normal` \| `vivid` | `normal` | 动态场景动画速度 |
| `bgShaderQuality` | `low` \| `balanced` \| `high` | `balanced` | 渲染分辨率与质量档位 |
| `bgWallpaperId` | `<id>` \| `clear` | `""` | 当前已加载自定义壁纸的哈希 ID |
| `bgOpacity` | `10..95` | `55` | 背景可见度与阅读区遮罩透明度联动强度 |
| `bgBlur` | `0..24` | `4` | 自定义图片壁纸模糊半径（px，仅 `wallpaper` 模式） |
| `bgAutoPalette` | `true` \| `false` | `true` | 是否启用自定义壁纸 K-means 自适应配色 |
| `bgTintStrength` | `0..100` | `75` | 自适应配色对界面底色的染色强度 |
| `bgTone` | `auto` \| `dark` \| `light` | `auto` | 自适应配色的明暗倾向 |
| `bgPalette` | `<json>` \| `clear` | `null` | 提取并缓存的壁纸色板数据 |

#### 光影、粒子、阅读动效与 Pulse（19 项）

| 配置键 | 可选值 / 范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `prismRim` | `true` \| `false` | `true` | 输入框与关键容器棱镜微光描边 |
| `bottomAura` | `true` \| `false` | `true` | WebGL2 底部微光总开关 |
| `auraBrightness` | `0..100` | `65` | 底部微光亮度 |
| `auraHeight` | `16..48` | `32` | 底部微光高度（vh） |
| `auraTone` | `follow` \| `prism` \| `warm` \| `cobalt` \| `iris` \| `amber` \| `neon` \| `mono` | `follow` | 底部微光色调 |
| `auraScope` | `all` \| `home` \| `chat` | `all` | 底部微光生效页面范围 |
| `auraSpeed` | `calm` \| `normal` \| `lively` | `normal` | 底部微光呼吸流动速度 |
| `chatRipple` | `off` \| `subtle` \| `medium` \| `full` | `subtle` | 背景粒子显隐与强度 |
| `rippleStyle` | `ripple` \| `stardust` \| `rain` \| `constellation` | `ripple` | 粒子视觉风格 |
| `rippleScope` | `all` \| `home` \| `chat` | `all` | 粒子生效页面范围 |
| `rippleCharset` | `alnum` \| `kana` \| `matrix` \| `dots` | `alnum` | 字符波纹 / 雨丝使用的字符集 |
| `rippleDensity` | `sparse` \| `normal` \| `dense` | `normal` | 粒子密度 |
| `rippleSpeed` | `calm` \| `normal` \| `lively` | `normal` | 粒子运动速度 |
| `rippleInteractiveOnly` | `true` \| `false` | `false` | 是否仅在指针交互时触发粒子 |
| `ripplePointer` | `true` \| `false` | `true` | 是否响应鼠标移动 / 点击波纹与斥力 |
| `streamFeather` | `true` \| `false` | `true` | 流式回复逐词淡入效果 |
| `reducedMotion` | `system` \| `on` \| `off` | `system` | 减弱动效策略（联动回合平滑滚动、粒子与桌宠动画） |
| `pulseSkin` | `true` \| `false` | `true` | 原生引擎下同步美化 `antigravity-pulse` 状态栏 |
| `pulseCompact` | `true` \| `false` | `false` | 紧凑化 `antigravity-pulse` 展示 |

#### 像素桌宠与 Gemini 娘（2 项）

| 配置键 | 可选值 / 范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `mascot` | `off` \| `crab` \| `minis` \| `quad` \| `quad-minis` \| `gemini` \| `r:<slots>[+m]` | `quad-minis` | 桌宠阵容（`gemini` 为独立 Gemini 娘；支持 `c`/`k`/`d`/`w` 自由组合及 `+m` 迷你三宠） |
| `mascotHabitat` | `auto` \| `off` \| `lamp` \| `lantern` \| `candle` \| `campfire` \| `crystal` \| `starjar` \| `cactus` \| `hourglass` \| `coffee` \| `books` \| `vinyl` | `auto` | 像素桌宠栖息地摆件 |

</details>

---

## 二次开发与构建

普通用户直接运行 `npm run install-plugin` 即可使用预编译好的 `vendor/ad-astra/` 产物。如果你需要修改 `packages/*`（`@ad-astra/design-tokens`、`@ad-astra/host-overlay`、`@ad-astra/mcp-studio`）或参与二次开发与打包发布：

```bash
# 1. 安装开发构建依赖（仅用于 TypeScript 类型检查与 Vite 打包，运行时零依赖）
npm install

# 2. 对 LONE TRAIL 子包执行类型检查并重新构建 vendor/ad-astra/
npm run typecheck:ad-astra
npm run build:ad-astra

# 3. 运行单元测试套件
npm test

# 4. 本地常用调试命令
npm start                                 # 独立运行后台 CDP 守护进程（watch）
npm run once                              # 单次扫描并注入当前打开的 AGY 页面
npm run status                            # 查看守护进程、CDP 端口与当前配置
npm run remove                            # 从所有页面无痕移除注入样式与动效
node sidecars/daemon/main.mjs --preview   # 纯内存启动侧边栏 UI 预览（不改配置、不连 CDP）

# 5. 生成跨平台 Release 压缩包（zip / tar.gz / SHA256SUMS.txt）
npm run pack-release
```

---

## 卸载与数据路径

| 路径 | 用途 |
| :--- | :--- |
| `~/.gemini/config/plugins/agy-guise` | Sidecar 插件与预编译产物运行目录 |
| `~/.gemini/config/config.json` | Antigravity 插件注册表（安装 / 卸载时完整保留其他插件条目） |
| `~/.gemini/antigravity/sidecar_data/agy-guise/config.json` | AGY Guise 43 项外观配置（可用 `AGY_GUISE_CONFIG_DIR` 重定向） |
| `~/.gemini/antigravity/sidecar_data/agy-guise/wallpaper.json` | 自定义壁纸本地缓存 |
| `~/.gemini/antigravity/sidecar_data/agy-guise/update-cache.json` | 版本检查缓存（12 小时 TTL） |
| `~/.gemini/antigravity/sidecar_data/agy-guise/daemon.log` | 后台守护日志（超限自动截断保留尾部） |
| `~/.gemini/antigravity/ad-astra/config.json` | LONE TRAIL 引擎持久化配置（相位、昼夜日程、字栈、题词与遥测协同，可用 `AD_ASTRA_HOME` 重定向） |
| `~/.gemini/antigravity/ad-astra/state.json` | LONE TRAIL 运行时遥测与同步状态文件 |

卸载插件（默认保留个人配置与数据，加 `--purge-data` 一并清理 `sidecar_data/agy-guise` 目录；`~/.gemini/antigravity/ad-astra/` 独立保留以便随时迁移或手动清理）：

```bash
node ~/.gemini/config/plugins/agy-guise/bin/agy-guise.mjs uninstall-plugin
# 或彻底清除 AGY Guise 配置、壁纸与日志：
node ~/.gemini/config/plugins/agy-guise/bin/agy-guise.mjs uninstall-plugin --purge-data
```

---

## 常见问题

- **安装完看不到界面变化？**
  请确认 Antigravity 是带着 `--remote-debugging-port=9222` 启动的，并运行 `node ~/.gemini/config/plugins/agy-guise/bin/agy-guise.mjs status` 检查是否识别到 `DevToolsActivePort` 和目标页面。
- **为什么开启「减弱动效」后桌宠或回合滚动变静止了？**
  当系统开启了「减弱动画效果（`prefers-reduced-motion: reduce`）」或 `reducedMotion` 设为 `on` 时，回合圆点导航会退回即时跳转，背景粒子与桌宠动画（含 Gemini 娘微动）也会自动降级或静默以降低视觉干扰与能耗。如需保留动效，可将 `reducedMotion` 设为 `off`。
- **之前用过修改 `app.asar` 的旧版主题补丁，需要怎么处理？**
  `agy-guise` 全程采用纯 CDP 无损注入，不修改客户端任何文件。如果你曾使用旧工具对 `app.asar` 打过补丁，强烈建议先用原版备份还原 `app.asar`（或重装官方 Antigravity 覆盖修复），避免旧补丁与 CDP 注入层叠加产生样式冲突或校验异常。
- **已经安装了独立的 `ad-astra-studio` 插件，可以共存吗？**
  不建议同时启用。`agy-guise` 已内置完整的 LONE TRAIL 引擎、侧边栏 Flight Control Studio、MCP Server（`ad-astra`）与 `ad-astra` Skill，并直接复用 `~/.gemini/antigravity/ad-astra/config.json`。同时启用独立 `ad-astra-studio` 会导致重复注册同名 MCP 工具与双侧边栏入口，请禁用或卸载独立版 `ad-astra-studio`。
- **在 LONE TRAIL 引擎下没装 AGY Capsule，Antigrative Dashboard 额度会消失吗？**
  不会。LONE TRAIL 引擎内置 `agy-capsule` 挂载探测，当未检测到 `agy-capsule` 时会自动完整保留 Antigrative Dashboard（`antigravity-pulse`）的 Gemini / Claude 5h 与周额度显示。
- **开启自定义壁纸后觉得正文不够清晰怎么办？**
  调低「背景强度（`bgOpacity`）」或适当提高 `bgBlur` 会自动加厚阅读区羽化遮罩与磨砂层；编辑器、终端、代码块、弹窗与输入框始终受 Layer-2 保护保持高对比度。
- **点击更新提示网络错误或处于离线环境？**
  后台版本检查离线时会静默跳过，不影响任何本地功能；需要离线更新时可随时手动下载 Release 包执行 `install.ps1` / `install.sh` 或 `npm run install-plugin`。

---

## 开源致谢与 License

`agy-guise` 集成了以下优秀 MIT 开源项目的视觉资产、引擎与设计灵感，完整许可声明与归属清单请查阅 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)：

- **LONE TRAIL 运行时引擎、Flight Control Studio 与工业航空视觉语言**：移植并纯 CDP 改造自 [`astra-theme-antigravity`](https://github.com/Apollyonin/astra-theme-antigravity)（`v1.3.2`，Copyright © 2026 Apollyonin，MIT License）。
- **Gemini 娘桌宠精灵表与静态眨眼帧**：衍生自 [`antigravity-gemini-pet`](https://github.com/Chenxuan-Xie/antigravity-gemini-pet)、[`antigravity-pet`](https://github.com/oliverpan0755/antigravity-pet)、[`dsh-pet`](https://github.com/PC2005-cloud/dsh-pet) 与 [`antigravity-hakimi-theme`](https://github.com/hillarybeasley8876-dot/antigravity-hakimi-theme)（MIT License）。

本项目基于 [MIT License](LICENSE) 开源发布。

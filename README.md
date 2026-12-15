<div align="center">
  <img src="assets/logo.svg" alt="AGY Guise Logo" width="84" height="84" />
  <h1>AGY Guise</h1>
  <p>
    <a href="https://github.com/demgkp1/antigravity-guise/releases"><img src="https://img.shields.io/github/v/release/demgkp1/antigravity-guise?style=flat-square&color=3B82F6" alt="Latest Release" /></a>
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22-339933?style=flat-square" alt="Node.js >= 22" />
    <img src="https://img.shields.io/badge/dependencies-0-10B981?style=flat-square" alt="Zero Dependencies" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-64748B?style=flat-square" alt="MIT License" /></a>
  </p>
  <p>专为 <strong>Antigravity (AGY)</strong> 打造的零第三方依赖外观美化插件：11 套主题与 5 款动态场景壁纸、自定义图片壁纸与 WCAG 自适应配色、原生侧边栏面板、内置一键更新、WebGL2 光影粒子与像素四宠生态。</p>
  <p>
    <a href="#快速开始">快速开始</a> ·
    <a href="#效果演示">效果演示</a> ·
    <a href="#核心特性">核心特性</a> ·
    <a href="#版本检测与一键更新">一键更新</a> ·
    <a href="#cli-命令与-41-项配置参考">CLI 与配置</a> ·
    <a href="#常见问题">常见问题</a>
  </p>
  <br />
  <img src="docs/previews/showcase-obsidian.png" alt="AGY Guise 外观与光影预览" width="100%" />
</div>

---

## 效果演示

> 以下截图均由 `agy-guise` 真实渲染引擎（皮肤 CSS + WebGL2 动态场景壁纸/底部微光 + 四风格背景粒子 + 像素桌宠舞台 + 设置面板）实机截取。

### AgyTheme 动态场景主题（v0.2 新增）

<div align="center">
  <img src="docs/previews/showcase-impasto.png" alt="厚涂 · 夜画（夜曲油彩）实机预览" width="100%" />
  <br />
  <sub><strong>厚涂 · 夜画（<code>impasto</code>）</strong> — 蓝黑亚麻画布底纹 × 普鲁士蓝/深青/青瓷厚涂笔触映赭金暖光</sub>
</div>

<br />

| 宣墨 · 暗卷（`washi`） | 御窑 · 宣纸（`washi-light`） |
| :---: | :---: |
| <img src="docs/previews/showcase-washi.png" alt="宣墨 · 暗卷实机预览" width="100%" /><br/><sub>松烟墨山 × 远山薄雾 × 微闪流金箔 × 朱砂强调色</sub> | <img src="docs/previews/showcase-washi-light.png" alt="御窑 · 宣纸实机预览" width="100%" /><br/><sub>暖宣纸纹 × 淡墨远岫 × 湖面涟漪倒影 × 朱砂印泥</sub> |

| 星空 · 日蚀（`eclipse`） | 镜湖 · 破晓（`eclipse-light`） |
| :---: | :---: |
| <img src="docs/previews/showcase-eclipse.png" alt="星空 · 日蚀实机预览" width="100%" /><br/><sub>墨曜深空 × 银河尘带 × 柔光日全食冕 × 像素四宠</sub> | <img src="docs/previews/showcase-eclipse-light.png" alt="镜湖 · 破晓实机预览" width="100%" /><br/><sub>乌尤尼破晓天色 × 镜面湖影 × 海玻璃青浅色玻璃</sub> |

### 经典主题、粒子与桌宠

| 黑曜 Obsidian · 外观与预设 | 赛博霓虹 · 星座粒子与光影 |
| :---: | :---: |
| <img src="docs/previews/showcase-obsidian.png" alt="黑曜主题与外观分页" width="100%" /><br/><sub>黑曜 × 钴蓝 × 字符波纹 × 极光微光 × 四宠全家福</sub> | <img src="docs/previews/showcase-particles.png" alt="光影分页与星座连线粒子" width="100%" /><br/><sub>利落圆角 × 紫罗兰 × 星座连线粒子 × 霓虹微光</sub> |

| 暖炭陶土 · 星尘粒子与桌宠舞台 | 极简白 Light · 极简雨丝与柔和圆角 |
| :---: | :---: |
| <img src="docs/previews/showcase-warm-mascot.png" alt="暖炭主题与桌宠分页" width="100%" /><br/><sub>暖灰 × 陶土色 × 衬线阅读 × 悬浮星尘 × 11 款摆件互动</sub> | <img src="docs/previews/showcase-light.png" alt="极简白浅色主题与极简雨丝" width="100%" /><br/><sub>极简白 × 紫罗兰 × 极简雨丝 × 星云气泡 × 柔和圆角</sub> |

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
1. 检测 `Node.js >= 22` 环境（Linux/macOS 自动扫描常见 `nvm` / `fnm` / Homebrew 路径）。
2. 从 GitHub Releases 下载安装包并校验 `SHA256SUMS.txt`，安装后自动清理临时下载目录。
3. 将插件安全安装至 `~/.gemini/config/plugins/agy-guise`，并原子更新 `~/.gemini/config/config.json`（保留既有插件与用户配置）。
4. 若检测到 Antigravity 正在运行，尝试立即热注入；否则重启 Antigravity 后由 Sidecar 自动拉起。

> **可选环境变量**：
> - `AGY_GUISE_VERSION=v0.2.1`：安装指定版本（默认 `latest`）。
> - `AGY_GUISE_SKIP_VERIFY=1`：跳过 SHA256 校验（仅调试用，默认开启校验）。
> - `AG_CDP_PORT=9222` 或 `DevToolsActivePort` 文件路径：自定义 CDP 端口或端口文件位置。

### 2. 开启远程调试端口（首次必看）

`agy-guise` 通过本地 CDP 端口向 Antigravity 注入界面样式，首次使用请为 Antigravity 开启 `--remote-debugging-port=9222`：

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

- **原生侧边栏面板（推荐）**：安装后可在 Antigravity 原生 **Plugins 辅助侧边栏（Aux Pane）** 中直接打开 AGY Guise 完整设置面板，无需页面悬浮按钮。
- **快捷键抽屉**：在 Antigravity 窗口内按 `Alt+Shift+G` 或 `Ctrl+Alt+G`（或终端运行 `agy-guise toggle`）即可呼出或收起内嵌设置抽屉。

### 4. 从源码安装或本地调试

```bash
git clone https://github.com/demgkp1/antigravity-guise.git
cd antigravity-guise

npm run install-plugin               # 安装为本地 Sidecar 插件
npm start                            # 独立运行后台 CDP 守护进程（watch）
npm run once                         # 单次扫描并注入当前打开的 AGY 页面
npm run status                       # 查看连接状态、目标页面与当前配置
npm run remove                       # 从所有页面无痕移除注入样式与动效
node sidecars/daemon/main.mjs --preview  # 纯内存启动面板 UI 预览（不改配置、不连 CDP）
```

---

## 核心特性

### 11 套主题与 5 款 AgyTheme 动态场景壁纸

- **6 套基础主题**：`obsidian`（黑曜石）、`warm`（暖灰）、`light`（极简白）、`midnight`（午夜蓝）、`forest`（苍松墨）、`paper`（柔纸白）。
- **5 套 AgyTheme 示例主题**（主题色板 × 专属 WebGL2 动态场景一键套用）：

| 主题 ID | 名称 | 明暗 | 配套动态场景 | 视觉风格 |
| :--- | :--- | :---: | :---: | :--- |
| `washi` | 宣墨 · 暗卷 | 深色 | `washi` | 松烟墨山、远山薄雾与微闪流金箔 |
| `washi-light` | 御窑 · 宣纸 | 浅色 | `washi` | 暖宣纸纹、淡墨远岫、水面倒影与朱砂点缀 |
| `eclipse` | 星空 · 日蚀 | 深色 | `eclipse` | 墨曜深空、星野尘带与柔光日冕 |
| `eclipse-light` | 镜湖 · 破晓 | 浅色 | `eclipse` | 乌尤尼盐湖破晓天色、海玻璃青与湖面镜影 |
| `impasto` | 厚涂 · 夜画 | 深色 | `impasto` | 蓝黑亚麻布底、普鲁士蓝至青瓷厚涂油彩映赭金 |

- **强调色与一键预设**：内置 `cobalt`、`iris`、`amber`、`mono` 4 档强调色，支持任意十六进制 `customAccent`（自动推导对比文字色、链接色与四段棱镜色带）；并提供 **极夜专注**、**暖绒阅读**、**赛博霓虹**、**极简省电** 4 套一键预设，以及 JSON 配置导出/导入。

### 自定义图片壁纸与自适应配色

- **图片上传与安全持久化**：支持拖拽或选择 **PNG / JPEG / WebP / GIF**，前端自动压缩（最大边 1920px、WebP/JPEG 质量 0.86），后端魔数校验并限制 3 MiB 上限，独立存储在 `wallpaper.json` 中。
- **K-means 自适应配色**：前端对壁纸进行 64×64 中心加权降采样与 `k=6` 聚类提色，按 WCAG 对比度标准（正文 ≥ 7.0、主色/链接 ≥ 4.5）自动生成界面配色变量，支持独立调节 `bgOpacity`、`bgBlur`、`bgTintStrength` 与 `bgTone`（自动 / 偏暗 / 偏亮）。
- **三层合成与 Browser-Hole 保护**：
  - **Layer-0**：独立背景场景/壁纸画布与单层羽化暗角（`--guise-reading-veil` / `--guise-edge-veil`）。
  - **Layer-1**：主对话链路透明透出 + 侧边栏与分屏辅助页单层磨砂玻璃。
  - **Layer-2**：代码编辑器（Monaco）、终端（xterm）、代码块、弹窗、菜单与输入卡片高可读性保护；最高优先级保护 `[data-has-browser-hole="true"]` 浏览器镂空区域不被遮挡。

### 光影、粒子、阅读体验与桌宠

- **WebGL2 底部微光**：可调亮度（`0..100`）、高度（`16..48`）、8 种色调、作用范围与速度。
- **4 风格背景粒子**：支持 `ripple`（字符波纹）、`stardust`（悬浮星尘）、`rain`（极简雨丝）、`constellation`（星座连线），可独立控制字符集、密度、速度、仅交互显示以及 `ripplePointer` 指针交互开关。
- **阅读与排版增强**：支持原厂字体默认不覆盖、字体切换、聊天字号缩放（`90%..120%`）、阅读栏宽、3 种用户气泡风格、CSS Custom Highlight API 流式逐词淡入（`streamFeather`）以及无损同步美化 `antigravity-pulse` 状态栏。
- **像素四宠生态**：内置 4 只原创像素宠物（火蟹 `c`、暗影猫 `k`、白龙 `d`、蓝鲸 `w`）及迷你三宠（`+m`），支持自定义阵容 `r:<slots>[+m]`、11 款栖息地摆件与 5 种互动动作（喂甜甜圈、喂咖啡、叠叠乐、欢呼、小剧场）。

### 轻量与跨平台工程底座

- **零第三方运行时依赖**：纯 Node.js >= 22 + 原生 WebGL2 / Canvas2D / CSS，无 Electron 打包负担。
- **稳健的注入与恢复**：自动处理页面启动延迟挂载、重载竞态重试、WebGL 不可用时的 Canvas2D 降级绘制，以及 Windows 升级时的目录句柄释放（防 `EBUSY`）。
- **Linux Niri 窗口管理器适配**：自动识别 `NIRI_SOCKET` 或桌面环境变量，设置 `data-guise-wm="niri"` 自动隐藏无意义的最小化/最大化按钮并保留关闭按钮。

---

## 版本检测与一键更新

从 `v0.2.1` 起内置完整的在线版本检测与安全自更新能力：

- **后台自动检测**：Sidecar 启动后延迟检查 GitHub Releases 最新版本，结果缓存在 `update-cache.json`（默认 12 小时内不重复请求）；遇 GitHub API 限流时自动回退至网页重定向解析版本，离线或网络异常时静默忽略，不阻塞启动。
- **面板提示 + 一键更新**：检测到新版本后，原生侧边栏面板和应用内设置抽屉顶部都会显示更新横幅，点击 **一键更新** 即在本地 Node 后台完成：下载对应平台安装包 → 强制校验 `SHA256SUMS.txt` → 原子覆写插件目录（完整保留配置与壁纸）→ Sidecar 自动重启并刷新面板。
- **随时手动检查**：点击面板或抽屉顶栏版本号（如 `v0.2.1`）可立即触发检查；也支持终端执行：

```bash
agy-guise update --check   # 仅检查是否有新版本
agy-guise update           # 检查并一键更新至最新版本
agy-guise update --force   # 强制重新下载并覆盖安装最新版本
```

---

## CLI 命令与 41 项配置参考

### CLI 命令

| 命令 | 说明 |
| :--- | :--- |
| `agy-guise watch`（默认） | 启动后台 CDP 监听守护进程，自动注入并监听配置热重载 |
| `agy-guise once` | 单次向当前打开的所有符合条件的 AGY 页面注入或刷新 |
| `agy-guise remove` | 从所有已注入页面安全移除样式、壁纸、粒子与桌宠 |
| `agy-guise toggle` / `open` / `drawer` | 切换运行中 AGY 页面里的内嵌设置抽屉显隐 |
| `agy-guise status` | 查看守护进程、CDP 端口、目标页面与当前完整配置 |
| `agy-guise set <key> <value>` | 修改单个配置项并持久化至 `config.json` |
| `agy-guise reset` | 将全部配置重置为默认值 |
| `agy-guise update [--check] [--force]` | 检查或一键安装 GitHub 最新 Release |
| `agy-guise install-plugin` | 安装并注册为 AGY Sidecar 插件 |
| `agy-guise uninstall-plugin [--purge-data]` | 卸载插件（加 `--purge-data` 时同步清理配置、壁纸与日志） |

<details>
<summary><strong>展开查看全部 41 项扁平配置说明</strong></summary>

#### 外观与阅读（9 项）

| 配置键 | 可选值 / 范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `theme` | `obsidian` \| `warm` \| `light` \| `midnight` \| `forest` \| `paper` \| `washi` \| `washi-light` \| `eclipse` \| `eclipse-light` \| `impasto` | `obsidian` | 全局主题色板 |
| `accent` | `cobalt` \| `iris` \| `amber` \| `mono` | `cobalt` | 强调色方案 |
| `customAccent` | `#RGB` \| `#RRGGBB` \| `off` \| `none` \| `clear` | `""` | 自定义十六进制主色（留空则使用 `accent`） |
| `corners` | `crisp` \| `balanced` \| `soft` | `balanced` | 界面圆角风格 |
| `fontFamily` | `default` \| `system` \| `modern` \| `serif` \| `mono` | `default` | 字体方案（`default` 保持 AGY 原厂字体） |
| `chatFontScale` | `90..120` | `100` | 对话正文缩放百分比 |
| `readingWidth` | `compact` \| `standard` \| `wide` | `standard` | 对话阅读栏宽 |
| `bubbleStyle` | `nebula` \| `glass` \| `minimal` | `nebula` | 用户消息气泡材质 |
| `surfaceBlur` | `none` \| `subtle` \| `standard` \| `strong` | `standard` | 浮层与面板毛玻璃强度 |

#### 背景与壁纸（11 项）

| 配置键 | 可选值 / 范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `bgMode` | `none` \| `shader` \| `wallpaper` | `none` | 背景模式：关闭 / 动态场景 / 自定义图片 |
| `bgShader` | `washi` \| `eclipse` \| `impasto` | `eclipse` | 动态场景着色器 |
| `bgShaderSpeed` | `calm` \| `normal` \| `vivid` | `normal` | 动态场景动画速度 |
| `bgShaderQuality` | `low` \| `balanced` \| `high` | `balanced` | 渲染分辨率与质量档位 |
| `bgWallpaperId` | `<id>` \| `clear` | `""` | 当前已加载自定义壁纸的哈希 ID |
| `bgOpacity` | `10..95` | `55` | 背景可见度与阅读区遮罩透明度联动强度 |
| `bgBlur` | `0..24` | `0` | 自定义图片壁纸模糊半径（px，仅 `wallpaper` 模式） |
| `bgAutoPalette` | `true` \| `false` | `true` | 是否启用自定义壁纸 K-means 自适应配色 |
| `bgTintStrength` | `0..100` | `55` | 自适应配色对界面底色的染色强度 |
| `bgTone` | `auto` \| `dark` \| `light` | `auto` | 自适应配色的明暗倾向 |
| `bgPalette` | `<json>` \| `clear` | `null` | 提取并缓存的壁纸色板数据 |

#### 光影、粒子、阅读动效与 Pulse（19 项）

| 配置键 | 可选值 / 范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `prismRim` | `true` \| `false` | `true` | 输入框与关键容器棱镜微光描边 |
| `bottomAura` | `true` \| `false` | `true` | WebGL2 底部微光总开关 |
| `auraBrightness` | `0..100` | `65` | 底部微光亮度 |
| `auraHeight` | `16..48` | `26` | 底部微光高度（vh） |
| `auraTone` | `aurora` \| `prism` \| `sunset` \| `ember` \| `cobalt` \| `neon` \| `ice` \| `mono` | `aurora` | 底部微光色调 |
| `auraScope` | `all` \| `home` \| `chat` | `all` | 底部微光生效页面范围 |
| `auraSpeed` | `calm` \| `normal` \| `lively` | `normal` | 底部微光呼吸流动速度 |
| `chatRipple` | `off` \| `subtle` \| `medium` \| `full` | `medium` | 背景粒子显隐与强度 |
| `rippleStyle` | `ripple` \| `stardust` \| `rain` \| `constellation` | `ripple` | 粒子视觉风格 |
| `rippleScope` | `all` \| `home` \| `chat` | `all` | 粒子生效页面范围 |
| `rippleCharset` | `alnum` \| `kana` \| `matrix` \| `dots` | `alnum` | 字符波纹/雨丝使用的字符集 |
| `rippleDensity` | `sparse` \| `normal` \| `dense` | `normal` | 粒子密度 |
| `rippleSpeed` | `calm` \| `normal` \| `lively` | `normal` | 粒子运动速度 |
| `rippleInteractiveOnly` | `true` \| `false` | `false` | 是否仅在指针交互时触发粒子 |
| `ripplePointer` | `true` \| `false` | `true` | 是否响应鼠标移动/点击波纹与斥力 |
| `streamFeather` | `true` \| `false` | `true` | 流式回复逐词淡入效果 |
| `reducedMotion` | `system` \| `on` \| `off` | `system` | 减弱动效策略 |
| `pulseSkin` | `true` \| `false` | `true` | 同步美化 `antigravity-pulse` 状态栏 |
| `pulseCompact` | `true` \| `false` | `false` | 紧凑化 `antigravity-pulse` 展示 |

#### 像素桌宠（2 项）

| 配置键 | 可选值 / 范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `mascot` | `off` \| `crab` \| `minis` \| `quad` \| `quad-minis` \| `r:<slots>[+m]` | `quad-minis` | 桌宠阵容（支持 `c`/`k`/`d`/`w` 自由组合及 `+m` 迷你三宠） |
| `mascotHabitat` | `auto` \| `off` \| `lamp` \| `lantern` \| `candle` \| `campfire` \| `crystal` \| `starjar` \| `cactus` \| `hourglass` \| `coffee` \| `books` \| `vinyl` | `auto` | 桌宠栖息地摆件 |

</details>

---

## 与 `antigravity-pulse` 的关系

- `agy-guise` 对 `antigravity-pulse` 保持**完全只读、非侵入式**适配：不修改其插件目录与运行逻辑，仅在 `pulseSkin: true` 时根据当前主题动态同步其视觉配色（包含所有深浅主题及壁纸自适应色板）。
- 安装或卸载 `agy-guise` 时会完整保留 `~/.gemini/config/config.json` 中的其他插件条目。

---

## 卸载与数据路径

| 路径 | 用途 |
| :--- | :--- |
| `~/.gemini/config/plugins/agy-guise` | Sidecar 插件运行目录 |
| `~/.gemini/config/config.json` | Antigravity 插件注册表 |
| `~/.gemini/antigravity/sidecar_data/agy-guise/config.json` | 41 项外观配置（可用 `AGY_GUISE_CONFIG_DIR` 重定向） |
| `~/.gemini/antigravity/sidecar_data/agy-guise/wallpaper.json` | 自定义壁纸本地缓存 |
| `~/.gemini/antigravity/sidecar_data/agy-guise/update-cache.json` | 版本检查缓存（12 小时 TTL） |
| `~/.gemini/antigravity/sidecar_data/agy-guise/daemon.log` | 后台守护日志（超过 512 KB 自动截断保留尾部 64 KB） |

卸载插件（默认保留个人配置，加 `--purge-data` 一并清理数据目录）：

```bash
node ~/.gemini/config/plugins/agy-guise/bin/agy-guise.mjs uninstall-plugin
# 或彻底清除配置、壁纸与日志：
node ~/.gemini/config/plugins/agy-guise/bin/agy-guise.mjs uninstall-plugin --purge-data
```

---

## 常见问题

- **安装完看不到界面变化？**
  请确认 Antigravity 是带着 `--remote-debugging-port=9222` 启动的，并运行 `node ~/.gemini/config/plugins/agy-guise/bin/agy-guise.mjs status` 检查是否识别到 `DevToolsActivePort` 和目标页面。
- **侧边栏面板和设置抽屉有什么区别？**
  两者读写同一份 `config.json` 和 `wallpaper.json` 并实时同步：推荐使用 Antigravity 原生 Plugins 辅助侧边栏，若未打开侧边栏也随时可用 `Alt+Shift+G` / `Ctrl+Alt+G` 呼出页面内设置抽屉。
- **开启壁纸后觉得正文不够清晰怎么办？**
  调低「背景强度（`bgOpacity`）」会自动加厚阅读区羽化遮罩与磨砂层；编辑器、终端、代码块、弹窗与输入框始终受 Layer-2 保护保持高对比度。
- **点击更新提示网络错误或处于离线环境？**
  后台版本检查离线时会静默跳过，不影响任何本地功能；需要离线更新时也可随时手动下载 Release 包执行 `install.ps1` / `install.sh` 或 `npm run install-plugin`。

---

## License

[MIT](LICENSE)

<div align="center">
  <img src="assets/logo.svg" alt="AGY Guise Logo" width="84" height="84" />
  <h1>AGY Guise</h1>
  <p>专为 Antigravity (AGY) 打造的轻量、零第三方依赖、Windows 稳定运行的外观换肤、4 风格背景粒子、像素四宠生态与 <code>antigravity-pulse</code> 无损换肤插件。</p>
  <p>
    <a href="https://github.com/demgkp1/antigravity-guise">GitHub 仓库</a> ·
    <a href="#效果演示">效果演示</a> ·
    <a href="#安装方式">一键安装</a> ·
    <a href="#核心特性">核心特性</a> ·
    <a href="#cli-命令与-29-项配置参考">29 项配置参考</a> ·
    <a href="#常见问题">常见问题</a>
  </p>
  <br />
  <img src="docs/previews/showcase-obsidian.png" alt="AGY Guise 黑曜主题、极光微光、像素四宠与 3 分页设置抽屉预览" width="100%" />
</div>

---

## 效果演示

> 以下截图均由 `agy-guise` 真实渲染引擎（皮肤 CSS + WebGL2 底部微光 + 四风格背景粒子 + 像素桌宠舞台 + 3 分页设置抽屉）实机截取。

| 黑曜 Obsidian · 外观与预设 | 赛博霓虹 · 星座粒子与光影分页 |
| :---: | :---: |
| <img src="docs/previews/showcase-obsidian.png" alt="黑曜主题与外观分页" width="100%" /><br/><sub>黑曜 × 钴蓝 × 字符波纹 × 极光微光 × 四宠全家福</sub> | <img src="docs/previews/showcase-particles.png" alt="光影分页与星座连线粒子" width="100%" /><br/><sub>利落圆角 × 紫罗兰 × 星座连线粒子 × 霓虹微光</sub> |

| 暖炭陶土 · 星尘粒子与桌宠分页 | 清亮 Light · 极简雨丝与柔和圆角 |
| :---: | :---: |
| <img src="docs/previews/showcase-warm-mascot.png" alt="暖炭主题与桌宠分页" width="100%" /><br/><sub>暖炭 × 陶土色 × 衬线阅读 × 悬浮星尘 × 11 款摆件与互动</sub> | <img src="docs/previews/showcase-light.png" alt="清亮浅色主题与极简雨丝" width="100%" /><br/><sub>清亮浅色 × 紫罗兰 × 极简雨丝 × 星云气泡 × 柔和圆角</sub> |

---

## 安装方式

### 方式一：GitHub Release 一键自动安装（推荐，免克隆）

**Windows (PowerShell):**

```powershell
irm https://github.com/demgkp1/antigravity-guise/releases/latest/download/install.ps1 | iex
```

**macOS / Linux (Shell):**

```bash
curl -fsSL https://github.com/demgkp1/antigravity-guise/releases/latest/download/install.sh | sh
```

> 也兼容 `| bash`，并支持通过环境变量 `AGY_GUISE_VERSION=vX.Y.Z` 指定安装版本（例如 `curl -fsSL https://github.com/demgkp1/antigravity-guise/releases/latest/download/install.sh | AGY_GUISE_VERSION=vX.Y.Z sh`）。

安装脚本会自动完成以下操作：
1. 校验本地 `Node.js >= 22` 运行环境。
2. 下载最新 Release 精简包并安装至 `~/.gemini/config/plugins/agy-guise`。
3. 原子更新 `~/.gemini/config/config.json` 注册并启用插件（完整保留既有插件如 `antigravity-pulse` 与 `userSettings`）。
4. 若检测到 Antigravity 正在运行，自动尝试热注入；否则重启或重载 Antigravity 窗口后由 Sidecar 自动拉起。

---

### 开启远程调试端口（首次必看）

`agy-guise` 通过本地 CDP 端口注入界面，首次使用前请确保 Antigravity 已开启 `--remote-debugging-port=9222`：

- **Windows**：完全退出 Antigravity 后，右键桌面或开始菜单快捷方式 → **属性** → 在「目标」末尾追加 `--remote-debugging-port=9222`（注意前面保留一个空格），保存并通过该快捷方式重启。
- **macOS**：完全退出 Antigravity 后，在终端执行：
  ```bash
  open -a "Antigravity" --args --remote-debugging-port=9222
  ```
- **Linux**：在 `.desktop` 启动器文件的 `Exec=` 行末尾追加 `--remote-debugging-port=9222`，或直接在终端运行：
  ```bash
  antigravity --remote-debugging-port=9222
  ```

---

### 方式二：从源码安装为 Sidecar 插件

```bash
git clone https://github.com/demgkp1/antigravity-guise.git
cd antigravity-guise
npm run install-plugin
```

该命令会将运行时文件安全复制至 `~/.gemini/config/plugins/agy-guise`（拒绝任何符号链接），并在 `~/.gemini/config/config.json` 中启用 `agy-guise`。

---

### 方式三：独立 CLI 运行 / 调试

不安装为插件时，也可直接在仓库目录通过命令行启动或调试：

```bash
npm start          # 启动后台 CDP 监听守护进程（默认 watch）
npm run once       # 单次扫描当前符合条件的 AGY 页面并注入
npm run status     # 查看守护进程、CDP 端口、目标页面与当前配置
npm run remove     # 从所有已注入页面安全移除样式、粒子与桌宠
```

---

## 核心特性

在 Antigravity 窗口内按 **`Alt+Shift+G`**（或点击右上角触发按钮）即可随时呼出 **3 分页悬浮抽屉**，所有调整实时热生效并原子写入配置；同时支持 **JSON 一键导出**、**粘贴或文件导入** 与 **两步防误触重置**。

### 1. 外观与阅读
- **3 套主题底色**：黑曜（`obsidian`）、暖炭（`warm`）、清亮（`light`），抽屉内提供实时配色缩略图预览。
- **4 套强调色 + 任意自定义取色**：内置 `Cobalt` / `Iris` / `Amber` / `Mono`，并支持 `#RGB` / `#RRGGBB` 自定义取色器，自动派生高对比前景色、链接色与棱镜四色渐变。
- **3 档圆角与 3 种气泡**：支持利落（`sharp`）/ 均衡（`balanced`）/ 柔和（`soft`）圆角（附 SVG 角线预览），以及简约（`glass`）/ 棱镜（`prism`）/ 星云（`aura`）三种对话气泡风格。
- **4 套一键快捷预设**：**极夜专注**、**暖绒阅读**、**赛博霓虹**、**极简省电**，一键切换整套视觉与动效组合。
- **阅读排版与材质**：支持字体（默认 / 系统 / 衬线 / 等宽）、字号缩放（`90%–120%`）、阅读宽度（全宽 / 舒适 / 专注）及 4 档磨砂模糊强度（关 / 轻 / 标准 / 浓）。

### 2. 光影与粒子
- **底部极光微光**：可独立控制开关、亮度（`0–100`）、高度（`16–48`）、8 种色调（跟随 / 棱镜 / 暖金 / 钴蓝 / 紫罗兰 / 琥珀 / 霓虹 / 单色）、生效范围（全页 / 首页 / 对话）与流速。
- **单画布 4 风格背景粒子**：支持字符波纹（`ripple`，含字母 / 假名 / 矩阵 / 星点 4 套字符集）、悬浮星尘（`stardust`）、极简雨丝（`rain`）、星座连线（`constellation`），可精细调节强度、生效范围、密度、流速与「仅交互点亮」。
- **细节光效与动效策略**：支持棱镜追光边框（`prismRim`）、流式文字羽化（`streamFeather`）及全局减弱动效策略（随系统 / 开启 / 关闭）。
- **`antigravity-pulse` 无损兼容**：提供 `pulseSkin` 与 `pulseCompact` 开关，以非侵入式样式层实现视觉统一与紧凑排版。

### 3. 桌宠与互动
- **像素四宠 + 迷你蟹编队**：支持火蟹（`c`）、暗影猫（`k`）、白龙（`d`）、蓝鲸（`w`）与迷你蟹×3（`m`）自由组合，内置关（`off`）、双宠（`crab`）、+迷你（`minis`）、全员（`quad`）、全家福（`quad-minis`）及自定义编码 `r:<slots>[+m]`。
- **11 款像素角落摆件**：支持自动按时段轮换（`auto`）、关闭（`off`）或固定指定摆件——台灯、灯笼、蜡烛、营火、水晶、星瓶、仙人掌、沙漏、咖啡、书堆、黑胶。
- **5 种面板一键互动**：直接在抽屉内触发 **甜甜圈**、**咖啡**、**叠高高**、**欢呼**、**剧场** 等趣味互动。

### 4. 轻量工程底座
- **零第三方依赖**：纯 `Node.js >= 22` ESM 实现，基于内置 `fetch` 与全局 `WebSocket` 直连本地 CDP。
- **Windows 稳定性加固**：通过 `fs.realpathSync.native` 解析后监听 `DevToolsActivePort` 父目录，规避 Windows 8.3 短路径问题并辅以低频轮询兜底；配置与注册表采用 UTF-8 BOM 剥离 + 同目录临时文件原子重命名落盘。

---

## CLI 命令与 29 项配置参考

可通过 `node ./bin/agy-guise.mjs <command>` 或全局链接后的 `agy-guise <command>` 执行以下命令：

| 命令 | 说明 |
| --- | --- |
| `agy-guise` / `agy-guise watch` | 启动后台 CDP 监听守护进程（默认命令，追踪新窗口与配置热更新） |
| `agy-guise once` | 单次扫描当前符合条件的 AGY 页面并注入 |
| `agy-guise remove` | 从所有已注入页面安全移除样式、光效、粒子、桌宠与抽屉 |
| `agy-guise status` | 查看守护进程状态、CDP 端口连通性、目标页面与当前 29 项配置 |
| `agy-guise set <key> <value>` | 修改单条配置并原子写入 `config.json` |
| `agy-guise reset` | 将全部 29 项配置重置为默认值 |
| `agy-guise install-plugin` | 安装为 AGY 原生 Sidecar 插件至 `~/.gemini/config/plugins/agy-guise` |
| `agy-guise uninstall-plugin [--purge-data]` | 安全卸载插件并清理注入样式；加上 `--purge-data` 一并删除数据目录 |
| `agy-guise help` / `--help` / `-h` | 显示命令行帮助与全部配置项说明 |

### 全部 29 项平铺配置键

配置默认存储于 `~/.gemini/antigravity/sidecar_data/agy-guise/config.json`（可通过环境变量 `AGY_GUISE_CONFIG_DIR` 覆盖）。

#### 外观与阅读（9 项）

| 配置键 | 类型 / 可选值 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `theme` | `obsidian` \| `warm` \| `light` | `obsidian` | 整体主题底色（黑曜 / 暖炭 / 清亮） |
| `accent` | `cobalt` \| `iris` \| `amber` \| `mono` | `cobalt` | 预设强调色系 |
| `customAccent` | `#RGB` \| `#RRGGBB` \| `off` \| `none` \| `clear` \| `""` | `""` | 自定义强调色；设值后覆盖 `accent` 并派生前景色与棱镜四色 |
| `corners` | `sharp` \| `balanced` \| `soft` | `balanced` | 界面卡片与控件圆角弧度（利落 / 均衡 / 柔和） |
| `fontFamily` | `default` \| `system` \| `serif` \| `mono` | `default` | 界面与对话字体族（默认 / 系统 / 衬线 / 等宽） |
| `chatFontScale` | 整数 `90..120` | `100` | 对话正文字号缩放百分比（90%–120%） |
| `readingWidth` | `full` \| `comfortable` \| `focused` | `full` | 对话内容区阅读宽度（全宽 / 舒适 / 专注） |
| `bubbleStyle` | `glass` \| `prism` \| `aura` | `prism` | 对话气泡材质风格（简约 / 棱镜 / 星云） |
| `surfaceBlur` | `off` \| `light` \| `standard` \| `rich` | `standard` | 面板与浮层磨砂模糊强度（关 / 轻 / 标准 / 浓） |

#### 光影、粒子与 Pulse 兼容（18 项）

| 配置键 | 类型 / 可选值 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `prismRim` | `true` \| `false` | `true` | 鼠标悬停卡片时的棱镜追光边框 |
| `bottomAura` | `true` \| `false` | `true` | 底部极光微光氛围层开关 |
| `auraBrightness` | 整数 `0..100` | `65` | 底部极光亮度百分比 |
| `auraHeight` | 整数 `16..48` | `32` | 底部极光高度范围 |
| `auraTone` | `follow` \| `prism` \| `warm` \| `cobalt` \| `iris` \| `amber` \| `neon` \| `mono` | `follow` | 底部极光色调（默认跟随当前强调色） |
| `auraScope` | `all` \| `home` \| `chat` | `all` | 底部极光生效页面范围（全页 / 首页 / 对话） |
| `auraSpeed` | `calm` \| `normal` \| `lively` | `normal` | 底部极光流动速率（柔和 / 标准 / 灵动） |
| `chatRipple` | `off` \| `subtle` \| `medium` \| `full` | `subtle` | 背景粒子总开关与强度档位（关 / 微弱 / 适中 / 充沛） |
| `rippleStyle` | `ripple` \| `stardust` \| `rain` \| `constellation` | `ripple` | 背景粒子风格（字符波纹 / 悬浮星尘 / 极简雨丝 / 星座连线） |
| `rippleScope` | `all` \| `home` \| `chat` | `all` | 背景粒子生效页面范围（全页 / 首页 / 对话） |
| `rippleCharset` | `alnum` \| `kana` \| `matrix` \| `dots` | `alnum` | 字符波纹使用的字符集（字母 / 假名 / 矩阵 / 星点） |
| `rippleDensity` | `sparse` \| `normal` \| `dense` | `normal` | 背景粒子分布密度（稀疏 / 标准 / 致密） |
| `rippleSpeed` | `calm` \| `normal` \| `lively` | `normal` | 背景粒子运动速度（柔和 / 标准 / 灵动） |
| `rippleInteractiveOnly` | `true` \| `false` | `false` | 是否仅在指针交互/悬停周边点亮粒子 |
| `streamFeather` | `true` \| `false` | `true` | 流式输出文字末梢柔化羽化效果 |
| `reducedMotion` | `system` \| `on` \| `off` | `system` | 减弱动效策略（随系统 / 强制开启 / 强制关闭） |
| `pulseSkin` | `true` \| `false` | `true` | `antigravity-pulse` 面板零冲突统一换肤 |
| `pulseCompact` | `true` \| `false` | `false` | `antigravity-pulse` 面板紧凑布局模式 |

#### 桌宠（2 项）

| 配置键 | 类型 / 可选值 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `mascot` | `off` \| `crab` \| `minis` \| `quad` \| `quad-minis` \| `r:<slots>[+m]` | `quad-minis` | 像素桌宠编队；`r:` 支持按物种自由组合（`c` 火蟹、`k` 暗影猫、`d` 白龙、`w` 蓝鲸、`+m` 迷你蟹×3，如 `r:c1,d1+m`） |
| `mascotHabitat` | `auto` \| `off` \| `lamp` \| `lantern` \| `candle` \| `campfire` \| `crystal` \| `starjar` \| `cactus` \| `hourglass` \| `coffee` \| `books` \| `vinyl` | `auto` | 角落像素摆件模式（自动时段轮换 / 关闭 / 11 款固定摆件） |

---

## 与 `antigravity-pulse` 的关系

`agy-guise` 与 `antigravity-pulse` 定位互补、彼此独立：
- `antigravity-pulse` 负责配额监控、指标采集与面板功能本身；`agy-guise` **不替代、不修改** `antigravity-pulse` 的任何数据采集逻辑与插件注册状态。
- 当 `pulseSkin: true` 时，`agy-guise` 仅通过非侵入式 CSS 变量与轻量样式层对 Pulse 面板进行配色与质感统一（可选配合 `pulseCompact: true` 启用紧凑密度），关闭 `pulseSkin` 即可立即恢复原貌。

---

## 卸载与数据路径

### 卸载命令

**免克隆一键安装后的卸载（直接调用已安装的插件 CLI）：**

```powershell
# Windows (PowerShell)：仅卸载插件、停止守护进程并清理页面注入，保留用户配置
node "$HOME\.gemini\config\plugins\agy-guise\bin\agy-guise.mjs" uninstall-plugin

# Windows (PowerShell)：彻底卸载，并同步清理数据目录
node "$HOME\.gemini\config\plugins\agy-guise\bin\agy-guise.mjs" uninstall-plugin --purge-data
```

```bash
# macOS / Linux：仅卸载插件、停止守护进程并清理页面注入，保留用户配置
node ~/.gemini/config/plugins/agy-guise/bin/agy-guise.mjs uninstall-plugin

# macOS / Linux：彻底卸载，并同步清理 ~/.gemini/antigravity/sidecar_data/agy-guise
node ~/.gemini/config/plugins/agy-guise/bin/agy-guise.mjs uninstall-plugin --purge-data
```

**若在源码仓库目录内执行：**

```bash
# 仅卸载插件、停止守护进程并清理页面注入，保留用户配置文件
node ./bin/agy-guise.mjs uninstall-plugin

# 彻底卸载，并同步清理 ~/.gemini/antigravity/sidecar_data/agy-guise
node ./bin/agy-guise.mjs uninstall-plugin --purge-data
```

### 相关路径一览

- **插件安装目录**：`~/.gemini/config/plugins/agy-guise`
- **插件注册表**：`~/.gemini/config/config.json`
- **用户配置文件**：`~/.gemini/antigravity/sidecar_data/agy-guise/config.json`（可通过 `AGY_GUISE_CONFIG_DIR` 覆盖）
- **守护进程日志**：`~/.gemini/antigravity/sidecar_data/agy-guise/daemon.log`（超过 `512 KB` 自动截断保留尾部 `64 KB`）

---

## 常见问题

1. **提示找不到 Node.js 或版本不满足要求**
   - 请确保系统已安装 `Node.js >= 22.0.0`（可通过 `node -v` 验证），且在当前终端及 Sidecar 启动环境中均可找到 `node` 可执行文件。
2. **安装后界面未立即变化，或提示 `Antigravity CDP port not found`**
   - 请确认 Antigravity 已按上文[开启远程调试端口（首次必看）](#开启远程调试端口首次必看)开启本地远程调试端口（也可通过环境变量 `AG_CDP_PORT` 手动指定端口号或端口文件绝对路径）。各平台默认 `DevToolsActivePort` 路径如下：
     - **Windows**：`%APPDATA%\Antigravity\DevToolsActivePort`
     - **macOS**：`~/Library/Application Support/Antigravity/DevToolsActivePort`
     - **Linux**：`${XDG_CONFIG_HOME:-~/.config}/Antigravity/DevToolsActivePort`
   - 若安装时 Antigravity 尚未开启调试端口或 Sidecar 尚未加载新插件，重启或重载 Antigravity 窗口即可自动拉起；也可运行 `node ./bin/agy-guise.mjs status` 排查守护进程与 CDP 连通状态。
3. **如何临时停用页面效果而不卸载插件？**
   - 可运行 `node ./bin/agy-guise.mjs remove` 立即清除当前已注入的页面样式与组件，或在 `Alt+Shift+G` 抽屉中切换至「极简省电」预设。

---

## License

[MIT](package.json)

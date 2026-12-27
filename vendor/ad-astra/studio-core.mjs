import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/runtime-paths.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
function getAdAstraHome() {
  const override = process.env.AD_ASTRA_HOME?.trim();
  if (override) return path.resolve(override);
  return path.join(os.homedir(), ".gemini", "antigravity", "ad-astra");
}
function ciChild(parent, name) {
  const direct = path.join(parent, name);
  if (fs.existsSync(direct)) return direct;
  try {
    const target = name.toLowerCase();
    for (const entry of fs.readdirSync(parent, { withFileTypes: true })) {
      if (entry.name.toLowerCase() === target) return path.join(parent, entry.name);
    }
  } catch {
  }
  return null;
}
function appBundleAncestor(target) {
  for (let current = path.resolve(target); ; current = path.dirname(current)) {
    if (path.basename(current).toLowerCase().endsWith(".app")) return current;
    if (path.dirname(current) === current) return null;
  }
}
function realpathOrNull(target) {
  try {
    return fs.realpathSync(target);
  } catch {
    return null;
  }
}
function readOnlyLayout(installDir, resourcesDir, asarPath) {
  const probes = [
    installDir,
    resourcesDir,
    asarPath,
    realpathOrNull(installDir),
    realpathOrNull(resourcesDir),
    realpathOrNull(asarPath)
  ];
  let appBundle = null;
  for (const probe of probes) {
    if (!probe) continue;
    appBundle = appBundleAncestor(probe);
    if (appBundle) break;
  }
  return {
    appBundle,
    readOnly: appBundle !== null || process.platform === "darwin"
  };
}
function resolveInstallLayout(input) {
  const root = path.resolve(input);
  const base = path.basename(root).toLowerCase();
  let resources = null;
  let installDir = root;
  if (base === "app.asar") {
    resources = path.dirname(root);
    installDir = path.dirname(resources);
  } else if (base.endsWith(".app")) {
    const contents = ciChild(root, "Contents");
    if (contents) {
      installDir = contents;
      resources = ciChild(contents, "Resources");
    }
  } else if (base === "contents") {
    installDir = root;
    resources = ciChild(root, "Resources");
  } else if (base === "resources") {
    resources = root;
    installDir = path.dirname(root);
  } else {
    resources = ciChild(root, "resources");
    if (!resources) {
      const contents = ciChild(root, "Contents");
      if (contents) {
        installDir = contents;
        resources = ciChild(contents, "Resources");
      }
    }
  }
  if (!resources) return null;
  const asarPath = ciChild(resources, "app.asar") ?? path.join(resources, "app.asar");
  const { appBundle, readOnly } = readOnlyLayout(installDir, resources, asarPath);
  return {
    installDir,
    resourcesDir: resources,
    asarPath,
    appBundle,
    readOnly
  };
}
function isReadOnlyAsarPath(asarPath) {
  return resolveInstallLayout(asarPath)?.readOnly === true;
}
function layoutFromExecutable() {
  if (process.platform !== "darwin") return null;
  let current = path.dirname(process.execPath);
  for (let depth = 0; depth < 6; depth += 1) {
    const layout = resolveInstallLayout(current);
    if (layout && fs.existsSync(layout.asarPath)) return layout;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}
function findInstalledLayout() {
  const envDir = process.env.ANTIGRAVITY_INSTALL_DIR?.trim();
  if (envDir) {
    const layout = resolveInstallLayout(envDir);
    return layout && fs.existsSync(layout.asarPath) ? layout : null;
  }
  const running = layoutFromExecutable();
  if (running) return running;
  const localApp = process.env.LOCALAPPDATA?.trim() || path.join(os.homedir(), "AppData", "Local");
  const progFiles = process.env.ProgramFiles?.trim();
  const candidates = [
    path.join(localApp, "Programs", "antigravity"),
    path.join(localApp, "Programs", "Antigravity")
  ];
  if (progFiles) {
    candidates.push(path.join(progFiles, "Antigravity"));
  }
  if (process.platform === "darwin") {
    candidates.push("/Applications/Antigravity.app", path.join(os.homedir(), "Applications", "Antigravity.app"));
  }
  for (const dir of candidates) {
    const layout = resolveInstallLayout(dir);
    if (layout && fs.existsSync(layout.asarPath)) return layout;
  }
  return null;
}
function findInstalledInstallDir() {
  return findInstalledLayout()?.installDir ?? null;
}

// server/config-store.ts
import fs2 from "node:fs";
import os2 from "node:os";
import path2 from "node:path";

// ../design-tokens/dist/types.js
var DEFAULT_TYPOGRAPHY_CONFIG = {
  latinFont: "jetbrains-mono",
  cjkFont: "noto-sans-sc",
  headingFont: "saira",
  hudBespoke: true,
  ceremonialSerif: true
};
var LATIN_FONT_OPTIONS = [
  { id: "jetbrains-mono", label: "JetBrains Mono (Recommended)", labelZh: "JetBrains Mono\uFF08\u63A8\u8350\u9ED8\u8BA4\uFF09", stack: "'JetBrains Mono Variable', 'JetBrains Mono'" },
  { id: "saira", label: "Saira Variable (Industrial)", labelZh: "Saira \u53EF\u53D8\u5B57\uFF08\u5DE5\u4E1A\u94ED\u724C\uFF09", stack: "'Saira Variable', 'Saira'" },
  { id: "tektur", label: "Tektur Variable (Octagonal)", labelZh: "Tektur \u53EF\u53D8\u5B57\uFF08\u786C\u6838\u673A\u80FD\uFF09", stack: "'Tektur Variable', 'Tektur'" },
  { id: "bruno-ace", label: "Bruno Ace SC (Space Worm)", labelZh: "Bruno Ace SC\uFF08\u592A\u7A7A\u6D41\u7EBF\uFF09", stack: "'Bruno Ace SC', 'Audiowide'" },
  { id: "audiowide", label: "Audiowide (Orbital Display)", labelZh: "Audiowide\uFF08\u822A\u5929\u5706\u7BA1\uFF09", stack: "'Audiowide', 'Bruno Ace SC'" },
  { id: "inter", label: "Inter (Neutral Sans)", labelZh: "Inter\uFF08\u4E2D\u6027\u65E0\u886C\u7EBF\uFF09", stack: "'Inter'" },
  { id: "segoe-ui", label: "Segoe UI (Windows Native)", labelZh: "Segoe UI\uFF08\u7CFB\u7EDF\u539F\u751F\uFF09", stack: "'Segoe UI'" },
  { id: "system", label: "System UI", labelZh: "\u7CFB\u7EDF\u9ED8\u8BA4\u82F1\u6587", stack: "system-ui" },
  { id: "custom", label: "Custom Font Family\u2026", labelZh: "\u81EA\u5B9A\u4E49\u82F1\u6587\u5B57\u4F53\u2026", stack: "" }
];
var CJK_FONT_OPTIONS = [
  { id: "noto-sans-sc", label: "Noto Sans SC (Source Han)", labelZh: "\u601D\u6E90\u9ED1\u4F53\uFF08Noto Sans SC\uFF09", stack: "'Noto Sans SC', 'Source Han Sans SC', 'Microsoft YaHei UI'" },
  { id: "glow-sans-sc", label: "Glow Sans SC (Tight Counter)", labelZh: "\u672A\u6765\u8367\u9ED1\uFF08Glow Sans SC\uFF09", stack: "'Glow Sans SC', '\u672A\u6765\u8367\u9ED1', 'Noto Sans SC', 'Microsoft YaHei UI'" },
  { id: "microsoft-yahei", label: "Microsoft YaHei UI", labelZh: "\u5FAE\u8F6F\u96C5\u9ED1 UI", stack: "'Microsoft YaHei UI', 'Microsoft YaHei'" },
  { id: "pingfang-sc", label: "PingFang SC", labelZh: "\u82F9\u65B9\uFF08PingFang SC\uFF09", stack: "'PingFang SC', 'Hiragino Sans GB'" },
  { id: "sarasa-gothic", label: "Sarasa Gothic SC", labelZh: "\u66F4\u7EB1\u9ED1\u4F53\uFF08Sarasa Gothic\uFF09", stack: "'Sarasa UI SC', 'Sarasa Gothic SC'" },
  { id: "lxgw-wenkai", label: "LXGW WenKai", labelZh: "\u971E\u9E5C\u6587\u6977\uFF08LXGW WenKai\uFF09", stack: "'LXGW WenKai', 'LXGW WenKai Screen'" },
  { id: "noto-serif-sc", label: "Noto Serif SC (Ceremonial)", labelZh: "\u601D\u6E90\u5B8B\u4F53\uFF08Noto Serif SC\uFF09", stack: "'Noto Serif SC', 'Source Han Serif SC'" },
  { id: "system", label: "System CJK", labelZh: "\u7CFB\u7EDF\u9ED8\u8BA4\u4E2D\u6587", stack: "'Microsoft YaHei UI', 'PingFang SC', sans-serif" },
  { id: "custom", label: "Custom CJK Family\u2026", labelZh: "\u81EA\u5B9A\u4E49\u4E2D\u6587\u5B57\u4F53\u2026", stack: "" }
];
var HEADING_FONT_OPTIONS = [
  { id: "saira", label: "Saira Variable (Swiss / Industrial)", labelZh: "Saira \u53EF\u53D8\u5B57\uFF08\u745E\u58EB\u5DE5\u4E1A\u94ED\u724C\uFF09", stack: "'Saira Variable', 'Saira'" },
  { id: "tektur", label: "Tektur Variable (Hardcore Chamfer)", labelZh: "Tektur \u53EF\u53D8\u5B57\uFF08\u516B\u89D2\u5012\u89D2\u673A\u80FD\uFF09", stack: "'Tektur Variable', 'Tektur'" },
  { id: "astra-hud", label: "AstraHUD-Display (Bespoke WOFF2)", labelZh: "AstraHUD \u81EA\u7ED8\u5F02\u5F62\u4F53", stack: "'AstraHUD-Display', 'Tektur Variable'" },
  { id: "bruno-ace", label: "Bruno Ace SC (Space Worm)", labelZh: "Bruno Ace SC\uFF08\u592A\u7A7A\u6D41\u7EBF\uFF09", stack: "'Bruno Ace SC', 'Audiowide'" },
  { id: "audiowide", label: "Audiowide (Wide Tubular)", labelZh: "Audiowide\uFF08\u5BBD\u6241\u5706\u7BA1\uFF09", stack: "'Audiowide', 'Bruno Ace SC'" }
];
var LEGACY_LATIN_MAP = {
  archivo: "saira",
  "space-grotesk": "tektur",
  "ibm-plex-sans": "saira"
};
var LEGACY_CJK_MAP = {
  "source-han-serif": "noto-serif-sc",
  kaiti: "lxgw-wenkai"
};
function normalizeLatinFontId(raw) {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (s in LEGACY_LATIN_MAP)
    return LEGACY_LATIN_MAP[s];
  if (LATIN_FONT_OPTIONS.some((o) => o.id === s))
    return s;
  return DEFAULT_TYPOGRAPHY_CONFIG.latinFont;
}
function normalizeCjkFontId(raw) {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (s in LEGACY_CJK_MAP)
    return LEGACY_CJK_MAP[s];
  if (CJK_FONT_OPTIONS.some((o) => o.id === s))
    return s;
  return DEFAULT_TYPOGRAPHY_CONFIG.cjkFont;
}
function normalizeHeadingFontId(raw) {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (HEADING_FONT_OPTIONS.some((o) => o.id === s))
    return s;
  return DEFAULT_TYPOGRAPHY_CONFIG.headingFont ?? "saira";
}
function sanitizeFontFamily(value) {
  return (value ?? "").replace(/["';{}\r\n<>]/g, "").trim().slice(0, 180);
}
function resolveTypographyStacks(typography) {
  const latinId = normalizeLatinFontId(typography?.latinFont);
  const cjkId = normalizeCjkFontId(typography?.cjkFont);
  const headingId = normalizeHeadingFontId(typography?.headingFont);
  const hudBespoke = typography?.hudBespoke ?? DEFAULT_TYPOGRAPHY_CONFIG.hudBespoke;
  const ceremonialSerif = typography?.ceremonialSerif ?? DEFAULT_TYPOGRAPHY_CONFIG.ceremonialSerif ?? true;
  const customLatin = sanitizeFontFamily(typography?.customLatin);
  const customCjk = sanitizeFontFamily(typography?.customCjk);
  const latin = latinId === "custom" ? customLatin || "'Saira Variable', 'Saira'" : LATIN_FONT_OPTIONS.find((x) => x.id === latinId)?.stack || "'Saira Variable', 'Saira'";
  const cjk = cjkId === "custom" ? customCjk || "'Noto Sans SC', 'Source Han Sans SC', 'Microsoft YaHei UI'" : CJK_FONT_OPTIONS.find((x) => x.id === cjkId)?.stack || "'Noto Sans SC', 'Source Han Sans SC', 'Microsoft YaHei UI'";
  const heading = HEADING_FONT_OPTIONS.find((x) => x.id === headingId)?.stack || "'Saira Variable', 'Saira'";
  const logo = "'Bruno Ace SC', 'Audiowide', 'AstraHUD-Display', sans-serif";
  const ui = `${latin}, ${cjk}, system-ui, sans-serif`;
  const display = `${heading}, ${cjk}, system-ui, sans-serif`;
  const mono = "'JetBrains Mono Variable', 'JetBrains Mono', 'Cascadia Mono', Consolas, monospace";
  const stamp = hudBespoke ? "'AstraHUD-Telemetry', 'JetBrains Mono Variable', 'JetBrains Mono', monospace" : "'JetBrains Mono Variable', 'JetBrains Mono', monospace";
  const serif = ceremonialSerif ? "'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', Georgia, serif" : ui;
  return { latin, cjk, logo, display, ui, mono, stamp, serif };
}
var DEFAULT_TELEMETRY_CONFIG = {
  unifyEnabled: true,
  pulseSpeed: true,
  pulseCache: true,
  pulseContext: true,
  pulseQuota: false,
  capsuleQuota: true,
  capsuleContext: false
};
var DEFAULT_ASTRA_CONFIG = {
  schemaVersion: 1,
  revision: 1,
  updatedAt: "2026-12-04T00:00:00.000Z",
  enabled: true,
  preset: "lunar",
  schedule: {
    enabled: false,
    dayPreset: "lunar",
    nightPreset: "starfield",
    dayStartHour: 7,
    nightStartHour: 19
  },
  motion: true,
  bootOnStart: true,
  sound: false,
  density: "standard",
  homeStyle: "ad-astra",
  constellation: true,
  lowPower: false,
  locale: "zh",
  updateChannel: "stable",
  telemetry: { ...DEFAULT_TELEMETRY_CONFIG },
  typography: { ...DEFAULT_TYPOGRAPHY_CONFIG },
  customEpigraphs: {},
  pendingCommand: null
};

// ../design-tokens/dist/palettes.js
var PRESETS = [
  {
    id: "lunar",
    code: "RL-01 // TRIMOUNT",
    name: "\u7279\u91CC\u8499\u7A79\u9876 \xB7 \u767D\u663C",
    short: "\u7279\u91CC\u8499",
    english: "TRIMOUNT DOME",
    polarity: "light",
    dot: "#b93a32",
    epigraph: "\u4ECE\u6765\u6CA1\u6709\u4EBA\u8D28\u7591\u65E5\u5347\u6708\u843D\uFF0C\u4E5F\u6CA1\u6709\u4EBA\u8D28\u7591\u4E07\u7269\u751F\u957F\u3002",
    palette: {
      bg: "#f3f1e8",
      bg2: "#eae7dc",
      side: "#e6e3d8",
      elev: "#faf9f3",
      pop: "#f8f6ee",
      chrome: "#16181c",
      chromeInk: "#f4f2ea",
      ink: "#181a1f",
      ink2: "#3b4048",
      ink3: "#59606b",
      line: "#d1cdc0",
      lineSoft: "#e2dfd4",
      sideBorder: "#c6c1b3",
      sideSep: "rgba(22, 24, 28, 0.14)",
      sideHover: "rgba(185, 58, 50, 0.08)",
      accent: "#b93a32",
      accentHover: "#9f2d26",
      accentStrong: "#85221c",
      accentSoft: "rgba(185, 58, 50, 0.12)",
      accentRing: "rgba(185, 58, 50, 0.34)",
      ochre: "#e59a38",
      teal: "#74b8ae",
      codeBg: "#eae6d9",
      terminalBg: "#16181c",
      terminalHead: "#111317",
      terminalInk: "#f4f2ea",
      rowActiveBg: "#16181c",
      rowActiveInk: "#f4f2ea",
      rowActiveSub: "rgba(244, 242, 234, 0.68)",
      gridMinor: "rgba(22, 24, 28, 0.054)",
      gridMajor: "rgba(22, 24, 28, 0.11)",
      horizon: "rgba(116, 184, 174, 0.16)",
      glowSecondary: "rgba(229, 154, 56, 0.11)",
      rippleInk: "rgba(22, 24, 28, 0.24)",
      rippleAccent: "rgba(185, 58, 50, 0.38)"
    },
    titlebar: ["#16181c", "#f3f1e8"]
  },
  {
    id: "starfield",
    code: "RL-02 // AGY GUISE",
    name: "\u661F\u835A\u7834\u7A79 \xB7 \u5B64\u661F",
    short: "\u5B64\u661F\u7834\u7A79",
    english: "LONE TRAIL VOID",
    polarity: "dark",
    dot: "#d6493f",
    epigraph: "\u6B63\u56E0\u4E3A\u89E6\u4E0D\u53EF\u53CA\uFF0C\u5929\u7A7A\u624D\u662F\u6E4E\u4E8E\u5E7B\u60F3\u4E4B\u4EBA\u7684\u5F52\u5BBF\u3002",
    palette: {
      bg: "#111317",
      bg2: "#171a20",
      side: "#0d0f13",
      elev: "#1b1f26",
      pop: "#181b22",
      chrome: "#0b0d10",
      chromeInk: "#f4f2ea",
      ink: "#f4f2ea",
      ink2: "#a8aeb8",
      ink3: "#868e9c",
      line: "#2a2f3a",
      lineSoft: "#1f242d",
      sideBorder: "#252a34",
      sideSep: "rgba(244, 242, 234, 0.11)",
      sideHover: "rgba(214, 73, 63, 0.12)",
      accent: "#d6493f",
      accentHover: "#e55e54",
      accentStrong: "#ff8e84",
      accentSoft: "rgba(214, 73, 63, 0.18)",
      accentRing: "rgba(214, 73, 63, 0.42)",
      ochre: "#ebb04c",
      teal: "#7ec5ba",
      codeBg: "#14171d",
      terminalBg: "#14171d",
      terminalHead: "#0d0f13",
      terminalInk: "#f4f2ea",
      rowActiveBg: "#f4f2ea",
      rowActiveInk: "#16181c",
      rowActiveSub: "rgba(22, 24, 28, 0.68)",
      gridMinor: "rgba(244, 242, 234, 0.038)",
      gridMajor: "rgba(126, 197, 186, 0.09)",
      horizon: "rgba(126, 197, 186, 0.17)",
      glowSecondary: "rgba(214, 73, 63, 0.13)",
      rippleInk: "rgba(244, 242, 234, 0.26)",
      rippleAccent: "rgba(235, 176, 76, 0.42)"
    },
    titlebar: ["#0d0f13", "#f4f2ea"]
  },
  {
    id: "rhine",
    code: "RL-03 // PIONEER",
    name: "\u5148\u9A71\u8BA1\u5212 \xB7 \u83B1\u8335\u5377\u5B97",
    short: "\u5148\u9A71\u8BA1\u5212",
    english: "PIONEER SURVEY",
    polarity: "light",
    dot: "#e0641e",
    epigraph: "\u79D1\u5B66\u662F\u771F\u5207\u5730\u770B\u5411\u6BCF\u4E00\u4E2A\u4EBA\u3002",
    palette: {
      bg: "#f2ecdf",
      bg2: "#e8e0d0",
      side: "#e4dbc9",
      elev: "#faf6ec",
      pop: "#f7f2e6",
      chrome: "#1e1c1a",
      chromeInk: "#f7f2e6",
      ink: "#1e1c1a",
      ink2: "#5e574e",
      ink3: "#80776b",
      line: "#d1c6b2",
      lineSoft: "#e4dccb",
      sideBorder: "#c2b69f",
      sideSep: "rgba(30, 28, 26, 0.14)",
      sideHover: "rgba(224, 100, 30, 0.10)",
      accent: "#e0641e",
      accentHover: "#c75314",
      accentStrong: "#9e3e0b",
      accentSoft: "rgba(224, 100, 30, 0.14)",
      accentRing: "rgba(224, 100, 30, 0.36)",
      ochre: "#f09c46",
      teal: "#b8421a",
      codeBg: "#eae2d2",
      terminalBg: "#1e1c1a",
      terminalHead: "#171513",
      terminalInk: "#f7f2e6",
      rowActiveBg: "#1e1c1a",
      rowActiveInk: "#faf6ec",
      rowActiveSub: "rgba(250, 246, 236, 0.70)",
      gridMinor: "rgba(30, 28, 26, 0.055)",
      gridMajor: "rgba(224, 100, 30, 0.14)",
      horizon: "rgba(224, 100, 30, 0.14)",
      glowSecondary: "rgba(240, 156, 70, 0.11)",
      rippleInk: "rgba(30, 28, 26, 0.24)",
      rippleAccent: "rgba(224, 100, 30, 0.42)"
    },
    titlebar: ["#1e1c1a", "#f7f2e6"]
  },
  {
    id: "stasis",
    code: "RL-04 // ARC-01",
    name: "\u80FD\u91CF\u4E95 \xB7 \u9759\u6B62\u5927\u5385",
    short: "\u80FD\u91CF\u4E95",
    english: "ENERGY WELL",
    polarity: "dark",
    dot: "#eb7626",
    epigraph: "Per aspera ad astra \xB7 \u5FAA\u6B64\u82E6\u65C5\uFF0C\u4EE5\u8FBE\u5929\u9645",
    palette: {
      bg: "#161615",
      bg2: "#1f1e1c",
      side: "#121211",
      elev: "#262422",
      pop: "#21201d",
      chrome: "#10100f",
      chromeInk: "#f2ece0",
      ink: "#f2ece0",
      ink2: "#ada69a",
      ink3: "#80796f",
      line: "#383530",
      lineSoft: "#2a2824",
      sideBorder: "#45403a",
      sideSep: "rgba(242, 236, 224, 0.10)",
      sideHover: "rgba(235, 118, 38, 0.14)",
      accent: "#eb7626",
      accentHover: "#f58c42",
      accentStrong: "#ffab6b",
      accentSoft: "rgba(235, 118, 38, 0.18)",
      accentRing: "rgba(235, 118, 38, 0.44)",
      ochre: "#f4a853",
      teal: "#c2491d",
      codeBg: "#1c1b19",
      terminalBg: "#141413",
      terminalHead: "#10100f",
      terminalInk: "#f2ece0",
      rowActiveBg: "#f2ece0",
      rowActiveInk: "#161615",
      rowActiveSub: "rgba(22, 22, 21, 0.72)",
      gridMinor: "rgba(242, 236, 224, 0.04)",
      gridMajor: "rgba(235, 118, 38, 0.11)",
      horizon: "rgba(235, 118, 38, 0.15)",
      glowSecondary: "rgba(244, 168, 83, 0.10)",
      rippleInk: "rgba(242, 236, 224, 0.22)",
      rippleAccent: "rgba(235, 118, 38, 0.46)"
    },
    titlebar: ["#10100f", "#f2ece0"]
  },
  {
    id: "monochrome",
    code: "RL-05 // PRESERVER",
    name: "\u4FDD\u5B58\u8005 \xB7 \u65E7\u65E5\u663E\u50CF",
    short: "\u4FDD\u5B58\u8005",
    english: "PRESERVER ARCHIVE",
    polarity: "light",
    dot: "#181818",
    epigraph: "\u4E00\u4E07\u4E09\u5343\u5E74\u7684\u5149\u9634\uFF0C\u53EA\u5728\u5355\u8272\u663E\u50CF\u7BA1\u91CC\u7559\u4E0B\u4E00\u9053\u5750\u6807\u3002",
    palette: {
      bg: "#f6f6f6",
      bg2: "#ebebeb",
      side: "#e6e6e6",
      elev: "#fcfcfc",
      pop: "#f8f8f8",
      chrome: "#141414",
      chromeInk: "#f6f6f6",
      ink: "#141414",
      ink2: "#454545",
      ink3: "#737373",
      line: "#cccccc",
      lineSoft: "#dfdfdf",
      sideBorder: "#b0b0b0",
      sideSep: "rgba(20, 20, 20, 0.14)",
      sideHover: "rgba(20, 20, 20, 0.06)",
      accent: "#181818",
      accentHover: "#303030",
      accentStrong: "#121212",
      accentSoft: "rgba(20, 20, 20, 0.08)",
      accentRing: "rgba(20, 20, 20, 0.30)",
      ochre: "#5c5c5c",
      teal: "#9a9a9a",
      codeBg: "#ececec",
      terminalBg: "#161616",
      terminalHead: "#101010",
      terminalInk: "#f5f5f5",
      rowActiveBg: "#161616",
      rowActiveInk: "#f6f6f6",
      rowActiveSub: "rgba(246, 246, 246, 0.72)",
      gridMinor: "rgba(20, 20, 20, 0.048)",
      gridMajor: "rgba(20, 20, 20, 0.105)",
      horizon: "rgba(20, 20, 20, 0.06)",
      glowSecondary: "rgba(20, 20, 20, 0.04)",
      rippleInk: "rgba(20, 20, 20, 0.24)",
      rippleAccent: "rgba(20, 20, 20, 0.42)"
    },
    titlebar: ["#141414", "#f6f6f6"]
  },
  {
    id: "cathode",
    code: "RL-06 // FRISTON",
    name: "\u5F17\u91CC\u65AF\u987F \xB7 \u77F3\u68FA\u7EC8\u7AEF",
    short: "\u5F17\u91CC\u65AF\u987F",
    english: "FRISTON TERMINAL",
    polarity: "dark",
    dot: "#e6e6e6",
    epigraph: "\u795D\u4F60\u4EEC\u597D\u8FD0\uFF0C\u65B0\u4E16\u754C\u7684\u65C5\u4EBA\u4EEC\u3002",
    palette: {
      bg: "#131313",
      bg2: "#1b1b1b",
      side: "#101010",
      elev: "#222222",
      pop: "#1d1d1d",
      chrome: "#0d0d0d",
      chromeInk: "#f0f0f0",
      ink: "#f0f0f0",
      ink2: "#a6a6a6",
      ink3: "#7a7a7a",
      line: "#333333",
      lineSoft: "#262626",
      sideBorder: "#3f3f3f",
      sideSep: "rgba(240, 240, 240, 0.11)",
      sideHover: "rgba(240, 240, 240, 0.08)",
      accent: "#e6e6e6",
      accentHover: "#f5f5f5",
      accentStrong: "#ffffff",
      accentSoft: "rgba(230, 230, 230, 0.14)",
      accentRing: "rgba(230, 230, 230, 0.38)",
      ochre: "#9e9e9e",
      teal: "#5c5c5c",
      codeBg: "#181818",
      terminalBg: "#121212",
      terminalHead: "#0c0c0c",
      terminalInk: "#f0f0f0",
      rowActiveBg: "#f0f0f0",
      rowActiveInk: "#141414",
      rowActiveSub: "rgba(20, 20, 20, 0.70)",
      gridMinor: "rgba(240, 240, 240, 0.036)",
      gridMajor: "rgba(240, 240, 240, 0.088)",
      horizon: "rgba(240, 240, 240, 0.07)",
      glowSecondary: "rgba(240, 240, 240, 0.04)",
      rippleInk: "rgba(240, 240, 240, 0.24)",
      rippleAccent: "rgba(240, 240, 240, 0.44)"
    },
    titlebar: ["#0d0d0d", "#f0f0f0"]
  }
];
var PRESET_MAP = new Map(PRESETS.map((preset) => [preset.id, preset]));

// ../design-tokens/dist/tokens.js
var TYPOGRAPHY_TOKENS = {
  ...resolveTypographyStacks()
};

// ../../node_modules/zod/v3/external.js
var external_exports = {};
__export(external_exports, {
  BRAND: () => BRAND,
  DIRTY: () => DIRTY,
  EMPTY_PATH: () => EMPTY_PATH,
  INVALID: () => INVALID,
  NEVER: () => NEVER,
  OK: () => OK,
  ParseStatus: () => ParseStatus,
  Schema: () => ZodType,
  ZodAny: () => ZodAny,
  ZodArray: () => ZodArray,
  ZodBigInt: () => ZodBigInt,
  ZodBoolean: () => ZodBoolean,
  ZodBranded: () => ZodBranded,
  ZodCatch: () => ZodCatch,
  ZodDate: () => ZodDate,
  ZodDefault: () => ZodDefault,
  ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
  ZodEffects: () => ZodEffects,
  ZodEnum: () => ZodEnum,
  ZodError: () => ZodError,
  ZodFirstPartyTypeKind: () => ZodFirstPartyTypeKind,
  ZodFunction: () => ZodFunction,
  ZodIntersection: () => ZodIntersection,
  ZodIssueCode: () => ZodIssueCode,
  ZodLazy: () => ZodLazy,
  ZodLiteral: () => ZodLiteral,
  ZodMap: () => ZodMap,
  ZodNaN: () => ZodNaN,
  ZodNativeEnum: () => ZodNativeEnum,
  ZodNever: () => ZodNever,
  ZodNull: () => ZodNull,
  ZodNullable: () => ZodNullable,
  ZodNumber: () => ZodNumber,
  ZodObject: () => ZodObject,
  ZodOptional: () => ZodOptional,
  ZodParsedType: () => ZodParsedType,
  ZodPipeline: () => ZodPipeline,
  ZodPromise: () => ZodPromise,
  ZodReadonly: () => ZodReadonly,
  ZodRecord: () => ZodRecord,
  ZodSchema: () => ZodType,
  ZodSet: () => ZodSet,
  ZodString: () => ZodString,
  ZodSymbol: () => ZodSymbol,
  ZodTransformer: () => ZodEffects,
  ZodTuple: () => ZodTuple,
  ZodType: () => ZodType,
  ZodUndefined: () => ZodUndefined,
  ZodUnion: () => ZodUnion,
  ZodUnknown: () => ZodUnknown,
  ZodVoid: () => ZodVoid,
  addIssueToContext: () => addIssueToContext,
  any: () => anyType,
  array: () => arrayType,
  bigint: () => bigIntType,
  boolean: () => booleanType,
  coerce: () => coerce,
  custom: () => custom,
  date: () => dateType,
  datetimeRegex: () => datetimeRegex,
  defaultErrorMap: () => en_default,
  discriminatedUnion: () => discriminatedUnionType,
  effect: () => effectsType,
  enum: () => enumType,
  function: () => functionType,
  getErrorMap: () => getErrorMap,
  getParsedType: () => getParsedType,
  instanceof: () => instanceOfType,
  intersection: () => intersectionType,
  isAborted: () => isAborted,
  isAsync: () => isAsync,
  isDirty: () => isDirty,
  isValid: () => isValid,
  late: () => late,
  lazy: () => lazyType,
  literal: () => literalType,
  makeIssue: () => makeIssue,
  map: () => mapType,
  nan: () => nanType,
  nativeEnum: () => nativeEnumType,
  never: () => neverType,
  null: () => nullType,
  nullable: () => nullableType,
  number: () => numberType,
  object: () => objectType,
  objectUtil: () => objectUtil,
  oboolean: () => oboolean,
  onumber: () => onumber,
  optional: () => optionalType,
  ostring: () => ostring,
  pipeline: () => pipelineType,
  preprocess: () => preprocessType,
  promise: () => promiseType,
  quotelessJson: () => quotelessJson,
  record: () => recordType,
  set: () => setType,
  setErrorMap: () => setErrorMap,
  strictObject: () => strictObjectType,
  string: () => stringType,
  symbol: () => symbolType,
  transformer: () => effectsType,
  tuple: () => tupleType,
  undefined: () => undefinedType,
  union: () => unionType,
  unknown: () => unknownType,
  util: () => util,
  void: () => voidType
});

// ../../node_modules/zod/v3/helpers/util.js
var util;
(function(util2) {
  util2.assertEqual = (_) => {
  };
  function assertIs(_arg) {
  }
  util2.assertIs = assertIs;
  function assertNever(_x) {
    throw new Error();
  }
  util2.assertNever = assertNever;
  util2.arrayToEnum = (items) => {
    const obj = {};
    for (const item of items) {
      obj[item] = item;
    }
    return obj;
  };
  util2.getValidEnumValues = (obj) => {
    const validKeys = util2.objectKeys(obj).filter((k) => typeof obj[obj[k]] !== "number");
    const filtered = {};
    for (const k of validKeys) {
      filtered[k] = obj[k];
    }
    return util2.objectValues(filtered);
  };
  util2.objectValues = (obj) => {
    return util2.objectKeys(obj).map(function(e) {
      return obj[e];
    });
  };
  util2.objectKeys = typeof Object.keys === "function" ? (obj) => Object.keys(obj) : (object) => {
    const keys = [];
    for (const key in object) {
      if (Object.prototype.hasOwnProperty.call(object, key)) {
        keys.push(key);
      }
    }
    return keys;
  };
  util2.find = (arr, checker) => {
    for (const item of arr) {
      if (checker(item))
        return item;
    }
    return void 0;
  };
  util2.isInteger = typeof Number.isInteger === "function" ? (val) => Number.isInteger(val) : (val) => typeof val === "number" && Number.isFinite(val) && Math.floor(val) === val;
  function joinValues(array, separator = " | ") {
    return array.map((val) => typeof val === "string" ? `'${val}'` : val).join(separator);
  }
  util2.joinValues = joinValues;
  util2.jsonStringifyReplacer = (_, value) => {
    if (typeof value === "bigint") {
      return value.toString();
    }
    return value;
  };
})(util || (util = {}));
var objectUtil;
(function(objectUtil2) {
  objectUtil2.mergeShapes = (first, second) => {
    return {
      ...first,
      ...second
      // second overwrites first
    };
  };
})(objectUtil || (objectUtil = {}));
var ZodParsedType = util.arrayToEnum([
  "string",
  "nan",
  "number",
  "integer",
  "float",
  "boolean",
  "date",
  "bigint",
  "symbol",
  "function",
  "undefined",
  "null",
  "array",
  "object",
  "unknown",
  "promise",
  "void",
  "never",
  "map",
  "set"
]);
var getParsedType = (data) => {
  const t = typeof data;
  switch (t) {
    case "undefined":
      return ZodParsedType.undefined;
    case "string":
      return ZodParsedType.string;
    case "number":
      return Number.isNaN(data) ? ZodParsedType.nan : ZodParsedType.number;
    case "boolean":
      return ZodParsedType.boolean;
    case "function":
      return ZodParsedType.function;
    case "bigint":
      return ZodParsedType.bigint;
    case "symbol":
      return ZodParsedType.symbol;
    case "object":
      if (Array.isArray(data)) {
        return ZodParsedType.array;
      }
      if (data === null) {
        return ZodParsedType.null;
      }
      if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
        return ZodParsedType.promise;
      }
      if (typeof Map !== "undefined" && data instanceof Map) {
        return ZodParsedType.map;
      }
      if (typeof Set !== "undefined" && data instanceof Set) {
        return ZodParsedType.set;
      }
      if (typeof Date !== "undefined" && data instanceof Date) {
        return ZodParsedType.date;
      }
      return ZodParsedType.object;
    default:
      return ZodParsedType.unknown;
  }
};

// ../../node_modules/zod/v3/ZodError.js
var ZodIssueCode = util.arrayToEnum([
  "invalid_type",
  "invalid_literal",
  "custom",
  "invalid_union",
  "invalid_union_discriminator",
  "invalid_enum_value",
  "unrecognized_keys",
  "invalid_arguments",
  "invalid_return_type",
  "invalid_date",
  "invalid_string",
  "too_small",
  "too_big",
  "invalid_intersection_types",
  "not_multiple_of",
  "not_finite"
]);
var quotelessJson = (obj) => {
  const json = JSON.stringify(obj, null, 2);
  return json.replace(/"([^"]+)":/g, "$1:");
};
var ZodError = class _ZodError extends Error {
  get errors() {
    return this.issues;
  }
  constructor(issues) {
    super();
    this.issues = [];
    this.addIssue = (sub) => {
      this.issues = [...this.issues, sub];
    };
    this.addIssues = (subs = []) => {
      this.issues = [...this.issues, ...subs];
    };
    const actualProto = new.target.prototype;
    if (Object.setPrototypeOf) {
      Object.setPrototypeOf(this, actualProto);
    } else {
      this.__proto__ = actualProto;
    }
    this.name = "ZodError";
    this.issues = issues;
  }
  format(_mapper) {
    const mapper = _mapper || function(issue) {
      return issue.message;
    };
    const fieldErrors = { _errors: [] };
    const processError = (error) => {
      for (const issue of error.issues) {
        if (issue.code === "invalid_union") {
          issue.unionErrors.map(processError);
        } else if (issue.code === "invalid_return_type") {
          processError(issue.returnTypeError);
        } else if (issue.code === "invalid_arguments") {
          processError(issue.argumentsError);
        } else if (issue.path.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < issue.path.length) {
            const el = issue.path[i];
            const terminal = i === issue.path.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    };
    processError(this);
    return fieldErrors;
  }
  static assert(value) {
    if (!(value instanceof _ZodError)) {
      throw new Error(`Not a ZodError: ${value}`);
    }
  }
  toString() {
    return this.message;
  }
  get message() {
    return JSON.stringify(this.issues, util.jsonStringifyReplacer, 2);
  }
  get isEmpty() {
    return this.issues.length === 0;
  }
  flatten(mapper = (issue) => issue.message) {
    const fieldErrors = {};
    const formErrors = [];
    for (const sub of this.issues) {
      if (sub.path.length > 0) {
        const firstEl = sub.path[0];
        fieldErrors[firstEl] = fieldErrors[firstEl] || [];
        fieldErrors[firstEl].push(mapper(sub));
      } else {
        formErrors.push(mapper(sub));
      }
    }
    return { formErrors, fieldErrors };
  }
  get formErrors() {
    return this.flatten();
  }
};
ZodError.create = (issues) => {
  const error = new ZodError(issues);
  return error;
};

// ../../node_modules/zod/v3/locales/en.js
var errorMap = (issue, _ctx) => {
  let message;
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      if (issue.received === ZodParsedType.undefined) {
        message = "Required";
      } else {
        message = `Expected ${issue.expected}, received ${issue.received}`;
      }
      break;
    case ZodIssueCode.invalid_literal:
      message = `Invalid literal value, expected ${JSON.stringify(issue.expected, util.jsonStringifyReplacer)}`;
      break;
    case ZodIssueCode.unrecognized_keys:
      message = `Unrecognized key(s) in object: ${util.joinValues(issue.keys, ", ")}`;
      break;
    case ZodIssueCode.invalid_union:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_union_discriminator:
      message = `Invalid discriminator value. Expected ${util.joinValues(issue.options)}`;
      break;
    case ZodIssueCode.invalid_enum_value:
      message = `Invalid enum value. Expected ${util.joinValues(issue.options)}, received '${issue.received}'`;
      break;
    case ZodIssueCode.invalid_arguments:
      message = `Invalid function arguments`;
      break;
    case ZodIssueCode.invalid_return_type:
      message = `Invalid function return type`;
      break;
    case ZodIssueCode.invalid_date:
      message = `Invalid date`;
      break;
    case ZodIssueCode.invalid_string:
      if (typeof issue.validation === "object") {
        if ("includes" in issue.validation) {
          message = `Invalid input: must include "${issue.validation.includes}"`;
          if (typeof issue.validation.position === "number") {
            message = `${message} at one or more positions greater than or equal to ${issue.validation.position}`;
          }
        } else if ("startsWith" in issue.validation) {
          message = `Invalid input: must start with "${issue.validation.startsWith}"`;
        } else if ("endsWith" in issue.validation) {
          message = `Invalid input: must end with "${issue.validation.endsWith}"`;
        } else {
          util.assertNever(issue.validation);
        }
      } else if (issue.validation !== "regex") {
        message = `Invalid ${issue.validation}`;
      } else {
        message = "Invalid";
      }
      break;
    case ZodIssueCode.too_small:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `more than`} ${issue.minimum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `over`} ${issue.minimum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "bigint")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${new Date(Number(issue.minimum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.too_big:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `less than`} ${issue.maximum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `under`} ${issue.maximum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "bigint")
        message = `BigInt must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly` : issue.inclusive ? `smaller than or equal to` : `smaller than`} ${new Date(Number(issue.maximum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.custom:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_intersection_types:
      message = `Intersection results could not be merged`;
      break;
    case ZodIssueCode.not_multiple_of:
      message = `Number must be a multiple of ${issue.multipleOf}`;
      break;
    case ZodIssueCode.not_finite:
      message = "Number must be finite";
      break;
    default:
      message = _ctx.defaultError;
      util.assertNever(issue);
  }
  return { message };
};
var en_default = errorMap;

// ../../node_modules/zod/v3/errors.js
var overrideErrorMap = en_default;
function setErrorMap(map) {
  overrideErrorMap = map;
}
function getErrorMap() {
  return overrideErrorMap;
}

// ../../node_modules/zod/v3/helpers/parseUtil.js
var makeIssue = (params) => {
  const { data, path: path4, errorMaps, issueData } = params;
  const fullPath = [...path4, ...issueData.path || []];
  const fullIssue = {
    ...issueData,
    path: fullPath
  };
  if (issueData.message !== void 0) {
    return {
      ...issueData,
      path: fullPath,
      message: issueData.message
    };
  }
  let errorMessage = "";
  const maps = errorMaps.filter((m) => !!m).slice().reverse();
  for (const map of maps) {
    errorMessage = map(fullIssue, { data, defaultError: errorMessage }).message;
  }
  return {
    ...issueData,
    path: fullPath,
    message: errorMessage
  };
};
var EMPTY_PATH = [];
function addIssueToContext(ctx, issueData) {
  const overrideMap = getErrorMap();
  const issue = makeIssue({
    issueData,
    data: ctx.data,
    path: ctx.path,
    errorMaps: [
      ctx.common.contextualErrorMap,
      // contextual error map is first priority
      ctx.schemaErrorMap,
      // then schema-bound map if available
      overrideMap,
      // then global override map
      overrideMap === en_default ? void 0 : en_default
      // then global default map
    ].filter((x) => !!x)
  });
  ctx.common.issues.push(issue);
}
var ParseStatus = class _ParseStatus {
  constructor() {
    this.value = "valid";
  }
  dirty() {
    if (this.value === "valid")
      this.value = "dirty";
  }
  abort() {
    if (this.value !== "aborted")
      this.value = "aborted";
  }
  static mergeArray(status, results) {
    const arrayValue = [];
    for (const s of results) {
      if (s.status === "aborted")
        return INVALID;
      if (s.status === "dirty")
        status.dirty();
      arrayValue.push(s.value);
    }
    return { status: status.value, value: arrayValue };
  }
  static async mergeObjectAsync(status, pairs) {
    const syncPairs = [];
    for (const pair of pairs) {
      const key = await pair.key;
      const value = await pair.value;
      syncPairs.push({
        key,
        value
      });
    }
    return _ParseStatus.mergeObjectSync(status, syncPairs);
  }
  static mergeObjectSync(status, pairs) {
    const finalObject = {};
    for (const pair of pairs) {
      const { key, value } = pair;
      if (key.status === "aborted")
        return INVALID;
      if (value.status === "aborted")
        return INVALID;
      if (key.status === "dirty")
        status.dirty();
      if (value.status === "dirty")
        status.dirty();
      if (key.value !== "__proto__" && (typeof value.value !== "undefined" || pair.alwaysSet)) {
        finalObject[key.value] = value.value;
      }
    }
    return { status: status.value, value: finalObject };
  }
};
var INVALID = Object.freeze({
  status: "aborted"
});
var DIRTY = (value) => ({ status: "dirty", value });
var OK = (value) => ({ status: "valid", value });
var isAborted = (x) => x.status === "aborted";
var isDirty = (x) => x.status === "dirty";
var isValid = (x) => x.status === "valid";
var isAsync = (x) => typeof Promise !== "undefined" && x instanceof Promise;

// ../../node_modules/zod/v3/helpers/errorUtil.js
var errorUtil;
(function(errorUtil2) {
  errorUtil2.errToObj = (message) => typeof message === "string" ? { message } : message || {};
  errorUtil2.toString = (message) => typeof message === "string" ? message : message?.message;
})(errorUtil || (errorUtil = {}));

// ../../node_modules/zod/v3/types.js
var ParseInputLazyPath = class {
  constructor(parent, value, path4, key) {
    this._cachedPath = [];
    this.parent = parent;
    this.data = value;
    this._path = path4;
    this._key = key;
  }
  get path() {
    if (!this._cachedPath.length) {
      if (Array.isArray(this._key)) {
        this._cachedPath.push(...this._path, ...this._key);
      } else {
        this._cachedPath.push(...this._path, this._key);
      }
    }
    return this._cachedPath;
  }
};
var handleResult = (ctx, result) => {
  if (isValid(result)) {
    return { success: true, data: result.value };
  } else {
    if (!ctx.common.issues.length) {
      throw new Error("Validation failed but no issues detected.");
    }
    return {
      success: false,
      get error() {
        if (this._error)
          return this._error;
        const error = new ZodError(ctx.common.issues);
        this._error = error;
        return this._error;
      }
    };
  }
};
function processCreateParams(params) {
  if (!params)
    return {};
  const { errorMap: errorMap2, invalid_type_error, required_error, description } = params;
  if (errorMap2 && (invalid_type_error || required_error)) {
    throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);
  }
  if (errorMap2)
    return { errorMap: errorMap2, description };
  const customMap = (iss, ctx) => {
    const { message } = params;
    if (iss.code === "invalid_enum_value") {
      return { message: message ?? ctx.defaultError };
    }
    if (typeof ctx.data === "undefined") {
      return { message: message ?? required_error ?? ctx.defaultError };
    }
    if (iss.code !== "invalid_type")
      return { message: ctx.defaultError };
    return { message: message ?? invalid_type_error ?? ctx.defaultError };
  };
  return { errorMap: customMap, description };
}
var ZodType = class {
  get description() {
    return this._def.description;
  }
  _getType(input) {
    return getParsedType(input.data);
  }
  _getOrReturnCtx(input, ctx) {
    return ctx || {
      common: input.parent.common,
      data: input.data,
      parsedType: getParsedType(input.data),
      schemaErrorMap: this._def.errorMap,
      path: input.path,
      parent: input.parent
    };
  }
  _processInputParams(input) {
    return {
      status: new ParseStatus(),
      ctx: {
        common: input.parent.common,
        data: input.data,
        parsedType: getParsedType(input.data),
        schemaErrorMap: this._def.errorMap,
        path: input.path,
        parent: input.parent
      }
    };
  }
  _parseSync(input) {
    const result = this._parse(input);
    if (isAsync(result)) {
      throw new Error("Synchronous parse encountered promise.");
    }
    return result;
  }
  _parseAsync(input) {
    const result = this._parse(input);
    return Promise.resolve(result);
  }
  parse(data, params) {
    const result = this.safeParse(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  safeParse(data, params) {
    const ctx = {
      common: {
        issues: [],
        async: params?.async ?? false,
        contextualErrorMap: params?.errorMap
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const result = this._parseSync({ data, path: ctx.path, parent: ctx });
    return handleResult(ctx, result);
  }
  "~validate"(data) {
    const ctx = {
      common: {
        issues: [],
        async: !!this["~standard"].async
      },
      path: [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    if (!this["~standard"].async) {
      try {
        const result = this._parseSync({ data, path: [], parent: ctx });
        return isValid(result) ? {
          value: result.value
        } : {
          issues: ctx.common.issues
        };
      } catch (err) {
        if (err?.message?.toLowerCase()?.includes("encountered")) {
          this["~standard"].async = true;
        }
        ctx.common = {
          issues: [],
          async: true
        };
      }
    }
    return this._parseAsync({ data, path: [], parent: ctx }).then((result) => isValid(result) ? {
      value: result.value
    } : {
      issues: ctx.common.issues
    });
  }
  async parseAsync(data, params) {
    const result = await this.safeParseAsync(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  async safeParseAsync(data, params) {
    const ctx = {
      common: {
        issues: [],
        contextualErrorMap: params?.errorMap,
        async: true
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const maybeAsyncResult = this._parse({ data, path: ctx.path, parent: ctx });
    const result = await (isAsync(maybeAsyncResult) ? maybeAsyncResult : Promise.resolve(maybeAsyncResult));
    return handleResult(ctx, result);
  }
  refine(check, message) {
    const getIssueProperties = (val) => {
      if (typeof message === "string" || typeof message === "undefined") {
        return { message };
      } else if (typeof message === "function") {
        return message(val);
      } else {
        return message;
      }
    };
    return this._refinement((val, ctx) => {
      const result = check(val);
      const setError = () => ctx.addIssue({
        code: ZodIssueCode.custom,
        ...getIssueProperties(val)
      });
      if (typeof Promise !== "undefined" && result instanceof Promise) {
        return result.then((data) => {
          if (!data) {
            setError();
            return false;
          } else {
            return true;
          }
        });
      }
      if (!result) {
        setError();
        return false;
      } else {
        return true;
      }
    });
  }
  refinement(check, refinementData) {
    return this._refinement((val, ctx) => {
      if (!check(val)) {
        ctx.addIssue(typeof refinementData === "function" ? refinementData(val, ctx) : refinementData);
        return false;
      } else {
        return true;
      }
    });
  }
  _refinement(refinement) {
    return new ZodEffects({
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "refinement", refinement }
    });
  }
  superRefine(refinement) {
    return this._refinement(refinement);
  }
  constructor(def) {
    this.spa = this.safeParseAsync;
    this._def = def;
    this.parse = this.parse.bind(this);
    this.safeParse = this.safeParse.bind(this);
    this.parseAsync = this.parseAsync.bind(this);
    this.safeParseAsync = this.safeParseAsync.bind(this);
    this.spa = this.spa.bind(this);
    this.refine = this.refine.bind(this);
    this.refinement = this.refinement.bind(this);
    this.superRefine = this.superRefine.bind(this);
    this.optional = this.optional.bind(this);
    this.nullable = this.nullable.bind(this);
    this.nullish = this.nullish.bind(this);
    this.array = this.array.bind(this);
    this.promise = this.promise.bind(this);
    this.or = this.or.bind(this);
    this.and = this.and.bind(this);
    this.transform = this.transform.bind(this);
    this.brand = this.brand.bind(this);
    this.default = this.default.bind(this);
    this.catch = this.catch.bind(this);
    this.describe = this.describe.bind(this);
    this.pipe = this.pipe.bind(this);
    this.readonly = this.readonly.bind(this);
    this.isNullable = this.isNullable.bind(this);
    this.isOptional = this.isOptional.bind(this);
    this["~standard"] = {
      version: 1,
      vendor: "zod",
      validate: (data) => this["~validate"](data)
    };
  }
  optional() {
    return ZodOptional.create(this, this._def);
  }
  nullable() {
    return ZodNullable.create(this, this._def);
  }
  nullish() {
    return this.nullable().optional();
  }
  array() {
    return ZodArray.create(this);
  }
  promise() {
    return ZodPromise.create(this, this._def);
  }
  or(option) {
    return ZodUnion.create([this, option], this._def);
  }
  and(incoming) {
    return ZodIntersection.create(this, incoming, this._def);
  }
  transform(transform) {
    return new ZodEffects({
      ...processCreateParams(this._def),
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "transform", transform }
    });
  }
  default(def) {
    const defaultValueFunc = typeof def === "function" ? def : () => def;
    return new ZodDefault({
      ...processCreateParams(this._def),
      innerType: this,
      defaultValue: defaultValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodDefault
    });
  }
  brand() {
    return new ZodBranded({
      typeName: ZodFirstPartyTypeKind.ZodBranded,
      type: this,
      ...processCreateParams(this._def)
    });
  }
  catch(def) {
    const catchValueFunc = typeof def === "function" ? def : () => def;
    return new ZodCatch({
      ...processCreateParams(this._def),
      innerType: this,
      catchValue: catchValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodCatch
    });
  }
  describe(description) {
    const This = this.constructor;
    return new This({
      ...this._def,
      description
    });
  }
  pipe(target) {
    return ZodPipeline.create(this, target);
  }
  readonly() {
    return ZodReadonly.create(this);
  }
  isOptional() {
    return this.safeParse(void 0).success;
  }
  isNullable() {
    return this.safeParse(null).success;
  }
};
var cuidRegex = /^c[^\s-]{8,}$/i;
var cuid2Regex = /^[0-9a-z]+$/;
var ulidRegex = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
var uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i;
var nanoidRegex = /^[a-z0-9_-]{21}$/i;
var jwtRegex = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/;
var durationRegex = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/;
var emailRegex = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i;
var _emojiRegex = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
var emojiRegex;
var ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv4CidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/;
var ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/;
var ipv6CidrRegex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64Regex = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;
var base64urlRegex = /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/;
var dateRegexSource = `((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))`;
var dateRegex = new RegExp(`^${dateRegexSource}$`);
function timeRegexSource(args) {
  let secondsRegexSource = `[0-5]\\d`;
  if (args.precision) {
    secondsRegexSource = `${secondsRegexSource}\\.\\d{${args.precision}}`;
  } else if (args.precision == null) {
    secondsRegexSource = `${secondsRegexSource}(\\.\\d+)?`;
  }
  const secondsQuantifier = args.precision ? "+" : "?";
  return `([01]\\d|2[0-3]):[0-5]\\d(:${secondsRegexSource})${secondsQuantifier}`;
}
function timeRegex(args) {
  return new RegExp(`^${timeRegexSource(args)}$`);
}
function datetimeRegex(args) {
  let regex = `${dateRegexSource}T${timeRegexSource(args)}`;
  const opts = [];
  opts.push(args.local ? `Z?` : `Z`);
  if (args.offset)
    opts.push(`([+-]\\d{2}:?\\d{2})`);
  regex = `${regex}(${opts.join("|")})`;
  return new RegExp(`^${regex}$`);
}
function isValidIP(ip, version) {
  if ((version === "v4" || !version) && ipv4Regex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6Regex.test(ip)) {
    return true;
  }
  return false;
}
function isValidJWT(jwt, alg) {
  if (!jwtRegex.test(jwt))
    return false;
  try {
    const [header] = jwt.split(".");
    if (!header)
      return false;
    const base64 = header.replace(/-/g, "+").replace(/_/g, "/").padEnd(header.length + (4 - header.length % 4) % 4, "=");
    const decoded = JSON.parse(atob(base64));
    if (typeof decoded !== "object" || decoded === null)
      return false;
    if ("typ" in decoded && decoded?.typ !== "JWT")
      return false;
    if (!decoded.alg)
      return false;
    if (alg && decoded.alg !== alg)
      return false;
    return true;
  } catch {
    return false;
  }
}
function isValidCidr(ip, version) {
  if ((version === "v4" || !version) && ipv4CidrRegex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6CidrRegex.test(ip)) {
    return true;
  }
  return false;
}
var ZodString = class _ZodString extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = String(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.string) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.string,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.length < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.length > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "length") {
        const tooBig = input.data.length > check.value;
        const tooSmall = input.data.length < check.value;
        if (tooBig || tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          if (tooBig) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_big,
              maximum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          } else if (tooSmall) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_small,
              minimum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          }
          status.dirty();
        }
      } else if (check.kind === "email") {
        if (!emailRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "email",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "emoji") {
        if (!emojiRegex) {
          emojiRegex = new RegExp(_emojiRegex, "u");
        }
        if (!emojiRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "emoji",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "uuid") {
        if (!uuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "uuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "nanoid") {
        if (!nanoidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "nanoid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid") {
        if (!cuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid2") {
        if (!cuid2Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid2",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ulid") {
        if (!ulidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ulid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "url") {
        try {
          new URL(input.data);
        } catch {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "regex") {
        check.regex.lastIndex = 0;
        const testResult = check.regex.test(input.data);
        if (!testResult) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "regex",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "trim") {
        input.data = input.data.trim();
      } else if (check.kind === "includes") {
        if (!input.data.includes(check.value, check.position)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { includes: check.value, position: check.position },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "toLowerCase") {
        input.data = input.data.toLowerCase();
      } else if (check.kind === "toUpperCase") {
        input.data = input.data.toUpperCase();
      } else if (check.kind === "startsWith") {
        if (!input.data.startsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { startsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "endsWith") {
        if (!input.data.endsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { endsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "datetime") {
        const regex = datetimeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "datetime",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "date") {
        const regex = dateRegex;
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "date",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "time") {
        const regex = timeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "time",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "duration") {
        if (!durationRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "duration",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ip") {
        if (!isValidIP(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ip",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "jwt") {
        if (!isValidJWT(input.data, check.alg)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "jwt",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cidr") {
        if (!isValidCidr(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cidr",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64") {
        if (!base64Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64url") {
        if (!base64urlRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _regex(regex, validation, message) {
    return this.refinement((data) => regex.test(data), {
      validation,
      code: ZodIssueCode.invalid_string,
      ...errorUtil.errToObj(message)
    });
  }
  _addCheck(check) {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  email(message) {
    return this._addCheck({ kind: "email", ...errorUtil.errToObj(message) });
  }
  url(message) {
    return this._addCheck({ kind: "url", ...errorUtil.errToObj(message) });
  }
  emoji(message) {
    return this._addCheck({ kind: "emoji", ...errorUtil.errToObj(message) });
  }
  uuid(message) {
    return this._addCheck({ kind: "uuid", ...errorUtil.errToObj(message) });
  }
  nanoid(message) {
    return this._addCheck({ kind: "nanoid", ...errorUtil.errToObj(message) });
  }
  cuid(message) {
    return this._addCheck({ kind: "cuid", ...errorUtil.errToObj(message) });
  }
  cuid2(message) {
    return this._addCheck({ kind: "cuid2", ...errorUtil.errToObj(message) });
  }
  ulid(message) {
    return this._addCheck({ kind: "ulid", ...errorUtil.errToObj(message) });
  }
  base64(message) {
    return this._addCheck({ kind: "base64", ...errorUtil.errToObj(message) });
  }
  base64url(message) {
    return this._addCheck({
      kind: "base64url",
      ...errorUtil.errToObj(message)
    });
  }
  jwt(options) {
    return this._addCheck({ kind: "jwt", ...errorUtil.errToObj(options) });
  }
  ip(options) {
    return this._addCheck({ kind: "ip", ...errorUtil.errToObj(options) });
  }
  cidr(options) {
    return this._addCheck({ kind: "cidr", ...errorUtil.errToObj(options) });
  }
  datetime(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "datetime",
        precision: null,
        offset: false,
        local: false,
        message: options
      });
    }
    return this._addCheck({
      kind: "datetime",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      offset: options?.offset ?? false,
      local: options?.local ?? false,
      ...errorUtil.errToObj(options?.message)
    });
  }
  date(message) {
    return this._addCheck({ kind: "date", message });
  }
  time(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "time",
        precision: null,
        message: options
      });
    }
    return this._addCheck({
      kind: "time",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      ...errorUtil.errToObj(options?.message)
    });
  }
  duration(message) {
    return this._addCheck({ kind: "duration", ...errorUtil.errToObj(message) });
  }
  regex(regex, message) {
    return this._addCheck({
      kind: "regex",
      regex,
      ...errorUtil.errToObj(message)
    });
  }
  includes(value, options) {
    return this._addCheck({
      kind: "includes",
      value,
      position: options?.position,
      ...errorUtil.errToObj(options?.message)
    });
  }
  startsWith(value, message) {
    return this._addCheck({
      kind: "startsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  endsWith(value, message) {
    return this._addCheck({
      kind: "endsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  min(minLength, message) {
    return this._addCheck({
      kind: "min",
      value: minLength,
      ...errorUtil.errToObj(message)
    });
  }
  max(maxLength, message) {
    return this._addCheck({
      kind: "max",
      value: maxLength,
      ...errorUtil.errToObj(message)
    });
  }
  length(len, message) {
    return this._addCheck({
      kind: "length",
      value: len,
      ...errorUtil.errToObj(message)
    });
  }
  /**
   * Equivalent to `.min(1)`
   */
  nonempty(message) {
    return this.min(1, errorUtil.errToObj(message));
  }
  trim() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "trim" }]
    });
  }
  toLowerCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toLowerCase" }]
    });
  }
  toUpperCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toUpperCase" }]
    });
  }
  get isDatetime() {
    return !!this._def.checks.find((ch) => ch.kind === "datetime");
  }
  get isDate() {
    return !!this._def.checks.find((ch) => ch.kind === "date");
  }
  get isTime() {
    return !!this._def.checks.find((ch) => ch.kind === "time");
  }
  get isDuration() {
    return !!this._def.checks.find((ch) => ch.kind === "duration");
  }
  get isEmail() {
    return !!this._def.checks.find((ch) => ch.kind === "email");
  }
  get isURL() {
    return !!this._def.checks.find((ch) => ch.kind === "url");
  }
  get isEmoji() {
    return !!this._def.checks.find((ch) => ch.kind === "emoji");
  }
  get isUUID() {
    return !!this._def.checks.find((ch) => ch.kind === "uuid");
  }
  get isNANOID() {
    return !!this._def.checks.find((ch) => ch.kind === "nanoid");
  }
  get isCUID() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid");
  }
  get isCUID2() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid2");
  }
  get isULID() {
    return !!this._def.checks.find((ch) => ch.kind === "ulid");
  }
  get isIP() {
    return !!this._def.checks.find((ch) => ch.kind === "ip");
  }
  get isCIDR() {
    return !!this._def.checks.find((ch) => ch.kind === "cidr");
  }
  get isBase64() {
    return !!this._def.checks.find((ch) => ch.kind === "base64");
  }
  get isBase64url() {
    return !!this._def.checks.find((ch) => ch.kind === "base64url");
  }
  get minLength() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxLength() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodString.create = (params) => {
  return new ZodString({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodString,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
function floatSafeRemainder(val, step) {
  const valDecCount = (val.toString().split(".")[1] || "").length;
  const stepDecCount = (step.toString().split(".")[1] || "").length;
  const decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount;
  const valInt = Number.parseInt(val.toFixed(decCount).replace(".", ""));
  const stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
  return valInt % stepInt / 10 ** decCount;
}
var ZodNumber = class _ZodNumber extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
    this.step = this.multipleOf;
  }
  _parse(input) {
    if (this._def.coerce) {
      input.data = Number(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.number) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.number,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "int") {
        if (!util.isInteger(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_type,
            expected: "integer",
            received: "float",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (floatSafeRemainder(input.data, check.value) !== 0) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "finite") {
        if (!Number.isFinite(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_finite,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodNumber({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodNumber({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  int(message) {
    return this._addCheck({
      kind: "int",
      message: errorUtil.toString(message)
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  finite(message) {
    return this._addCheck({
      kind: "finite",
      message: errorUtil.toString(message)
    });
  }
  safe(message) {
    return this._addCheck({
      kind: "min",
      inclusive: true,
      value: Number.MIN_SAFE_INTEGER,
      message: errorUtil.toString(message)
    })._addCheck({
      kind: "max",
      inclusive: true,
      value: Number.MAX_SAFE_INTEGER,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
  get isInt() {
    return !!this._def.checks.find((ch) => ch.kind === "int" || ch.kind === "multipleOf" && util.isInteger(ch.value));
  }
  get isFinite() {
    let max = null;
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "finite" || ch.kind === "int" || ch.kind === "multipleOf") {
        return true;
      } else if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      } else if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return Number.isFinite(min) && Number.isFinite(max);
  }
};
ZodNumber.create = (params) => {
  return new ZodNumber({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodNumber,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodBigInt = class _ZodBigInt extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
  }
  _parse(input) {
    if (this._def.coerce) {
      try {
        input.data = BigInt(input.data);
      } catch {
        return this._getInvalidInput(input);
      }
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.bigint) {
      return this._getInvalidInput(input);
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            type: "bigint",
            minimum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            type: "bigint",
            maximum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (input.data % check.value !== BigInt(0)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _getInvalidInput(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.bigint,
      received: ctx.parsedType
    });
    return INVALID;
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodBigInt({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodBigInt({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodBigInt.create = (params) => {
  return new ZodBigInt({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodBigInt,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
var ZodBoolean = class extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = Boolean(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.boolean) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.boolean,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodBoolean.create = (params) => {
  return new ZodBoolean({
    typeName: ZodFirstPartyTypeKind.ZodBoolean,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodDate = class _ZodDate extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = new Date(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.date) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.date,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    if (Number.isNaN(input.data.getTime())) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_date
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.getTime() < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            message: check.message,
            inclusive: true,
            exact: false,
            minimum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.getTime() > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            message: check.message,
            inclusive: true,
            exact: false,
            maximum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return {
      status: status.value,
      value: new Date(input.data.getTime())
    };
  }
  _addCheck(check) {
    return new _ZodDate({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  min(minDate, message) {
    return this._addCheck({
      kind: "min",
      value: minDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  max(maxDate, message) {
    return this._addCheck({
      kind: "max",
      value: maxDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  get minDate() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min != null ? new Date(min) : null;
  }
  get maxDate() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max != null ? new Date(max) : null;
  }
};
ZodDate.create = (params) => {
  return new ZodDate({
    checks: [],
    coerce: params?.coerce || false,
    typeName: ZodFirstPartyTypeKind.ZodDate,
    ...processCreateParams(params)
  });
};
var ZodSymbol = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.symbol) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.symbol,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodSymbol.create = (params) => {
  return new ZodSymbol({
    typeName: ZodFirstPartyTypeKind.ZodSymbol,
    ...processCreateParams(params)
  });
};
var ZodUndefined = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.undefined,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodUndefined.create = (params) => {
  return new ZodUndefined({
    typeName: ZodFirstPartyTypeKind.ZodUndefined,
    ...processCreateParams(params)
  });
};
var ZodNull = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.null) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.null,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodNull.create = (params) => {
  return new ZodNull({
    typeName: ZodFirstPartyTypeKind.ZodNull,
    ...processCreateParams(params)
  });
};
var ZodAny = class extends ZodType {
  constructor() {
    super(...arguments);
    this._any = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodAny.create = (params) => {
  return new ZodAny({
    typeName: ZodFirstPartyTypeKind.ZodAny,
    ...processCreateParams(params)
  });
};
var ZodUnknown = class extends ZodType {
  constructor() {
    super(...arguments);
    this._unknown = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodUnknown.create = (params) => {
  return new ZodUnknown({
    typeName: ZodFirstPartyTypeKind.ZodUnknown,
    ...processCreateParams(params)
  });
};
var ZodNever = class extends ZodType {
  _parse(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.never,
      received: ctx.parsedType
    });
    return INVALID;
  }
};
ZodNever.create = (params) => {
  return new ZodNever({
    typeName: ZodFirstPartyTypeKind.ZodNever,
    ...processCreateParams(params)
  });
};
var ZodVoid = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.void,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodVoid.create = (params) => {
  return new ZodVoid({
    typeName: ZodFirstPartyTypeKind.ZodVoid,
    ...processCreateParams(params)
  });
};
var ZodArray = class _ZodArray extends ZodType {
  _parse(input) {
    const { ctx, status } = this._processInputParams(input);
    const def = this._def;
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (def.exactLength !== null) {
      const tooBig = ctx.data.length > def.exactLength.value;
      const tooSmall = ctx.data.length < def.exactLength.value;
      if (tooBig || tooSmall) {
        addIssueToContext(ctx, {
          code: tooBig ? ZodIssueCode.too_big : ZodIssueCode.too_small,
          minimum: tooSmall ? def.exactLength.value : void 0,
          maximum: tooBig ? def.exactLength.value : void 0,
          type: "array",
          inclusive: true,
          exact: true,
          message: def.exactLength.message
        });
        status.dirty();
      }
    }
    if (def.minLength !== null) {
      if (ctx.data.length < def.minLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.minLength.message
        });
        status.dirty();
      }
    }
    if (def.maxLength !== null) {
      if (ctx.data.length > def.maxLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.maxLength.message
        });
        status.dirty();
      }
    }
    if (ctx.common.async) {
      return Promise.all([...ctx.data].map((item, i) => {
        return def.type._parseAsync(new ParseInputLazyPath(ctx, item, ctx.path, i));
      })).then((result2) => {
        return ParseStatus.mergeArray(status, result2);
      });
    }
    const result = [...ctx.data].map((item, i) => {
      return def.type._parseSync(new ParseInputLazyPath(ctx, item, ctx.path, i));
    });
    return ParseStatus.mergeArray(status, result);
  }
  get element() {
    return this._def.type;
  }
  min(minLength, message) {
    return new _ZodArray({
      ...this._def,
      minLength: { value: minLength, message: errorUtil.toString(message) }
    });
  }
  max(maxLength, message) {
    return new _ZodArray({
      ...this._def,
      maxLength: { value: maxLength, message: errorUtil.toString(message) }
    });
  }
  length(len, message) {
    return new _ZodArray({
      ...this._def,
      exactLength: { value: len, message: errorUtil.toString(message) }
    });
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodArray.create = (schema, params) => {
  return new ZodArray({
    type: schema,
    minLength: null,
    maxLength: null,
    exactLength: null,
    typeName: ZodFirstPartyTypeKind.ZodArray,
    ...processCreateParams(params)
  });
};
function deepPartialify(schema) {
  if (schema instanceof ZodObject) {
    const newShape = {};
    for (const key in schema.shape) {
      const fieldSchema = schema.shape[key];
      newShape[key] = ZodOptional.create(deepPartialify(fieldSchema));
    }
    return new ZodObject({
      ...schema._def,
      shape: () => newShape
    });
  } else if (schema instanceof ZodArray) {
    return new ZodArray({
      ...schema._def,
      type: deepPartialify(schema.element)
    });
  } else if (schema instanceof ZodOptional) {
    return ZodOptional.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodNullable) {
    return ZodNullable.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodTuple) {
    return ZodTuple.create(schema.items.map((item) => deepPartialify(item)));
  } else {
    return schema;
  }
}
var ZodObject = class _ZodObject extends ZodType {
  constructor() {
    super(...arguments);
    this._cached = null;
    this.nonstrict = this.passthrough;
    this.augment = this.extend;
  }
  _getCached() {
    if (this._cached !== null)
      return this._cached;
    const shape = this._def.shape();
    const keys = util.objectKeys(shape);
    this._cached = { shape, keys };
    return this._cached;
  }
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.object) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const { status, ctx } = this._processInputParams(input);
    const { shape, keys: shapeKeys } = this._getCached();
    const extraKeys = [];
    if (!(this._def.catchall instanceof ZodNever && this._def.unknownKeys === "strip")) {
      for (const key in ctx.data) {
        if (!shapeKeys.includes(key)) {
          extraKeys.push(key);
        }
      }
    }
    const pairs = [];
    for (const key of shapeKeys) {
      const keyValidator = shape[key];
      const value = ctx.data[key];
      pairs.push({
        key: { status: "valid", value: key },
        value: keyValidator._parse(new ParseInputLazyPath(ctx, value, ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (this._def.catchall instanceof ZodNever) {
      const unknownKeys = this._def.unknownKeys;
      if (unknownKeys === "passthrough") {
        for (const key of extraKeys) {
          pairs.push({
            key: { status: "valid", value: key },
            value: { status: "valid", value: ctx.data[key] }
          });
        }
      } else if (unknownKeys === "strict") {
        if (extraKeys.length > 0) {
          addIssueToContext(ctx, {
            code: ZodIssueCode.unrecognized_keys,
            keys: extraKeys
          });
          status.dirty();
        }
      } else if (unknownKeys === "strip") {
      } else {
        throw new Error(`Internal ZodObject error: invalid unknownKeys value.`);
      }
    } else {
      const catchall = this._def.catchall;
      for (const key of extraKeys) {
        const value = ctx.data[key];
        pairs.push({
          key: { status: "valid", value: key },
          value: catchall._parse(
            new ParseInputLazyPath(ctx, value, ctx.path, key)
            //, ctx.child(key), value, getParsedType(value)
          ),
          alwaysSet: key in ctx.data
        });
      }
    }
    if (ctx.common.async) {
      return Promise.resolve().then(async () => {
        const syncPairs = [];
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          syncPairs.push({
            key,
            value,
            alwaysSet: pair.alwaysSet
          });
        }
        return syncPairs;
      }).then((syncPairs) => {
        return ParseStatus.mergeObjectSync(status, syncPairs);
      });
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get shape() {
    return this._def.shape();
  }
  strict(message) {
    errorUtil.errToObj;
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strict",
      ...message !== void 0 ? {
        errorMap: (issue, ctx) => {
          const defaultError = this._def.errorMap?.(issue, ctx).message ?? ctx.defaultError;
          if (issue.code === "unrecognized_keys")
            return {
              message: errorUtil.errToObj(message).message ?? defaultError
            };
          return {
            message: defaultError
          };
        }
      } : {}
    });
  }
  strip() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strip"
    });
  }
  passthrough() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "passthrough"
    });
  }
  // const AugmentFactory =
  //   <Def extends ZodObjectDef>(def: Def) =>
  //   <Augmentation extends ZodRawShape>(
  //     augmentation: Augmentation
  //   ): ZodObject<
  //     extendShape<ReturnType<Def["shape"]>, Augmentation>,
  //     Def["unknownKeys"],
  //     Def["catchall"]
  //   > => {
  //     return new ZodObject({
  //       ...def,
  //       shape: () => ({
  //         ...def.shape(),
  //         ...augmentation,
  //       }),
  //     }) as any;
  //   };
  extend(augmentation) {
    return new _ZodObject({
      ...this._def,
      shape: () => ({
        ...this._def.shape(),
        ...augmentation
      })
    });
  }
  /**
   * Prior to zod@1.0.12 there was a bug in the
   * inferred type of merged objects. Please
   * upgrade if you are experiencing issues.
   */
  merge(merging) {
    const merged = new _ZodObject({
      unknownKeys: merging._def.unknownKeys,
      catchall: merging._def.catchall,
      shape: () => ({
        ...this._def.shape(),
        ...merging._def.shape()
      }),
      typeName: ZodFirstPartyTypeKind.ZodObject
    });
    return merged;
  }
  // merge<
  //   Incoming extends AnyZodObject,
  //   Augmentation extends Incoming["shape"],
  //   NewOutput extends {
  //     [k in keyof Augmentation | keyof Output]: k extends keyof Augmentation
  //       ? Augmentation[k]["_output"]
  //       : k extends keyof Output
  //       ? Output[k]
  //       : never;
  //   },
  //   NewInput extends {
  //     [k in keyof Augmentation | keyof Input]: k extends keyof Augmentation
  //       ? Augmentation[k]["_input"]
  //       : k extends keyof Input
  //       ? Input[k]
  //       : never;
  //   }
  // >(
  //   merging: Incoming
  // ): ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"],
  //   NewOutput,
  //   NewInput
  // > {
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  setKey(key, schema) {
    return this.augment({ [key]: schema });
  }
  // merge<Incoming extends AnyZodObject>(
  //   merging: Incoming
  // ): //ZodObject<T & Incoming["_shape"], UnknownKeys, Catchall> = (merging) => {
  // ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"]
  // > {
  //   // const mergedShape = objectUtil.mergeShapes(
  //   //   this._def.shape(),
  //   //   merging._def.shape()
  //   // );
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  catchall(index) {
    return new _ZodObject({
      ...this._def,
      catchall: index
    });
  }
  pick(mask) {
    const shape = {};
    for (const key of util.objectKeys(mask)) {
      if (mask[key] && this.shape[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  omit(mask) {
    const shape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (!mask[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  /**
   * @deprecated
   */
  deepPartial() {
    return deepPartialify(this);
  }
  partial(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      const fieldSchema = this.shape[key];
      if (mask && !mask[key]) {
        newShape[key] = fieldSchema;
      } else {
        newShape[key] = fieldSchema.optional();
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  required(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (mask && !mask[key]) {
        newShape[key] = this.shape[key];
      } else {
        const fieldSchema = this.shape[key];
        let newField = fieldSchema;
        while (newField instanceof ZodOptional) {
          newField = newField._def.innerType;
        }
        newShape[key] = newField;
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  keyof() {
    return createZodEnum(util.objectKeys(this.shape));
  }
};
ZodObject.create = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.strictCreate = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strict",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.lazycreate = (shape, params) => {
  return new ZodObject({
    shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
var ZodUnion = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const options = this._def.options;
    function handleResults(results) {
      for (const result of results) {
        if (result.result.status === "valid") {
          return result.result;
        }
      }
      for (const result of results) {
        if (result.result.status === "dirty") {
          ctx.common.issues.push(...result.ctx.common.issues);
          return result.result;
        }
      }
      const unionErrors = results.map((result) => new ZodError(result.ctx.common.issues));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return Promise.all(options.map(async (option) => {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        return {
          result: await option._parseAsync({
            data: ctx.data,
            path: ctx.path,
            parent: childCtx
          }),
          ctx: childCtx
        };
      })).then(handleResults);
    } else {
      let dirty = void 0;
      const issues = [];
      for (const option of options) {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        const result = option._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: childCtx
        });
        if (result.status === "valid") {
          return result;
        } else if (result.status === "dirty" && !dirty) {
          dirty = { result, ctx: childCtx };
        }
        if (childCtx.common.issues.length) {
          issues.push(childCtx.common.issues);
        }
      }
      if (dirty) {
        ctx.common.issues.push(...dirty.ctx.common.issues);
        return dirty.result;
      }
      const unionErrors = issues.map((issues2) => new ZodError(issues2));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
  }
  get options() {
    return this._def.options;
  }
};
ZodUnion.create = (types, params) => {
  return new ZodUnion({
    options: types,
    typeName: ZodFirstPartyTypeKind.ZodUnion,
    ...processCreateParams(params)
  });
};
var getDiscriminator = (type) => {
  if (type instanceof ZodLazy) {
    return getDiscriminator(type.schema);
  } else if (type instanceof ZodEffects) {
    return getDiscriminator(type.innerType());
  } else if (type instanceof ZodLiteral) {
    return [type.value];
  } else if (type instanceof ZodEnum) {
    return type.options;
  } else if (type instanceof ZodNativeEnum) {
    return util.objectValues(type.enum);
  } else if (type instanceof ZodDefault) {
    return getDiscriminator(type._def.innerType);
  } else if (type instanceof ZodUndefined) {
    return [void 0];
  } else if (type instanceof ZodNull) {
    return [null];
  } else if (type instanceof ZodOptional) {
    return [void 0, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodNullable) {
    return [null, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodBranded) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodReadonly) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodCatch) {
    return getDiscriminator(type._def.innerType);
  } else {
    return [];
  }
};
var ZodDiscriminatedUnion = class _ZodDiscriminatedUnion extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const discriminator = this.discriminator;
    const discriminatorValue = ctx.data[discriminator];
    const option = this.optionsMap.get(discriminatorValue);
    if (!option) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union_discriminator,
        options: Array.from(this.optionsMap.keys()),
        path: [discriminator]
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return option._parseAsync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    } else {
      return option._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    }
  }
  get discriminator() {
    return this._def.discriminator;
  }
  get options() {
    return this._def.options;
  }
  get optionsMap() {
    return this._def.optionsMap;
  }
  /**
   * The constructor of the discriminated union schema. Its behaviour is very similar to that of the normal z.union() constructor.
   * However, it only allows a union of objects, all of which need to share a discriminator property. This property must
   * have a different value for each object in the union.
   * @param discriminator the name of the discriminator property
   * @param types an array of object schemas
   * @param params
   */
  static create(discriminator, options, params) {
    const optionsMap = /* @__PURE__ */ new Map();
    for (const type of options) {
      const discriminatorValues = getDiscriminator(type.shape[discriminator]);
      if (!discriminatorValues.length) {
        throw new Error(`A discriminator value for key \`${discriminator}\` could not be extracted from all schema options`);
      }
      for (const value of discriminatorValues) {
        if (optionsMap.has(value)) {
          throw new Error(`Discriminator property ${String(discriminator)} has duplicate value ${String(value)}`);
        }
        optionsMap.set(value, type);
      }
    }
    return new _ZodDiscriminatedUnion({
      typeName: ZodFirstPartyTypeKind.ZodDiscriminatedUnion,
      discriminator,
      options,
      optionsMap,
      ...processCreateParams(params)
    });
  }
};
function mergeValues(a, b) {
  const aType = getParsedType(a);
  const bType = getParsedType(b);
  if (a === b) {
    return { valid: true, data: a };
  } else if (aType === ZodParsedType.object && bType === ZodParsedType.object) {
    const bKeys = util.objectKeys(b);
    const sharedKeys = util.objectKeys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  } else if (aType === ZodParsedType.array && bType === ZodParsedType.array) {
    if (a.length !== b.length) {
      return { valid: false };
    }
    const newArray = [];
    for (let index = 0; index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  } else if (aType === ZodParsedType.date && bType === ZodParsedType.date && +a === +b) {
    return { valid: true, data: a };
  } else {
    return { valid: false };
  }
}
var ZodIntersection = class extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const handleParsed = (parsedLeft, parsedRight) => {
      if (isAborted(parsedLeft) || isAborted(parsedRight)) {
        return INVALID;
      }
      const merged = mergeValues(parsedLeft.value, parsedRight.value);
      if (!merged.valid) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.invalid_intersection_types
        });
        return INVALID;
      }
      if (isDirty(parsedLeft) || isDirty(parsedRight)) {
        status.dirty();
      }
      return { status: status.value, value: merged.data };
    };
    if (ctx.common.async) {
      return Promise.all([
        this._def.left._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        }),
        this._def.right._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        })
      ]).then(([left, right]) => handleParsed(left, right));
    } else {
      return handleParsed(this._def.left._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }), this._def.right._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }));
    }
  }
};
ZodIntersection.create = (left, right, params) => {
  return new ZodIntersection({
    left,
    right,
    typeName: ZodFirstPartyTypeKind.ZodIntersection,
    ...processCreateParams(params)
  });
};
var ZodTuple = class _ZodTuple extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (ctx.data.length < this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        minimum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      return INVALID;
    }
    const rest = this._def.rest;
    if (!rest && ctx.data.length > this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_big,
        maximum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      status.dirty();
    }
    const items = [...ctx.data].map((item, itemIndex) => {
      const schema = this._def.items[itemIndex] || this._def.rest;
      if (!schema)
        return null;
      return schema._parse(new ParseInputLazyPath(ctx, item, ctx.path, itemIndex));
    }).filter((x) => !!x);
    if (ctx.common.async) {
      return Promise.all(items).then((results) => {
        return ParseStatus.mergeArray(status, results);
      });
    } else {
      return ParseStatus.mergeArray(status, items);
    }
  }
  get items() {
    return this._def.items;
  }
  rest(rest) {
    return new _ZodTuple({
      ...this._def,
      rest
    });
  }
};
ZodTuple.create = (schemas, params) => {
  if (!Array.isArray(schemas)) {
    throw new Error("You must pass an array of schemas to z.tuple([ ... ])");
  }
  return new ZodTuple({
    items: schemas,
    typeName: ZodFirstPartyTypeKind.ZodTuple,
    rest: null,
    ...processCreateParams(params)
  });
};
var ZodRecord = class _ZodRecord extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const pairs = [];
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    for (const key in ctx.data) {
      pairs.push({
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, key)),
        value: valueType._parse(new ParseInputLazyPath(ctx, ctx.data[key], ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (ctx.common.async) {
      return ParseStatus.mergeObjectAsync(status, pairs);
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get element() {
    return this._def.valueType;
  }
  static create(first, second, third) {
    if (second instanceof ZodType) {
      return new _ZodRecord({
        keyType: first,
        valueType: second,
        typeName: ZodFirstPartyTypeKind.ZodRecord,
        ...processCreateParams(third)
      });
    }
    return new _ZodRecord({
      keyType: ZodString.create(),
      valueType: first,
      typeName: ZodFirstPartyTypeKind.ZodRecord,
      ...processCreateParams(second)
    });
  }
};
var ZodMap = class extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.map) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.map,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    const pairs = [...ctx.data.entries()].map(([key, value], index) => {
      return {
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, [index, "key"])),
        value: valueType._parse(new ParseInputLazyPath(ctx, value, ctx.path, [index, "value"]))
      };
    });
    if (ctx.common.async) {
      const finalMap = /* @__PURE__ */ new Map();
      return Promise.resolve().then(async () => {
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          if (key.status === "aborted" || value.status === "aborted") {
            return INVALID;
          }
          if (key.status === "dirty" || value.status === "dirty") {
            status.dirty();
          }
          finalMap.set(key.value, value.value);
        }
        return { status: status.value, value: finalMap };
      });
    } else {
      const finalMap = /* @__PURE__ */ new Map();
      for (const pair of pairs) {
        const key = pair.key;
        const value = pair.value;
        if (key.status === "aborted" || value.status === "aborted") {
          return INVALID;
        }
        if (key.status === "dirty" || value.status === "dirty") {
          status.dirty();
        }
        finalMap.set(key.value, value.value);
      }
      return { status: status.value, value: finalMap };
    }
  }
};
ZodMap.create = (keyType, valueType, params) => {
  return new ZodMap({
    valueType,
    keyType,
    typeName: ZodFirstPartyTypeKind.ZodMap,
    ...processCreateParams(params)
  });
};
var ZodSet = class _ZodSet extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.set) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.set,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const def = this._def;
    if (def.minSize !== null) {
      if (ctx.data.size < def.minSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.minSize.message
        });
        status.dirty();
      }
    }
    if (def.maxSize !== null) {
      if (ctx.data.size > def.maxSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.maxSize.message
        });
        status.dirty();
      }
    }
    const valueType = this._def.valueType;
    function finalizeSet(elements2) {
      const parsedSet = /* @__PURE__ */ new Set();
      for (const element of elements2) {
        if (element.status === "aborted")
          return INVALID;
        if (element.status === "dirty")
          status.dirty();
        parsedSet.add(element.value);
      }
      return { status: status.value, value: parsedSet };
    }
    const elements = [...ctx.data.values()].map((item, i) => valueType._parse(new ParseInputLazyPath(ctx, item, ctx.path, i)));
    if (ctx.common.async) {
      return Promise.all(elements).then((elements2) => finalizeSet(elements2));
    } else {
      return finalizeSet(elements);
    }
  }
  min(minSize, message) {
    return new _ZodSet({
      ...this._def,
      minSize: { value: minSize, message: errorUtil.toString(message) }
    });
  }
  max(maxSize, message) {
    return new _ZodSet({
      ...this._def,
      maxSize: { value: maxSize, message: errorUtil.toString(message) }
    });
  }
  size(size, message) {
    return this.min(size, message).max(size, message);
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodSet.create = (valueType, params) => {
  return new ZodSet({
    valueType,
    minSize: null,
    maxSize: null,
    typeName: ZodFirstPartyTypeKind.ZodSet,
    ...processCreateParams(params)
  });
};
var ZodFunction = class _ZodFunction extends ZodType {
  constructor() {
    super(...arguments);
    this.validate = this.implement;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.function) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.function,
        received: ctx.parsedType
      });
      return INVALID;
    }
    function makeArgsIssue(args, error) {
      return makeIssue({
        data: args,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_arguments,
          argumentsError: error
        }
      });
    }
    function makeReturnsIssue(returns, error) {
      return makeIssue({
        data: returns,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_return_type,
          returnTypeError: error
        }
      });
    }
    const params = { errorMap: ctx.common.contextualErrorMap };
    const fn = ctx.data;
    if (this._def.returns instanceof ZodPromise) {
      const me = this;
      return OK(async function(...args) {
        const error = new ZodError([]);
        const parsedArgs = await me._def.args.parseAsync(args, params).catch((e) => {
          error.addIssue(makeArgsIssue(args, e));
          throw error;
        });
        const result = await Reflect.apply(fn, this, parsedArgs);
        const parsedReturns = await me._def.returns._def.type.parseAsync(result, params).catch((e) => {
          error.addIssue(makeReturnsIssue(result, e));
          throw error;
        });
        return parsedReturns;
      });
    } else {
      const me = this;
      return OK(function(...args) {
        const parsedArgs = me._def.args.safeParse(args, params);
        if (!parsedArgs.success) {
          throw new ZodError([makeArgsIssue(args, parsedArgs.error)]);
        }
        const result = Reflect.apply(fn, this, parsedArgs.data);
        const parsedReturns = me._def.returns.safeParse(result, params);
        if (!parsedReturns.success) {
          throw new ZodError([makeReturnsIssue(result, parsedReturns.error)]);
        }
        return parsedReturns.data;
      });
    }
  }
  parameters() {
    return this._def.args;
  }
  returnType() {
    return this._def.returns;
  }
  args(...items) {
    return new _ZodFunction({
      ...this._def,
      args: ZodTuple.create(items).rest(ZodUnknown.create())
    });
  }
  returns(returnType) {
    return new _ZodFunction({
      ...this._def,
      returns: returnType
    });
  }
  implement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  strictImplement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  static create(args, returns, params) {
    return new _ZodFunction({
      args: args ? args : ZodTuple.create([]).rest(ZodUnknown.create()),
      returns: returns || ZodUnknown.create(),
      typeName: ZodFirstPartyTypeKind.ZodFunction,
      ...processCreateParams(params)
    });
  }
};
var ZodLazy = class extends ZodType {
  get schema() {
    return this._def.getter();
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const lazySchema = this._def.getter();
    return lazySchema._parse({ data: ctx.data, path: ctx.path, parent: ctx });
  }
};
ZodLazy.create = (getter, params) => {
  return new ZodLazy({
    getter,
    typeName: ZodFirstPartyTypeKind.ZodLazy,
    ...processCreateParams(params)
  });
};
var ZodLiteral = class extends ZodType {
  _parse(input) {
    if (input.data !== this._def.value) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_literal,
        expected: this._def.value
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
  get value() {
    return this._def.value;
  }
};
ZodLiteral.create = (value, params) => {
  return new ZodLiteral({
    value,
    typeName: ZodFirstPartyTypeKind.ZodLiteral,
    ...processCreateParams(params)
  });
};
function createZodEnum(values, params) {
  return new ZodEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodEnum,
    ...processCreateParams(params)
  });
}
var ZodEnum = class _ZodEnum extends ZodType {
  _parse(input) {
    if (typeof input.data !== "string") {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(this._def.values);
    }
    if (!this._cache.has(input.data)) {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get options() {
    return this._def.values;
  }
  get enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Values() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  extract(values, newDef = this._def) {
    return _ZodEnum.create(values, {
      ...this._def,
      ...newDef
    });
  }
  exclude(values, newDef = this._def) {
    return _ZodEnum.create(this.options.filter((opt) => !values.includes(opt)), {
      ...this._def,
      ...newDef
    });
  }
};
ZodEnum.create = createZodEnum;
var ZodNativeEnum = class extends ZodType {
  _parse(input) {
    const nativeEnumValues = util.getValidEnumValues(this._def.values);
    const ctx = this._getOrReturnCtx(input);
    if (ctx.parsedType !== ZodParsedType.string && ctx.parsedType !== ZodParsedType.number) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(util.getValidEnumValues(this._def.values));
    }
    if (!this._cache.has(input.data)) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get enum() {
    return this._def.values;
  }
};
ZodNativeEnum.create = (values, params) => {
  return new ZodNativeEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodNativeEnum,
    ...processCreateParams(params)
  });
};
var ZodPromise = class extends ZodType {
  unwrap() {
    return this._def.type;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.promise && ctx.common.async === false) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.promise,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const promisified = ctx.parsedType === ZodParsedType.promise ? ctx.data : Promise.resolve(ctx.data);
    return OK(promisified.then((data) => {
      return this._def.type.parseAsync(data, {
        path: ctx.path,
        errorMap: ctx.common.contextualErrorMap
      });
    }));
  }
};
ZodPromise.create = (schema, params) => {
  return new ZodPromise({
    type: schema,
    typeName: ZodFirstPartyTypeKind.ZodPromise,
    ...processCreateParams(params)
  });
};
var ZodEffects = class extends ZodType {
  innerType() {
    return this._def.schema;
  }
  sourceType() {
    return this._def.schema._def.typeName === ZodFirstPartyTypeKind.ZodEffects ? this._def.schema.sourceType() : this._def.schema;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const effect = this._def.effect || null;
    const checkCtx = {
      addIssue: (arg) => {
        addIssueToContext(ctx, arg);
        if (arg.fatal) {
          status.abort();
        } else {
          status.dirty();
        }
      },
      get path() {
        return ctx.path;
      }
    };
    checkCtx.addIssue = checkCtx.addIssue.bind(checkCtx);
    if (effect.type === "preprocess") {
      const processed = effect.transform(ctx.data, checkCtx);
      if (ctx.common.async) {
        return Promise.resolve(processed).then(async (processed2) => {
          if (status.value === "aborted")
            return INVALID;
          const result = await this._def.schema._parseAsync({
            data: processed2,
            path: ctx.path,
            parent: ctx
          });
          if (result.status === "aborted")
            return INVALID;
          if (result.status === "dirty")
            return DIRTY(result.value);
          if (status.value === "dirty")
            return DIRTY(result.value);
          return result;
        });
      } else {
        if (status.value === "aborted")
          return INVALID;
        const result = this._def.schema._parseSync({
          data: processed,
          path: ctx.path,
          parent: ctx
        });
        if (result.status === "aborted")
          return INVALID;
        if (result.status === "dirty")
          return DIRTY(result.value);
        if (status.value === "dirty")
          return DIRTY(result.value);
        return result;
      }
    }
    if (effect.type === "refinement") {
      const executeRefinement = (acc) => {
        const result = effect.refinement(acc, checkCtx);
        if (ctx.common.async) {
          return Promise.resolve(result);
        }
        if (result instanceof Promise) {
          throw new Error("Async refinement encountered during synchronous parse operation. Use .parseAsync instead.");
        }
        return acc;
      };
      if (ctx.common.async === false) {
        const inner = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inner.status === "aborted")
          return INVALID;
        if (inner.status === "dirty")
          status.dirty();
        executeRefinement(inner.value);
        return { status: status.value, value: inner.value };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((inner) => {
          if (inner.status === "aborted")
            return INVALID;
          if (inner.status === "dirty")
            status.dirty();
          return executeRefinement(inner.value).then(() => {
            return { status: status.value, value: inner.value };
          });
        });
      }
    }
    if (effect.type === "transform") {
      if (ctx.common.async === false) {
        const base = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (!isValid(base))
          return INVALID;
        const result = effect.transform(base.value, checkCtx);
        if (result instanceof Promise) {
          throw new Error(`Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.`);
        }
        return { status: status.value, value: result };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((base) => {
          if (!isValid(base))
            return INVALID;
          return Promise.resolve(effect.transform(base.value, checkCtx)).then((result) => ({
            status: status.value,
            value: result
          }));
        });
      }
    }
    util.assertNever(effect);
  }
};
ZodEffects.create = (schema, effect, params) => {
  return new ZodEffects({
    schema,
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    effect,
    ...processCreateParams(params)
  });
};
ZodEffects.createWithPreprocess = (preprocess, schema, params) => {
  return new ZodEffects({
    schema,
    effect: { type: "preprocess", transform: preprocess },
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    ...processCreateParams(params)
  });
};
var ZodOptional = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.undefined) {
      return OK(void 0);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodOptional.create = (type, params) => {
  return new ZodOptional({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodOptional,
    ...processCreateParams(params)
  });
};
var ZodNullable = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.null) {
      return OK(null);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodNullable.create = (type, params) => {
  return new ZodNullable({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodNullable,
    ...processCreateParams(params)
  });
};
var ZodDefault = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    let data = ctx.data;
    if (ctx.parsedType === ZodParsedType.undefined) {
      data = this._def.defaultValue();
    }
    return this._def.innerType._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  removeDefault() {
    return this._def.innerType;
  }
};
ZodDefault.create = (type, params) => {
  return new ZodDefault({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodDefault,
    defaultValue: typeof params.default === "function" ? params.default : () => params.default,
    ...processCreateParams(params)
  });
};
var ZodCatch = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const newCtx = {
      ...ctx,
      common: {
        ...ctx.common,
        issues: []
      }
    };
    const result = this._def.innerType._parse({
      data: newCtx.data,
      path: newCtx.path,
      parent: {
        ...newCtx
      }
    });
    if (isAsync(result)) {
      return result.then((result2) => {
        return {
          status: "valid",
          value: result2.status === "valid" ? result2.value : this._def.catchValue({
            get error() {
              return new ZodError(newCtx.common.issues);
            },
            input: newCtx.data
          })
        };
      });
    } else {
      return {
        status: "valid",
        value: result.status === "valid" ? result.value : this._def.catchValue({
          get error() {
            return new ZodError(newCtx.common.issues);
          },
          input: newCtx.data
        })
      };
    }
  }
  removeCatch() {
    return this._def.innerType;
  }
};
ZodCatch.create = (type, params) => {
  return new ZodCatch({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodCatch,
    catchValue: typeof params.catch === "function" ? params.catch : () => params.catch,
    ...processCreateParams(params)
  });
};
var ZodNaN = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.nan) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.nan,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
};
ZodNaN.create = (params) => {
  return new ZodNaN({
    typeName: ZodFirstPartyTypeKind.ZodNaN,
    ...processCreateParams(params)
  });
};
var BRAND = Symbol("zod_brand");
var ZodBranded = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const data = ctx.data;
    return this._def.type._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  unwrap() {
    return this._def.type;
  }
};
var ZodPipeline = class _ZodPipeline extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.common.async) {
      const handleAsync = async () => {
        const inResult = await this._def.in._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inResult.status === "aborted")
          return INVALID;
        if (inResult.status === "dirty") {
          status.dirty();
          return DIRTY(inResult.value);
        } else {
          return this._def.out._parseAsync({
            data: inResult.value,
            path: ctx.path,
            parent: ctx
          });
        }
      };
      return handleAsync();
    } else {
      const inResult = this._def.in._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
      if (inResult.status === "aborted")
        return INVALID;
      if (inResult.status === "dirty") {
        status.dirty();
        return {
          status: "dirty",
          value: inResult.value
        };
      } else {
        return this._def.out._parseSync({
          data: inResult.value,
          path: ctx.path,
          parent: ctx
        });
      }
    }
  }
  static create(a, b) {
    return new _ZodPipeline({
      in: a,
      out: b,
      typeName: ZodFirstPartyTypeKind.ZodPipeline
    });
  }
};
var ZodReadonly = class extends ZodType {
  _parse(input) {
    const result = this._def.innerType._parse(input);
    const freeze = (data) => {
      if (isValid(data)) {
        data.value = Object.freeze(data.value);
      }
      return data;
    };
    return isAsync(result) ? result.then((data) => freeze(data)) : freeze(result);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodReadonly.create = (type, params) => {
  return new ZodReadonly({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodReadonly,
    ...processCreateParams(params)
  });
};
function cleanParams(params, data) {
  const p = typeof params === "function" ? params(data) : typeof params === "string" ? { message: params } : params;
  const p2 = typeof p === "string" ? { message: p } : p;
  return p2;
}
function custom(check, _params = {}, fatal) {
  if (check)
    return ZodAny.create().superRefine((data, ctx) => {
      const r = check(data);
      if (r instanceof Promise) {
        return r.then((r2) => {
          if (!r2) {
            const params = cleanParams(_params, data);
            const _fatal = params.fatal ?? fatal ?? true;
            ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
          }
        });
      }
      if (!r) {
        const params = cleanParams(_params, data);
        const _fatal = params.fatal ?? fatal ?? true;
        ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
      }
      return;
    });
  return ZodAny.create();
}
var late = {
  object: ZodObject.lazycreate
};
var ZodFirstPartyTypeKind;
(function(ZodFirstPartyTypeKind2) {
  ZodFirstPartyTypeKind2["ZodString"] = "ZodString";
  ZodFirstPartyTypeKind2["ZodNumber"] = "ZodNumber";
  ZodFirstPartyTypeKind2["ZodNaN"] = "ZodNaN";
  ZodFirstPartyTypeKind2["ZodBigInt"] = "ZodBigInt";
  ZodFirstPartyTypeKind2["ZodBoolean"] = "ZodBoolean";
  ZodFirstPartyTypeKind2["ZodDate"] = "ZodDate";
  ZodFirstPartyTypeKind2["ZodSymbol"] = "ZodSymbol";
  ZodFirstPartyTypeKind2["ZodUndefined"] = "ZodUndefined";
  ZodFirstPartyTypeKind2["ZodNull"] = "ZodNull";
  ZodFirstPartyTypeKind2["ZodAny"] = "ZodAny";
  ZodFirstPartyTypeKind2["ZodUnknown"] = "ZodUnknown";
  ZodFirstPartyTypeKind2["ZodNever"] = "ZodNever";
  ZodFirstPartyTypeKind2["ZodVoid"] = "ZodVoid";
  ZodFirstPartyTypeKind2["ZodArray"] = "ZodArray";
  ZodFirstPartyTypeKind2["ZodObject"] = "ZodObject";
  ZodFirstPartyTypeKind2["ZodUnion"] = "ZodUnion";
  ZodFirstPartyTypeKind2["ZodDiscriminatedUnion"] = "ZodDiscriminatedUnion";
  ZodFirstPartyTypeKind2["ZodIntersection"] = "ZodIntersection";
  ZodFirstPartyTypeKind2["ZodTuple"] = "ZodTuple";
  ZodFirstPartyTypeKind2["ZodRecord"] = "ZodRecord";
  ZodFirstPartyTypeKind2["ZodMap"] = "ZodMap";
  ZodFirstPartyTypeKind2["ZodSet"] = "ZodSet";
  ZodFirstPartyTypeKind2["ZodFunction"] = "ZodFunction";
  ZodFirstPartyTypeKind2["ZodLazy"] = "ZodLazy";
  ZodFirstPartyTypeKind2["ZodLiteral"] = "ZodLiteral";
  ZodFirstPartyTypeKind2["ZodEnum"] = "ZodEnum";
  ZodFirstPartyTypeKind2["ZodEffects"] = "ZodEffects";
  ZodFirstPartyTypeKind2["ZodNativeEnum"] = "ZodNativeEnum";
  ZodFirstPartyTypeKind2["ZodOptional"] = "ZodOptional";
  ZodFirstPartyTypeKind2["ZodNullable"] = "ZodNullable";
  ZodFirstPartyTypeKind2["ZodDefault"] = "ZodDefault";
  ZodFirstPartyTypeKind2["ZodCatch"] = "ZodCatch";
  ZodFirstPartyTypeKind2["ZodPromise"] = "ZodPromise";
  ZodFirstPartyTypeKind2["ZodBranded"] = "ZodBranded";
  ZodFirstPartyTypeKind2["ZodPipeline"] = "ZodPipeline";
  ZodFirstPartyTypeKind2["ZodReadonly"] = "ZodReadonly";
})(ZodFirstPartyTypeKind || (ZodFirstPartyTypeKind = {}));
var instanceOfType = (cls, params = {
  message: `Input not instance of ${cls.name}`
}) => custom((data) => data instanceof cls, params);
var stringType = ZodString.create;
var numberType = ZodNumber.create;
var nanType = ZodNaN.create;
var bigIntType = ZodBigInt.create;
var booleanType = ZodBoolean.create;
var dateType = ZodDate.create;
var symbolType = ZodSymbol.create;
var undefinedType = ZodUndefined.create;
var nullType = ZodNull.create;
var anyType = ZodAny.create;
var unknownType = ZodUnknown.create;
var neverType = ZodNever.create;
var voidType = ZodVoid.create;
var arrayType = ZodArray.create;
var objectType = ZodObject.create;
var strictObjectType = ZodObject.strictCreate;
var unionType = ZodUnion.create;
var discriminatedUnionType = ZodDiscriminatedUnion.create;
var intersectionType = ZodIntersection.create;
var tupleType = ZodTuple.create;
var recordType = ZodRecord.create;
var mapType = ZodMap.create;
var setType = ZodSet.create;
var functionType = ZodFunction.create;
var lazyType = ZodLazy.create;
var literalType = ZodLiteral.create;
var enumType = ZodEnum.create;
var nativeEnumType = ZodNativeEnum.create;
var promiseType = ZodPromise.create;
var effectsType = ZodEffects.create;
var optionalType = ZodOptional.create;
var nullableType = ZodNullable.create;
var preprocessType = ZodEffects.createWithPreprocess;
var pipelineType = ZodPipeline.create;
var ostring = () => stringType().optional();
var onumber = () => numberType().optional();
var oboolean = () => booleanType().optional();
var coerce = {
  string: ((arg) => ZodString.create({ ...arg, coerce: true })),
  number: ((arg) => ZodNumber.create({ ...arg, coerce: true })),
  boolean: ((arg) => ZodBoolean.create({
    ...arg,
    coerce: true
  })),
  bigint: ((arg) => ZodBigInt.create({ ...arg, coerce: true })),
  date: ((arg) => ZodDate.create({ ...arg, coerce: true }))
};
var NEVER = INVALID;

// server/release-signature.ts
var ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

// server/update-checker.ts
var STUDIO_VERSION = "1.3.2";
var GITHUB_REPO = "Apollyonin/astra-theme-antigravity";
var REPO_URL = `https://github.com/${GITHUB_REPO}`;
var REQUEST_HEADERS = {
  Accept: "application/vnd.github+json",
  "User-Agent": `ad-astra-studio/${STUDIO_VERSION}`
};

// server/config-store.ts
var PhaseIdSchema = external_exports.enum(["lunar", "starfield", "rhine", "stasis", "monochrome", "cathode"]);
var DensityIdSchema = external_exports.enum(["compact", "standard", "spacious"]);
var LocaleSchema = external_exports.enum(["zh", "en"]);
var UpdateChannelSchema = external_exports.enum(["stable", "beta"]);
var TypographyPatchSchema = external_exports.object({
  latinFont: external_exports.enum(LATIN_FONT_OPTIONS.map((x) => x.id)).optional(),
  cjkFont: external_exports.enum(CJK_FONT_OPTIONS.map((x) => x.id)).optional(),
  headingFont: external_exports.enum(HEADING_FONT_OPTIONS.map((x) => x.id)).optional(),
  customLatin: external_exports.string().max(180).optional(),
  customCjk: external_exports.string().max(180).optional(),
  hudBespoke: external_exports.boolean().optional(),
  ceremonialSerif: external_exports.boolean().optional()
}).strict();
var SchedulePatchSchema = external_exports.object({
  enabled: external_exports.boolean().optional(),
  dayPreset: PhaseIdSchema.optional(),
  nightPreset: PhaseIdSchema.optional(),
  dayStartHour: external_exports.number().int().min(0).max(23).optional(),
  nightStartHour: external_exports.number().int().min(0).max(23).optional()
}).strict();
var TelemetryPatchSchema = external_exports.object({
  unifyEnabled: external_exports.boolean().optional(),
  pulseSpeed: external_exports.boolean().optional(),
  pulseCache: external_exports.boolean().optional(),
  pulseContext: external_exports.boolean().optional(),
  pulseQuota: external_exports.boolean().optional(),
  capsuleQuota: external_exports.boolean().optional(),
  capsuleContext: external_exports.boolean().optional()
}).strict();
var HomeStyleSchema = external_exports.enum(["ad-astra", "obsidian-prism"]);
var ConfigPatchSchema = external_exports.object({
  enabled: external_exports.boolean().optional(),
  preset: PhaseIdSchema.optional(),
  schedule: SchedulePatchSchema.optional(),
  telemetry: TelemetryPatchSchema.optional(),
  motion: external_exports.boolean().optional(),
  bootOnStart: external_exports.boolean().optional(),
  sound: external_exports.boolean().optional(),
  density: DensityIdSchema.optional(),
  homeStyle: HomeStyleSchema.optional(),
  constellation: external_exports.boolean().optional(),
  lowPower: external_exports.boolean().optional(),
  locale: LocaleSchema.optional(),
  updateChannel: UpdateChannelSchema.optional(),
  customEpigraphs: external_exports.record(PhaseIdSchema, external_exports.string().max(240)).optional(),
  typography: TypographyPatchSchema.optional()
}).passthrough();
var ActionSchema = external_exports.enum(["replay_boot", "test_shockwave", "reset_defaults"]);
function getAgyGuiseConfigCandidates() {
  const candidates = [];
  const envDir = process.env.AGY_GUISE_CONFIG_DIR?.trim();
  if (envDir) {
    candidates.push(path2.join(path2.resolve(envDir), "config.json"));
  }
  candidates.push(path2.join(os2.homedir(), ".agy-guise", "config.json"));
  candidates.push(path2.join(os2.homedir(), ".gemini", "antigravity", "sidecar_data", "agy-guise", "config.json"));
  return Array.from(new Set(candidates.map((p) => path2.resolve(p))));
}
function syncAgyGuiseEngineMode(engineMode = "ad-astra") {
  let found = false;
  let updated = false;
  const touched = [];
  for (const cfgPath of getAgyGuiseConfigCandidates()) {
    try {
      if (!fs2.existsSync(cfgPath)) continue;
      const existing = readJsonSafe(cfgPath);
      if (!existing) continue;
      found = true;
      if (existing.engineMode !== engineMode) {
        writeJsonAtomic(cfgPath, { ...existing, engineMode });
        updated = true;
      }
      touched.push(cfgPath);
    } catch {
    }
  }
  return { found, updated, paths: touched };
}
function getConfigPath() {
  return path2.join(getAdAstraHome(), "config.json");
}
function readJsonSafe(filePath) {
  try {
    if (!fs2.existsSync(filePath)) return null;
    const raw = fs2.readFileSync(filePath, "utf8");
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}
function writeJsonAtomic(filePath, payload) {
  fs2.mkdirSync(path2.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}`;
  fs2.writeFileSync(tmp, JSON.stringify(payload, null, 2) + "\n", "utf8");
  fs2.renameSync(tmp, filePath);
  try {
    const now = /* @__PURE__ */ new Date();
    fs2.utimesSync(filePath, now, now);
  } catch {
  }
}
function readConfig() {
  const raw = readJsonSafe(getConfigPath());
  if (!raw) {
    return {
      ...DEFAULT_ASTRA_CONFIG,
      schedule: { ...DEFAULT_ASTRA_CONFIG.schedule },
      telemetry: { ...DEFAULT_TELEMETRY_CONFIG },
      customEpigraphs: {}
    };
  }
  const parsedSchedule = raw.schedule && typeof raw.schedule === "object" ? raw.schedule : {};
  const parsedTelemetry = raw.telemetry && typeof raw.telemetry === "object" ? raw.telemetry : {};
  const parsedEpigraphs = raw.customEpigraphs && typeof raw.customEpigraphs === "object" ? raw.customEpigraphs : {};
  const parsedTypography = raw.typography && typeof raw.typography === "object" ? raw.typography : {};
  return {
    schemaVersion: 1,
    revision: typeof raw.revision === "number" && raw.revision >= 1 ? raw.revision : 1,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : DEFAULT_ASTRA_CONFIG.updatedAt,
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_ASTRA_CONFIG.enabled,
    preset: PhaseIdSchema.safeParse(raw.preset).success ? raw.preset : DEFAULT_ASTRA_CONFIG.preset,
    schedule: {
      enabled: typeof parsedSchedule.enabled === "boolean" ? parsedSchedule.enabled : DEFAULT_ASTRA_CONFIG.schedule.enabled,
      dayPreset: PhaseIdSchema.safeParse(parsedSchedule.dayPreset).success ? parsedSchedule.dayPreset : DEFAULT_ASTRA_CONFIG.schedule.dayPreset,
      nightPreset: PhaseIdSchema.safeParse(parsedSchedule.nightPreset).success ? parsedSchedule.nightPreset : DEFAULT_ASTRA_CONFIG.schedule.nightPreset,
      dayStartHour: typeof parsedSchedule.dayStartHour === "number" ? parsedSchedule.dayStartHour : DEFAULT_ASTRA_CONFIG.schedule.dayStartHour,
      nightStartHour: typeof parsedSchedule.nightStartHour === "number" ? parsedSchedule.nightStartHour : DEFAULT_ASTRA_CONFIG.schedule.nightStartHour
    },
    motion: typeof raw.motion === "boolean" ? raw.motion : DEFAULT_ASTRA_CONFIG.motion,
    bootOnStart: typeof raw.bootOnStart === "boolean" ? raw.bootOnStart : DEFAULT_ASTRA_CONFIG.bootOnStart,
    sound: typeof raw.sound === "boolean" ? raw.sound : DEFAULT_ASTRA_CONFIG.sound,
    density: DensityIdSchema.safeParse(raw.density).success ? raw.density : DEFAULT_ASTRA_CONFIG.density,
    homeStyle: raw.homeStyle === "obsidian-prism" ? "obsidian-prism" : "ad-astra",
    constellation: typeof raw.constellation === "boolean" ? raw.constellation : DEFAULT_ASTRA_CONFIG.constellation,
    lowPower: typeof raw.lowPower === "boolean" ? raw.lowPower : Boolean(DEFAULT_ASTRA_CONFIG.lowPower),
    locale: LocaleSchema.safeParse(raw.locale).success ? raw.locale : "zh",
    updateChannel: UpdateChannelSchema.safeParse(raw.updateChannel).success ? raw.updateChannel : "stable",
    telemetry: {
      unifyEnabled: typeof parsedTelemetry.unifyEnabled === "boolean" ? parsedTelemetry.unifyEnabled : DEFAULT_TELEMETRY_CONFIG.unifyEnabled,
      pulseSpeed: typeof parsedTelemetry.pulseSpeed === "boolean" ? parsedTelemetry.pulseSpeed : DEFAULT_TELEMETRY_CONFIG.pulseSpeed,
      pulseCache: typeof parsedTelemetry.pulseCache === "boolean" ? parsedTelemetry.pulseCache : DEFAULT_TELEMETRY_CONFIG.pulseCache,
      pulseContext: typeof parsedTelemetry.pulseContext === "boolean" ? parsedTelemetry.pulseContext : DEFAULT_TELEMETRY_CONFIG.pulseContext,
      pulseQuota: typeof parsedTelemetry.pulseQuota === "boolean" ? parsedTelemetry.pulseQuota : DEFAULT_TELEMETRY_CONFIG.pulseQuota,
      capsuleQuota: typeof parsedTelemetry.capsuleQuota === "boolean" ? parsedTelemetry.capsuleQuota : DEFAULT_TELEMETRY_CONFIG.capsuleQuota,
      capsuleContext: typeof parsedTelemetry.capsuleContext === "boolean" ? parsedTelemetry.capsuleContext : DEFAULT_TELEMETRY_CONFIG.capsuleContext
    },
    customEpigraphs: { ...parsedEpigraphs },
    typography: {
      ...DEFAULT_TYPOGRAPHY_CONFIG,
      latinFont: normalizeLatinFontId(parsedTypography.latinFont),
      cjkFont: normalizeCjkFontId(parsedTypography.cjkFont),
      headingFont: normalizeHeadingFontId(parsedTypography.headingFont),
      hudBespoke: typeof parsedTypography.hudBespoke === "boolean" ? parsedTypography.hudBespoke : DEFAULT_TYPOGRAPHY_CONFIG.hudBespoke,
      ceremonialSerif: typeof parsedTypography.ceremonialSerif === "boolean" ? parsedTypography.ceremonialSerif : DEFAULT_TYPOGRAPHY_CONFIG.ceremonialSerif ?? true,
      customLatin: typeof parsedTypography.customLatin === "string" ? sanitizeFontFamily(parsedTypography.customLatin) : void 0,
      customCjk: typeof parsedTypography.customCjk === "string" ? sanitizeFontFamily(parsedTypography.customCjk) : void 0
    },
    pendingCommand: raw.pendingCommand && typeof raw.pendingCommand === "object" ? raw.pendingCommand : null
  };
}
function isSemverAtLeast(version, minVersion) {
  const parse = (v) => String(v || "").replace(/^v/i, "").split(/[-+]/)[0].split(".").map((part) => {
    const n = Number.parseInt(part, 10);
    return Number.isFinite(n) ? n : 0;
  });
  const a = parse(version);
  const b = parse(minVersion);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av !== bv) return av > bv;
  }
  return true;
}
function inspectCompanionPlugins() {
  const pluginsRoot = path2.join(os2.homedir(), ".gemini", "config", "plugins");
  const defs = [
    {
      id: "agy-capsule",
      name: "AGY Capsule",
      repoUrl: "https://github.com/Lumidarin/agy-capsule",
      releaseUrl: "https://github.com/Lumidarin/agy-capsule/releases/latest"
    },
    {
      id: "antigravity-pulse",
      name: "Antigrative Dashboard",
      repoUrl: "https://github.com/ATtacK030130/antigrative-dashboard",
      releaseUrl: "https://github.com/ATtacK030130/antigrative-dashboard/releases/latest",
      recommendedMinVersion: "0.9.25"
    },
    {
      id: "obsidian-prism",
      name: "Obsidian Prism",
      repoUrl: "https://github.com/RMvdesi/obsidian-prism",
      releaseUrl: "https://github.com/RMvdesi/obsidian-prism/releases/latest",
      recommendedMinVersion: "1.0.9"
    }
  ];
  const registry = readJsonSafe(path2.join(pluginsRoot, "..", "config.json"));
  const plugins = registry?.plugins;
  return defs.map((def) => {
    const manifestPath = path2.join(pluginsRoot, def.id, "plugin.json");
    const pkg = readJsonSafe(manifestPath);
    const version = pkg && typeof pkg.version === "string" ? pkg.version.trim() : "";
    const installed = fs2.existsSync(manifestPath);
    const base = {
      id: def.id,
      name: def.name,
      installed,
      active: installed && plugins?.[def.id]?.enabled !== false,
      version,
      repoUrl: def.repoUrl,
      releaseUrl: def.releaseUrl,
      ...def.recommendedMinVersion ? { recommendedMinVersion: def.recommendedMinVersion } : {}
    };
    if (def.recommendedMinVersion) {
      base.supportsNativeApi = installed && Boolean(version) && isSemverAtLeast(version, def.recommendedMinVersion);
    }
    return base;
  });
}
function readRuntimeStatus() {
  const homeDir = getAdAstraHome();
  const deploy = readJsonSafe(path2.join(homeDir, "deploy.json"));
  const state = readJsonSafe(path2.join(homeDir, "state.json"));
  const isCdpGuise = deploy?.mode === "cdp-guise" || state?.mode === "cdp-guise";
  const hasDeploy = Boolean(deploy && typeof deploy.overlayDistDir === "string");
  const hasLegacyState = Boolean(state && typeof state.patched_sha256 === "string");
  const rawTargets = state?.targetCount ?? state?.connectedTargets ?? deploy?.targetCount ?? deploy?.connectedTargets;
  const targetCount = typeof rawTargets === "number" && Number.isFinite(rawTargets) ? Math.max(0, Math.floor(rawTargets)) : Array.isArray(state?.targets) ? state.targets.length : 0;
  const antigravityVersion = deploy && typeof deploy.antigravityVersion === "string" && deploy.antigravityVersion || state && typeof state.antigravityVersion === "string" && state.antigravityVersion || state && typeof state.version === "string" && state.version || deploy && typeof deploy.version === "string" && deploy.version || (isCdpGuise ? "CDP-Guise" : "unknown");
  const updatedAt = deploy && typeof deploy.updatedAt === "string" && deploy.updatedAt || state && typeof state.updatedAt === "string" && state.updatedAt || state && typeof state.updated_at === "string" && state.updated_at || "";
  const autoInjectStatus = isCdpGuise ? {
    state: "cdp-guise",
    message: "Hot-synced via AGY Guise pure CDP daemon; no restart required."
  } : hasLegacyState ? { state: "patched", message: "Mounted" } : { state: "skipped", message: "Waiting for AGY Guise CDP daemon sync." };
  const installed = isCdpGuise || hasDeploy;
  const injected = isCdpGuise || hasLegacyState;
  const mode = isCdpGuise ? "cdp-guise" : deploy && typeof deploy.mode === "string" && deploy.mode || state && typeof state.mode === "string" && state.mode || "unmounted";
  return {
    homeDir,
    autoInjectStatus,
    autoInjectState: autoInjectStatus.state,
    configPath: getConfigPath(),
    deploySynced: isCdpGuise || hasDeploy,
    overlayDistDir: deploy && typeof deploy.overlayDistDir === "string" ? deploy.overlayDistDir : "",
    asarPatched: injected,
    asarReadOnly: false,
    installed,
    injected,
    needsRestart: false,
    mode,
    targetCount,
    antigravityVersion,
    studioVersion: STUDIO_VERSION,
    updatedAt,
    companions: inspectCompanionPlugins()
  };
}
function getSnapshot() {
  return {
    config: readConfig(),
    presets: PRESETS,
    runtimeStatus: readRuntimeStatus()
  };
}
function updateConfig(patch) {
  const current = readConfig();
  const nextEpigraphs = { ...current.customEpigraphs };
  if (patch.customEpigraphs) {
    for (const [k, v] of Object.entries(patch.customEpigraphs)) {
      const phase = k;
      const trimmed = typeof v === "string" ? v.trim() : "";
      if (trimmed) {
        nextEpigraphs[phase] = trimmed;
      } else {
        delete nextEpigraphs[phase];
      }
    }
  }
  const nextSchedule = {
    ...current.schedule,
    ...patch.schedule ?? {}
  };
  if (patch.preset && patch.schedule?.enabled !== true) {
    nextSchedule.enabled = false;
  }
  const nextTelemetry = {
    ...DEFAULT_TELEMETRY_CONFIG,
    ...current.telemetry ?? {},
    ...patch.telemetry ?? {}
  };
  const nextTypography = { ...DEFAULT_TYPOGRAPHY_CONFIG, ...current.typography ?? {}, ...patch.typography ?? {} };
  const next = {
    ...current,
    ...patch,
    homeStyle: patch.homeStyle ?? current.homeStyle ?? "ad-astra",
    schemaVersion: 1,
    revision: current.revision + 1,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    schedule: nextSchedule,
    telemetry: nextTelemetry,
    typography: nextTypography,
    customEpigraphs: nextEpigraphs,
    pendingCommand: null
  };
  writeJsonAtomic(getConfigPath(), next);
  if (patch.enabled === true || patch.preset !== void 0 && patch.enabled !== false) {
    syncAgyGuiseEngineMode("ad-astra");
  }
  return {
    config: next,
    presets: PRESETS,
    runtimeStatus: readRuntimeStatus()
  };
}
function triggerAction(action) {
  const current = readConfig();
  if (action === "reset_defaults") {
    const next2 = {
      ...DEFAULT_ASTRA_CONFIG,
      revision: current.revision + 1,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      schedule: { ...DEFAULT_ASTRA_CONFIG.schedule },
      telemetry: { ...DEFAULT_TELEMETRY_CONFIG },
      customEpigraphs: {},
      pendingCommand: null
    };
    writeJsonAtomic(getConfigPath(), next2);
    return {
      config: next2,
      presets: PRESETS,
      runtimeStatus: readRuntimeStatus()
    };
  }
  const cmdType = action === "replay_boot" ? "replay_boot" : "replay_boot";
  const next = {
    ...current,
    revision: current.revision + 1,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    pendingCommand: {
      id: `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type: cmdType,
      issuedAt: Date.now()
    }
  };
  const payloadToWrite = action === "test_shockwave" ? {
    ...next,
    pendingCommand: {
      id: `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type: "test_shockwave",
      issuedAt: Date.now()
    }
  } : next;
  writeJsonAtomic(getConfigPath(), payloadToWrite);
  return {
    config: payloadToWrite,
    presets: PRESETS,
    runtimeStatus: readRuntimeStatus()
  };
}

// server/companions.ts
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs3 from "node:fs";
import os3 from "node:os";
import path3 from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
var TRUSTED_GITHUB_CDN_HOSTS = /* @__PURE__ */ new Set([
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
  "github-releases.githubusercontent.com",
  "codeload.github.com"
]);
var ALLOWED_REPOS = /* @__PURE__ */ new Set([
  "Lumidarin/agy-capsule",
  "ATtacK030130/antigrative-dashboard"
]);
function isAllowedCompanionUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "api.github.com") {
      return [...ALLOWED_REPOS].some((repo) => parsed.pathname.startsWith(`/repos/${repo}/`));
    }
    if (host === "github.com") {
      return [...ALLOWED_REPOS].some((repo) => parsed.pathname.startsWith(`/${repo}/`));
    }
    return TRUSTED_GITHUB_CDN_HOSTS.has(host);
  } catch {
    return false;
  }
}
async function fetchGithubBuffer(rawUrl, accept = "application/octet-stream, application/json") {
  if (!isAllowedCompanionUrl(rawUrl)) {
    throw new Error(`Untrusted URL blocked: ${rawUrl}`);
  }
  const res = await fetch(rawUrl, {
    headers: {
      "User-Agent": `ad-astra-studio/${STUDIO_VERSION}`,
      Accept: accept
    },
    redirect: "follow",
    signal: AbortSignal.timeout(45e3)
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${rawUrl}`);
  }
  if (res.url && !isAllowedCompanionUrl(res.url)) {
    throw new Error(`Redirect landed on untrusted host: ${res.url}`);
  }
  return Buffer.from(await res.arrayBuffer());
}
async function fetchLatestGithubRelease(repo) {
  try {
    const buf = await fetchGithubBuffer(
      `https://api.github.com/repos/${repo}/releases/latest`,
      "application/vnd.github+json"
    );
    return JSON.parse(buf.toString("utf8"));
  } catch {
    return null;
  }
}
async function runCommand(cmd, args, cwd) {
  const { stdout, stderr } = await execFileAsync(cmd, args, {
    cwd,
    timeout: 9e4,
    windowsHide: true,
    maxBuffer: 4 * 1024 * 1024
  });
  return `${stdout || ""}
${stderr || ""}`.trim();
}
async function extractZipArchive(zipPath, destDir) {
  fs3.mkdirSync(destDir, { recursive: true });
  const pyBins = process.platform === "win32" ? ["python", "py"] : ["python3", "python"];
  for (const bin of pyBins) {
    const args = bin === "py" ? ["-3", "-m", "zipfile", "-e", zipPath, destDir] : ["-m", "zipfile", "-e", zipPath, destDir];
    try {
      await runCommand(bin, args, destDir);
      return;
    } catch {
    }
  }
  if (process.platform === "win32") {
    await runCommand(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`
      ],
      destDir
    );
    return;
  }
  await runCommand("unzip", ["-o", zipPath, "-d", destDir], destDir);
}
function findFileUpToDepth(rootDir, fileName, maxDepth = 3) {
  const queue = [{ dir: rootDir, depth: 0 }];
  while (queue.length > 0) {
    const item = queue.shift();
    const candidate = path3.join(item.dir, fileName);
    if (fs3.existsSync(candidate)) return item.dir;
    if (item.depth >= maxDepth) continue;
    for (const entry of fs3.readdirSync(item.dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        queue.push({ dir: path3.join(item.dir, entry.name), depth: item.depth + 1 });
      }
    }
  }
  return null;
}
function readInstalledPluginVersion(pluginId) {
  try {
    const p = path3.join(os3.homedir(), ".gemini", "config", "plugins", pluginId, "plugin.json");
    if (!fs3.existsSync(p)) return "";
    const parsed = JSON.parse(fs3.readFileSync(p, "utf8"));
    return typeof parsed.version === "string" ? parsed.version.trim() : "";
  } catch {
    return "";
  }
}
async function installAgyCapsule(workDir) {
  const repo = "Lumidarin/agy-capsule";
  const rel = await fetchLatestGithubRelease(repo);
  const tag = rel?.tag_name?.trim() || "";
  const zipUrl = tag ? `https://github.com/${repo}/archive/refs/tags/${encodeURIComponent(tag)}.zip` : `https://github.com/${repo}/archive/refs/heads/main.zip`;
  const sourceUrl = rel?.html_url || `https://github.com/${repo}/releases/latest`;
  try {
    const zipBuf = await fetchGithubBuffer(zipUrl);
    const zipPath = path3.join(workDir, "agy-capsule.zip");
    const extractDir = path3.join(workDir, "agy-capsule-src");
    fs3.writeFileSync(zipPath, zipBuf);
    await extractZipArchive(zipPath, extractDir);
    const repoRoot = findFileUpToDepth(extractDir, path3.join("scripts", "manage-plugin.ps1")) || findFileUpToDepth(extractDir, "install.sh") || findFileUpToDepth(extractDir, "plugin.json");
    if (!repoRoot) {
      throw new Error("Could not locate agy-capsule installer inside downloaded archive");
    }
    if (process.platform === "win32") {
      const psScript = path3.join(repoRoot, "scripts", "manage-plugin.ps1");
      if (fs3.existsSync(psScript)) {
        await runCommand(
          "powershell.exe",
          ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", psScript, "-Action", "install"],
          repoRoot
        );
      } else {
        throw new Error("Missing scripts/manage-plugin.ps1 in agy-capsule archive");
      }
    } else {
      const shScript = path3.join(repoRoot, "install.sh");
      await runCommand("sh", [shScript], repoRoot);
    }
    const installedVer = readInstalledPluginVersion("agy-capsule") || tag.replace(/^v/i, "");
    return {
      id: "agy-capsule",
      name: "AGY Capsule",
      ok: true,
      version: installedVer,
      sourceUrl,
      message: `AGY Capsule v${installedVer || "latest"} installed`
    };
  } catch (err) {
    return {
      id: "agy-capsule",
      name: "AGY Capsule",
      ok: false,
      version: readInstalledPluginVersion("agy-capsule"),
      sourceUrl,
      message: err instanceof Error ? err.message : String(err)
    };
  }
}
async function installAntigrativeDashboard(workDir) {
  const repo = "ATtacK030130/antigrative-dashboard";
  const rel = await fetchLatestGithubRelease(repo);
  const tag = rel?.tag_name?.trim() || "";
  const sourceUrl = rel?.html_url || `https://github.com/${repo}/releases/latest`;
  try {
    const assets = Array.isArray(rel?.assets) ? rel.assets : [];
    const zipAsset = assets.find(
      (a) => typeof a.name === "string" && /^antigrative-dashboard-(?!ide-).*\.zip$/i.test(a.name) && typeof a.browser_download_url === "string"
    );
    if (!zipAsset?.browser_download_url || !zipAsset.name) {
      throw new Error("Latest release zip asset not found for Antigrative Dashboard");
    }
    const zipBuf = await fetchGithubBuffer(zipAsset.browser_download_url);
    const shaAsset = assets.find(
      (a) => a.name === `${zipAsset.name}.sha256` && typeof a.browser_download_url === "string"
    );
    if (shaAsset?.browser_download_url) {
      const shaText = (await fetchGithubBuffer(shaAsset.browser_download_url)).toString("utf8").trim();
      const expected = shaText.split(/\s+/)[0]?.toLowerCase();
      if (expected && /^[0-9a-f]{64}$/.test(expected)) {
        const actual = crypto.createHash("sha256").update(zipBuf).digest("hex").toLowerCase();
        if (actual !== expected) {
          throw new Error(`SHA-256 mismatch for ${zipAsset.name}`);
        }
      }
    }
    const zipPath = path3.join(workDir, "antigrative-dashboard.zip");
    const extractDir = path3.join(workDir, "antigrative-dashboard-src");
    fs3.writeFileSync(zipPath, zipBuf);
    await extractZipArchive(zipPath, extractDir);
    const repoRoot = findFileUpToDepth(extractDir, "manage.py");
    if (!repoRoot) {
      throw new Error("Could not locate manage.py inside downloaded Antigrative Dashboard archive");
    }
    const pyCandidates = process.platform === "win32" ? [
      { cmd: "python", args: ["manage.py", "install"] },
      { cmd: "py", args: ["-3", "manage.py", "install"] }
    ] : [
      { cmd: "python3", args: ["manage.py", "install"] },
      { cmd: "python", args: ["manage.py", "install"] }
    ];
    let installed = false;
    let lastErr = null;
    for (const candidate of pyCandidates) {
      try {
        await runCommand(candidate.cmd, candidate.args, repoRoot);
        installed = true;
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (!installed) {
      throw lastErr instanceof Error ? lastErr : new Error(String(lastErr || "Failed to run manage.py install"));
    }
    const installedVer = readInstalledPluginVersion("antigravity-pulse") || tag.replace(/^v/i, "");
    return {
      id: "antigravity-pulse",
      name: "Antigrative Dashboard",
      ok: true,
      version: installedVer,
      sourceUrl,
      message: `Antigrative Dashboard v${installedVer || "latest"} installed`
    };
  } catch (err) {
    return {
      id: "antigravity-pulse",
      name: "Antigrative Dashboard",
      ok: false,
      version: readInstalledPluginVersion("antigravity-pulse"),
      sourceUrl,
      message: err instanceof Error ? err.message : String(err)
    };
  }
}
async function installDataDisplayPack() {
  const tempRoot = fs3.mkdtempSync(path3.join(os3.tmpdir(), "adastra-data-pack-"));
  try {
    const capsule = await installAgyCapsule(tempRoot);
    const dashboard = await installAntigrativeDashboard(tempRoot);
    let adapted = false;
    let snapshot = getSnapshot();
    if (capsule.ok || dashboard.ok) {
      snapshot = updateConfig({
        telemetry: {
          unifyEnabled: true,
          pulseSpeed: true,
          pulseCache: true,
          pulseContext: true,
          pulseQuota: false,
          capsuleQuota: true,
          capsuleContext: false
        }
      });
      adapted = true;
    }
    const ok = capsule.ok && dashboard.ok;
    const summaryParts = [
      `${capsule.name}: ${capsule.ok ? `OK (v${capsule.version || "latest"})` : `FAILED (${capsule.message})`}`,
      `${dashboard.name}: ${dashboard.ok ? `OK (v${dashboard.version || "latest"})` : `FAILED (${dashboard.message})`}`
    ];
    return {
      ok,
      adapted,
      restartRequired: capsule.ok || dashboard.ok,
      capsule,
      dashboard,
      snapshot,
      message: summaryParts.join(" | ")
    };
  } finally {
    try {
      fs3.rmSync(tempRoot, { recursive: true, force: true });
    } catch {
    }
  }
}

// studio-core-entry.ts
function inspectCompanionPlugins2() {
  return readRuntimeStatus().companions ?? [];
}
export {
  ActionSchema,
  ConfigPatchSchema,
  DEFAULT_ASTRA_CONFIG,
  DEFAULT_TELEMETRY_CONFIG,
  DEFAULT_TYPOGRAPHY_CONFIG,
  PRESETS,
  STUDIO_VERSION,
  getSnapshot as buildStudioSnapshot,
  findInstalledInstallDir,
  findInstalledLayout,
  getAdAstraHome,
  getAdAstraHome as getAdAstraHomeDir,
  getSnapshot,
  inspectCompanionPlugins2 as inspectCompanionPlugins,
  installDataDisplayPack,
  isReadOnlyAsarPath,
  readConfig,
  readRuntimeStatus,
  resolveInstallLayout,
  syncAgyGuiseEngineMode,
  triggerAction,
  updateConfig
};

(function(exports) {
  'use strict';

  const HOST_CLASS = 'agy-guise-aura-host';
  const STYLE_ID = 'agy-guise-aura-style';
  const SEAT_ATTR = 'data-agy-guise-conv-seat';
  const OWN_ATTR = 'data-agy-guise-own';
  const EXCLUDED_CONTAINER_SELECTOR = [
    '[data-testid="subagent-tab-conversation"]',
    '[data-testid="side-question-tab-conversation"]',
    '[data-testid="side-question-tab-content"]',
  ].join(', ');
  const HOME_VIEW_SELECTOR = '.agy-home';
  const CONVERSATION_VIEW_SELECTOR = '[data-testid="conversation-view"]';

  const STREAMING_SELECTOR = [
    '[data-testid="input-cancel-button"]',
    '[data-testid="stop-button"]',
    '[data-testid="cancel-button"]',
    '[data-testid="agent-loading"]',
    '[data-testid="thinking-collapsible-trigger"][data-op-thought-state="streaming"]',
  ].join(', ');
  const AWAITING_SELECTOR = [
    '[data-testid="interaction-takeover-card"]',
    '[data-testid="side-question-panel"]',
    '.agy-takeover-frame',
  ].join(', ');
  const ERROR_SELECTOR = [
    '[data-testid="agent-error"]',
    '[role="alert"][data-error="true"]',
    '.ag-cs-thinking-spark[data-state="error"]',
  ].join(', ');

  const MAX_DPR = 1.5;
  const ACTIVE_FRAME_MS = 33; // ~30fps cap
  const CALM_FRAME_MS = 45;   // ~22fps calm idle breathing
  const DOM_DEBOUNCE_MS = 250;
  const COMPLETE_HOLD_MS = 1400;
  const LONG_TASK_THRESHOLD_MS = 15000;
  const LONG_TASK_COMPLETE_HOLD_MS = 3600;

  const DEFAULT_AURA_BRIGHTNESS = 65;
  const DEFAULT_AURA_HEIGHT = 32;
  const CONV_AURA_HEIGHT_RATIO = 0.32;
  const AURA_SPEED_SCALES = {
    calm: 0.55,
    normal: 1.0,
    lively: 1.55,
  };
  const HEX_RGB_RE = /^#[0-9a-fA-F]{6}$/;

  const LIGHT_THEMES = new Set(['light', 'paper', 'washi-light', 'eclipse-light', 'astra-light']);

  const VALID_TONES = {
    follow: true,
    prism: true,
    warm: true,
    cobalt: true,
    iris: true,
    amber: true,
    neon: true,
    mono: true,
  };

  // 4-color prism palettes (0-255 for 2D fallback & normalized to 0-1 for WebGL2)
  const TONE_PALETTES = {
    prism: {
      dark: [
        [66, 133, 244],  // #4285F4
        [155, 114, 203], // #9B72CB
        [234, 67, 53],   // #EA4335
        [251, 188, 4],   // #FBBC04
      ],
      light: [
        [37, 99, 235],   // #2563EB
        [124, 58, 237],  // #7C3AED
        [234, 67, 53],   // #EA4335
        [217, 119, 6],   // #D97706
      ],
      baseDark: [
        [49, 134, 255],
        [92, 198, 252],
      ],
      baseLight: [
        [37, 99, 235],
        [2, 132, 199],
      ],
      surgeLead: [92, 198, 252],
      chimeLead: [214, 238, 255],
      hotAnchor: [51, 92, 235],
      prismScale: 1.0,
    },
    warm: {
      dark: [
        [217, 119, 87],  // #D97757
        [242, 184, 75],  // #F2B84B
        [229, 147, 119], // #E59377
        [246, 203, 117], // #F6CB75
      ],
      light: [
        [194, 88, 56],
        [217, 119, 6],
        [204, 112, 82],
        [202, 138, 4],
      ],
      baseDark: [
        [217, 119, 87],
        [242, 184, 75],
      ],
      baseLight: [
        [194, 88, 56],
        [217, 119, 6],
      ],
      surgeLead: [246, 203, 117],
      chimeLead: [253, 232, 184],
      hotAnchor: [180, 74, 45],
      prismScale: 1.0,
    },
    cobalt: {
      dark: [
        [59, 130, 246],  // #3B82F6
        [56, 189, 248],  // #38BDF8
        [96, 165, 250],  // #60A5FA
        [129, 140, 248], // #818CF8
      ],
      light: [
        [37, 99, 235],   // #2563EB
        [2, 132, 199],   // #0284C7
        [59, 130, 246],  // #3B82F6
        [79, 70, 229],   // #4F46E5
      ],
      baseDark: [
        [49, 134, 255],
        [56, 189, 248],
      ],
      baseLight: [
        [37, 99, 235],
        [2, 132, 199],
      ],
      surgeLead: [92, 198, 252],
      chimeLead: [214, 238, 255],
      hotAnchor: [51, 92, 235],
      prismScale: 1.0,
    },
    iris: {
      dark: [
        [124, 58, 237],  // #7C3AED
        [168, 85, 247],  // #A855F7
        [236, 72, 153],  // #EC4899
        [99, 102, 241],  // #6366F1
      ],
      light: [
        [124, 58, 237],
        [168, 85, 247],
        [219, 39, 119],
        [79, 70, 229],
      ],
      baseDark: [
        [112, 92, 209],
        [155, 114, 203],
      ],
      baseLight: [
        [124, 58, 237],
        [79, 70, 229],
      ],
      surgeLead: [181, 143, 245],
      chimeLead: [224, 212, 255],
      hotAnchor: [124, 58, 237],
      prismScale: 1.0,
    },
    amber: {
      dark: [
        [245, 158, 11],  // #F59E0B
        [251, 113, 133], // #FB7185
        [234, 88, 12],   // #EA580C
        [253, 224, 71],  // #FDE047
      ],
      light: [
        [217, 119, 6],
        [225, 88, 106],
        [194, 65, 12],
        [202, 138, 4],
      ],
      baseDark: [
        [209, 139, 51],
        [242, 184, 75],
      ],
      baseLight: [
        [217, 119, 6],
        [180, 83, 9],
      ],
      surgeLead: [238, 174, 93],
      chimeLead: [253, 224, 140],
      hotAnchor: [162, 63, 36],
      prismScale: 1.0,
    },
    neon: {
      dark: [
        [34, 211, 238],  // #22D3EE
        [168, 85, 247],  // #A855F7
        [244, 63, 94],   // #F43F5E
        [56, 189, 248],  // #38BDF8
      ],
      light: [
        [8, 145, 178],   // #0891B2
        [147, 51, 234],  // #9333EA
        [225, 29, 72],   // #E11D48
        [2, 132, 199],   // #0284C7
      ],
      baseDark: [
        [34, 211, 238],
        [168, 85, 247],
      ],
      baseLight: [
        [8, 145, 178],
        [147, 51, 234],
      ],
      surgeLead: [34, 211, 238],
      chimeLead: [216, 248, 255],
      hotAnchor: [168, 85, 247],
      prismScale: 1.0,
    },
    mono: {
      dark: [
        [203, 213, 225], // #CBD5E1
        [148, 163, 184], // #94A3B8
        [100, 116, 139], // #64748B
        [226, 232, 240], // #E2E8F0
      ],
      light: [
        [100, 116, 139],
        [148, 163, 184],
        [71, 85, 105],
        [180, 194, 210],
      ],
      baseDark: [
        [158, 168, 185],
        [216, 224, 237],
      ],
      baseLight: [
        [68, 81, 102],
        [106, 121, 145],
      ],
      surgeLead: [216, 224, 237],
      chimeLead: [216, 224, 237],
      hotAnchor: [68, 81, 102],
      prismScale: 0.32,
    },
    starvault: {
      dark: [
        [167, 139, 250], // #A78BFA
        [56, 189, 248],  // #38BDF8
        [244, 114, 182], // #F472B6
        [252, 211, 77],  // #FCD34D
      ],
      light: [
        [124, 58, 237],
        [2, 132, 199],
        [219, 39, 119],
        [217, 119, 6],
      ],
      baseDark: [
        [167, 139, 250],
        [56, 189, 248],
      ],
      baseLight: [
        [124, 58, 237],
        [2, 132, 199],
      ],
      surgeLead: [196, 181, 253],
      chimeLead: [237, 233, 254],
      hotAnchor: [139, 92, 246],
      prismScale: 1.0,
    },
    astra: {
      dark: [
        [214, 73, 63],   // #D6493F
        [217, 155, 56],  // #D99B38
        [59, 154, 156],  // #3B9A9C
        [242, 184, 75],  // #F2B84B
      ],
      light: [
        [185, 58, 50],   // #B93A32
        [184, 122, 30],  // #B87A1E
        [43, 122, 124],  // #2B7A7C
        [143, 45, 39],   // #8F2D27
      ],
      baseDark: [
        [214, 73, 63],
        [59, 154, 156],
      ],
      baseLight: [
        [185, 58, 50],
        [43, 122, 124],
      ],
      surgeLead: [242, 184, 75],
      chimeLead: [252, 226, 174],
      hotAnchor: [185, 58, 50],
      prismScale: 1.0,
    },
  };

  const SEMANTIC_PALETTES = {
    awaiting: {
      dark: [[242, 184, 75], [245, 194, 92]],
      light: [[217, 119, 6], [202, 105, 7]],
    },
    error: {
      dark: [[226, 104, 107], [209, 86, 92]],
      light: [[220, 38, 38], [198, 34, 35]],
    },
    longComplete: {
      dark: [[80, 190, 147], [52, 211, 153]],
      light: [[5, 150, 105], [16, 185, 129]],
    },
  };

  const AWAITING_PALETTE_4 = {
    dark: [
      [245, 158, 11],
      [251, 191, 36],
      [251, 146, 60],
      [253, 224, 71],
    ],
    light: [
      [217, 119, 6],
      [245, 158, 11],
      [251, 146, 60],
      [252, 211, 77],
    ],
  };

  const ERROR_PALETTE_4 = {
    dark: [
      [239, 68, 68],
      [248, 113, 113],
      [251, 113, 133],
      [253, 164, 175],
    ],
    light: [
      [220, 38, 38],
      [239, 68, 68],
      [244, 63, 94],
      [251, 113, 133],
    ],
  };

  const LONG_COMPLETE_PALETTE_4 = {
    dark: [
      [80, 190, 147],
      [52, 211, 153],
      [16, 185, 129],
      [110, 231, 183],
    ],
    light: [
      [5, 150, 105],
      [16, 185, 129],
      [4, 120, 87],
      [52, 211, 153],
    ],
  };

  // WebGL2 Horizon Shaders (1:1 optical port from obsidian-prism HORIZON_FRAGMENT_SHADER)
  const HORIZON_VERT_SHADER = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

  const HORIZON_FRAG_SHADER = `#version 300 es
precision mediump float;
uniform highp vec2 uRes;
uniform highp float uTime;
uniform float uDpr, uDark, uIntensity, uPresence;
uniform float uReach, uPrism, uSurge, uIsConv, uIsMono;
uniform vec4 uPre0, uPre1;
uniform vec3 uBaseA, uBaseB, uC0, uC1, uC2, uC3, uSurgeLead, uChimeLead, uHotAnchor, uSemA, uSemB;
out vec4 outColor;

const float PI2 = 6.2831853;
const float INV_FIELD_NORM = 1.1304178;

float hash(highp vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float ign(highp vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float noise(highp vec2 p) {
  highp vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(highp vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return v;
}

float fbm3(highp vec2 p) {
  float v = 0.0625, a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return v;
}

float ss(float a, float b, float x) { return smoothstep(a, b, x); }
float cl(float x) { return clamp(x, 0.0, 1.0); }
vec3 cl3(vec3 x) { return clamp(x, 0.0, 1.0); }
float lu(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// Perspective halftone micro-dot matrix
float halftone(highp vec2 px, highp vec2 res, float y, highp float t, float cell, float msk) {
  float ps = 1.0 / (0.55 + y);
  highp vec2 g = vec2((px.x - res.x * 0.5) * ps, res.y * log(0.55 + y));
  g.y += 10.0 * sin(g.x * 0.007 + t * 0.42) + 3.2 * sin(g.x * 0.019 - t * 0.28) - t * 1.5;
  float dist = length(fract(g / cell) - 0.5);
  float aa = clamp(fwidth(dist) * 1.15, 0.035, 0.14);
  float r = 0.08 + 0.16 * msk;
  return (1.0 - ss(r - aa, r + aa * 0.35, dist)) * msk;
}

highp float sf(highp float t) { return smoothstep(0.0, 1.0, fract(t)); }

// Linear-light interpolation
highp vec3 lmix(highp vec3 a, highp vec3 b, highp float f) {
  return sqrt(max(mix(a * a, b * b, clamp(f, 0.0, 1.0)), vec3(0.0)));
}

// 4-color linear-light loop
highp vec3 q4(highp float x, vec3 c0, vec3 c1, vec3 c2, vec3 c3) {
  highp float t = fract(x) * 4.0, f = sf(t);
  return t < 1.0 ? lmix(c0, c1, f)
    : t < 2.0 ? lmix(c1, c2, f)
    : t < 3.0 ? lmix(c2, c3, f)
    : lmix(c3, c0, f);
}

vec3 q4Ink(float x, vec3 c0, vec3 c1, vec3 c2, vec3 c3) {
  float t = fract(x) * 4.0, f = sf(t);
  return t < 1.0 ? mix(c0, c1, f)
    : t < 2.0 ? mix(c1, c2, f)
    : t < 3.0 ? mix(c2, c3, f)
    : mix(c3, c0, f);
}

vec3 applySem(vec3 a, float p) {
  return uPre1.y > 0.001 ? mix(a, mix(uSemA, uSemB, 0.5 + 0.5 * sin(p * PI2)), uPre1.y) : a;
}

void main() {
  highp vec2 uv = gl_FragCoord.xy / max(uRes, vec2(1.0));
  float reach = max(uReach, 0.01);
  float stretch = uPre1.w;
  float sU = max(uSurge, 0.0);
  bool dk = uDark > 0.5;
  bool isConvSurface = uIsConv > 0.5;
  bool cv = dk && isConvSurface;
  bool isMono = uIsMono > 0.5;

  highp float y = uv.y / reach;
  highp float yCut = y - 0.25 * stretch;
  if (yCut > (isConvSurface ? 1.78 : 1.6) + 0.22 * sU) {
    outColor = vec4(0.0);
    return;
  }

  highp float t = uTime;
  float fc = cv ? ss(0.06, 0.52, uPresence) : 1.0;

  // Strict top 31% physical zeroing for conversation mode & smooth upper cap for home
  highp float topFeather = 1.0 - ss((isConvSurface ? 1.08 : 1.15) + 0.14 * sU, (isConvSurface ? 1.72 : 1.58) + 0.22 * sU, yCut);
  if (isConvSurface) {
    topFeather *= 1.0 - ss(0.68, 0.99, uv.y);
  } else {
    topFeather *= 1.0 - ss(0.74, 0.99, uv.y);
  }
  if (topFeather <= 0.0001) {
    outColor = vec4(0.0);
    return;
  }

  // Dual-frequency horizontal wave
  highp float wA = sin(uv.x * 5.2 - t * 0.68);
  highp float wB = sin(uv.x * 8.6 + t * 0.46 + 1.4);
  highp float cu = 0.5 + 0.32 * wA + 0.18 * wB;

  // Lateral wingspan envelope xE (16% side roll-off + slight wing lift)
  highp float xD = (abs(uv.x - 0.5) - 0.33) / 0.14;
  highp float xE = isConvSurface
    ? mix(0.56, 1.0, ss(0.0, 0.16, uv.x) * (1.0 - ss(0.84, 1.0, uv.x))) * (1.0 + 0.16 * exp(-xD * xD))
    : mix(0.35, 1.0, ss(0.0, 0.30, uv.x) * (1.0 - ss(0.70, 1.0, uv.x)));

  highp float jW = (wA * 0.65 + wB * 0.35) * 0.24;
  highp float hMin = max(y + stretch * (0.36 * (-0.2975 + jW) - 0.048125), 0.0);
  highp float glowUpper = (isConvSurface
    ? (0.76 * exp(-hMin * hMin * 2.75) + 0.24 * exp(-hMin * 2.15)) * (0.78 + 0.4 * cu) + exp(-uv.y * 4.5) * 0.18 * (1.0 - ss(0.6, 1.3, y))
    : exp(-hMin * hMin * 4.0) * (0.76 + 0.42 * cu)) * xE;

  if (glowUpper * topFeather < 0.0008 && abs(uSurge) < 1e-4) {
    outColor = vec4(0.0);
    return;
  }

  // 2-layer fbm3 organic surge
  highp vec2 px = gl_FragCoord.xy / max(uDpr, 0.5);
  highp vec2 res = uRes / max(uDpr, 0.5);
  highp vec2 p = (px - res * 0.5) / max(res.y, 1.0);
  highp vec2 q = p + 0.09 * vec2(fbm3(p * 2.0 + vec2(t * 0.16, 0.0)), fbm3(p * 2.0 + vec2(3.1, -t * 0.13))) - 0.045;
  highp float jut = (fbm3(vec2(px.x / 220.0 + t * 0.18, t * 0.11)) - 0.5) * 0.68 + jW;
  highp float h = max(y + stretch * (0.36 * jut + 0.11 * (fbm3(vec2(px.x / 90.0 - t * 0.21, t * 0.14 + 3.0)) - 0.5)), 0.0);

  // Dual-exponential vertical decay + bottom core fill
  highp float glow = isConvSurface
    ? ((0.76 * exp(-h * h * mix(2.75, 3.45, fc)) + 0.24 * exp(-h * mix(2.25, 2.15, fc))) * (0.78 + 0.4 * cu)
       + exp(-uv.y * 4.5) * 0.18 * (0.15 + 0.85 * fc) * (1.0 - ss(0.6, 1.3, y)) * ss(0.02, 0.25, uPre1.z + uPresence * 0.35)) * xE
    : exp(-h * h * 4.0) * (0.76 + 0.42 * cu) * xE;

  if (glow * topFeather < 0.0008 && abs(uSurge) < 1e-4) {
    outColor = vec4(0.0);
    return;
  }

  highp float xQ = uv.x + 0.055 * sin(uv.x * PI2);
  highp float basePhase = isConvSurface
    ? xQ * 0.85 + t * 0.11 + 0.18 * fbm3(q * 1.45)
    : px.x / max(res.x, 1.0) * 0.9 + t * 0.15 + 0.22 * fbm3(q * 1.5);

  float sW = uPre1.y;
  float eP = uPre1.z;
  float pP = 0.0, dPM = 0.0, dB = 0.0, sA = 0.0, sDy = 0.0, cW = 0.0, cPh = 0.0;

  highp vec3 base = applySem(lmix(uBaseA, uBaseB, 0.5 + 0.5 * sin(basePhase * PI2)), basePhase);
  highp float n = fbm(q * 3.0 + t * 0.16);
  highp float fd = (1.0 - exp(-1.8 * glow * (0.75 + 0.45 * n))) * INV_FIELD_NORM;

  if (!dk || eP > 1e-4 || abs(uSurge) > 1e-4) {
    pP = isConvSurface
      ? xQ * (isMono ? 0.85 : 0.92) - t * 0.11 + 0.31 * fbm3(q * 1.75 + vec2(t * 0.06, -t * 0.10)) + 0.24 * y + 0.1 * jut
      : uv.x * 1.18 - t * 0.18 + 0.28 * fbm3(q * 2.1 + vec2(0.0, t * 0.12)) + 0.14 * y;
  }

  vec3 dPT = vec3(0.0);
  if (eP > 1e-4 || abs(uSurge) > 1e-4) {
    vec3 pC = applySem(q4(pP, uC0, uC1, uC2, uC3), pP);
    if (eP > 1e-4) {
      float ca = 0.62 + 0.38 * ss(-0.24, 0.26, jut);
      if (cv) {
        highp vec3 pL = pC * pC, cL = base * base;
        float pm = ss(0.0, 1.0, eP), bL = lu(cL);
        float pu = 0.82 + 0.14 * ss(0.25, 0.92, uPresence * 0.55 + eP * 0.45);
        float wM = cl((pL.r - max(pL.b, pL.g * 0.82)) * 1.65);
        cL = mix(mix(cL, bL * vec3(1.14, 0.94, 0.66), wM * ss(0.04, 0.52, pm)), mix(vec3(lu(pL)), pL, pu), pm);
        base = sqrt(max(cL, vec3(0.0)));
      } else if (dk) {
        float wing = ss(0.04, 0.34, fd) * (1.0 - 0.18 * ss(0.76, 0.99, fd));
        base = lmix(base, pC, cl(eP * 1.35)) * (0.86 + 0.28 * wing * ca);
      }
      dPT = pC;
      dPM = clamp(eP * 1.25 * (0.45 + 0.55 * ca), 0.0, 0.78);
    }

    if (uSurge > 1e-4) {
      float sp = cl(uSurge), xR = (uv.x - 0.5) * 2.0, dy = y - (uPre0.y - 0.15 * xR * xR + 0.06 * jut);
      float arc = (dy >= 0.0 ? exp(-dy * dy * 24.0) : exp(-dy * dy * 5.2)) * uPre0.x * ss(0.0, 0.22, uv.x) * (1.0 - ss(0.78, 1.0, uv.x));
      sA = arc;
      sDy = dy - sp * 0.35;
      vec3 sC = mix(applySem(uSurgeLead, pP + 0.2), applySem(q4(pP + sDy * 1.3, uC0, uC1, uC2, uC3), pP + sDy * 1.3), 0.62);
      fd = cl(fd + arc * (isConvSurface ? 0.4 : 0.52));
      if (dk) {
        base = cv
          ? lmix(base, min(sC * 1.12, 1.0), clamp(arc * 0.68, 0.0, 0.78))
          : lmix(base, sC, clamp(arc * 0.78, 0.0, 0.85));
      }
      dB += arc * 0.58;
      dPT = mix(dPT, sC, cl(arc * 0.85));
      dPM = max(dPM, clamp(arc * 0.82, 0.0, 0.85));
    } else if (uSurge < -1e-4) {
      float cp = cl(-uSurge), rx = abs(uv.x - 0.5), dr = (rx - uPre0.y) / 0.135, ds = y - uPre0.z;
      float ch = (exp(-dr * dr) + 0.32 * (1.0 - cp) * exp(-rx * rx * 18.0)) * exp(-ds * ds * 13.5) * (1.0 - ss(1.05, 1.35, y)) * uPre0.x;
      cW = ch;
      cPh = uv.x * 1.5 + rx * 2.0 - cp * 0.35;
      vec3 cL = applySem(uChimeLead, cPh);
      vec3 cC = mix(mix(cL, q4(cPh, uC0, uC1, uC2, uC3), 0.22), cL, sW);
      fd = cl(fd + ch * 0.46);
      if (dk) {
        base = cv
          ? lmix(base, min(cC * 1.08, 1.0), clamp(ch * 0.78, 0.0, 0.86))
          : lmix(base, cC, clamp(ch * 0.82, 0.0, 0.88));
      }
      dB += ch * 0.42;
      dPT = mix(dPT, cC, cl(ch * 0.8));
      dPM = max(dPM, clamp(ch * 0.75, 0.0, 0.82));
    }
  }

  float hot = 0.75 * ss(0.65, 1.0, fd);
  fd *= topFeather;
  dB *= topFeather;

  float dotMsk = cl((isConvSurface
    ? ss(0.18, 0.44, fd) * (1.0 - ss(0.74, 0.99, fd)) * (0.88 * (0.45 + 0.55 * fc)) * (0.34 + 0.66 * ss(-0.1, 0.24, -jut))
    : ss(0.30, 0.55, fd) * (1.0 - ss(0.70, 0.98, fd)) * 0.8 * ss(0.12, 0.32, -jut)) + dB);
  float dA = dotMsk > 0.001 ? halftone(px, res, uv.y, t, isConvSurface ? 10.5 : 7.0, dotMsk) : 0.0;

  float gr = hash(px + fract(t * 7.0) * 91.0) - 0.5;
  float a, da;
  vec3 c, dc;

  if (cv) {
    highp vec3 fl = base * base * (1.18 + 0.24 * ss(-0.22, 0.26, jut) * ss(0.06, 0.38, fd) * (1.0 - 0.14 * ss(0.76, 0.99, fd)) * (0.45 + 0.55 * fc))
      * (1.0 + 0.24 * hot * (0.5 + 0.5 * fc)) * mix(0.94, 1.18, cl(uIntensity));
    fl /= (1.0 + 0.26 * fl);
    c = cl3(sqrt(max(fl, vec3(0.0))) + gr * 0.015);
    dc = cl3(sqrt(max(fl * 1.72 + vec3(0.048), vec3(0.0))));
    if (dPM > 1e-4) dc = mix(dc, cl3(dPT * 1.24 + 0.1), dPM * 0.74);
    a = clamp(fd * 0.70 * mix(0.78, 1.18, cl(uIntensity)) * uPresence, 0.0, 0.86);
    da = clamp(dA * sqrt(a) * 0.74, 0.0, 0.70);
  } else if (dk) {
    vec3 fill = base * (1.0 + 0.28 * hot) * mix(0.92, 1.24, cl(uIntensity));
    c = cl3(fill + gr * 0.024);
    dc = min(fill * 1.6, 1.0);
    if (dPM > 1e-4) dc = mix(dc, cl3(dPT * 1.22 + 0.08), dPM);
    a = clamp(fd * 0.56 * mix(0.68, 1.24, cl(uIntensity)) * uPresence, 0.0, 1.0);
    da = clamp(dA * sqrt(a) * 0.78, 0.0, 1.0);
  } else {
    float wP = uv.x * 3.1 + t * 0.48 + 1.3 * n;
    float dW = clamp((0.48 + 0.46 * eP) * (0.58 + 0.42 * (0.48 + 0.52 * ss(-0.24, 0.26, jut))), 0.0, 0.94);
    float ePr = uPre0.w;
    vec3 pI = applySem(q4Ink(pP, uC0, uC1, uC2, uC3), pP);
    vec3 wB = applySem(mix(uBaseA, uBaseB, 0.5 + 0.5 * sin(wP)), basePhase);
    vec3 iR = mix(wB, pI, dW);
    if (sA > 1e-4) {
      iR = mix(iR, applySem(mix(wB, q4Ink(pP + sDy * 1.3, uC0, uC1, uC2, uC3), 0.68), pP + sDy * 1.3), clamp(sA * 0.85, 0.0, 0.9));
    } else if (cW > 1e-4) {
      iR = mix(iR, applySem(mix(wB, q4Ink(cPh, uC0, uC1, uC2, uC3), 0.45), cPh), clamp(cW * 0.86, 0.0, 0.9));
    }
    c = cl3(mix(iR, mix(uHotAnchor, wB * 0.88, sW), hot * 0.24) + gr * 0.022);
    dc = cl3(mix(wB * 0.86, pI * 0.92, clamp(0.26 + dPM * 0.68, 0.0, 0.9)));
    a = clamp(fd * 0.66 * mix(1.02, 1.62, cl(uIntensity)) * ePr, 0.0, 0.84);
    da = clamp(dA * (0.52 + 0.44 * sqrt(a)) * ePr, 0.0, 0.88);
  }

  highp float outAlpha = clamp(a + da * (1.0 - a), 0.0, 1.0);
  highp vec3 premulRgb = clamp(c, 0.0, 1.0) * a * (1.0 - da) + clamp(dc, 0.0, 1.0) * da;

  // 3-channel decorrelated triangular PDF IGN dither to eliminate 8-bit dark banding
  if (outAlpha > 0.0006) {
    highp vec2 dp = gl_FragCoord.xy + fract(t * 1.7) * vec2(37.0, 19.0);
    highp vec3 d3 = vec3(
      ign(dp) - ign(dp.yx + vec2(11.3, 27.1)),
      ign(dp + vec2(17.1, 31.7)) - ign(dp.yx + vec2(43.9, 7.3)),
      ign(dp + vec2(53.3, 13.9)) - ign(dp.yx + vec2(29.7, 61.1))
    );
    highp float dF = smoothstep(0.0006, 0.008, outAlpha);
    outAlpha = clamp(outAlpha + d3.x * (0.85 / 255.0) * dF, 0.0, 1.0);
    premulRgb = clamp(premulRgb + d3 * (1.15 / 255.0) * dF, vec3(0.0), vec3(outAlpha));
  }

  outColor = clamp(vec4(premulRgb, outAlpha), 0.0, 1.0);
}`;

  const UNIFORM_NAMES = [
    'uRes', 'uTime', 'uDpr', 'uDark', 'uIntensity', 'uPresence',
    'uReach', 'uPrism', 'uSurge', 'uIsConv', 'uIsMono',
    'uPre0', 'uPre1',
    'uBaseA', 'uBaseB', 'uC0', 'uC1', 'uC2', 'uC3',
    'uSurgeLead', 'uChimeLead', 'uHotAnchor', 'uSemA', 'uSemB',
  ];

  function isInExcludedContainer(el) {
    return !!(el && typeof el.closest === 'function' && el.closest(EXCLUDED_CONTAINER_SELECTOR));
  }

  function isSurfaceCandidateHidden(el) {
    if (!el || !el.isConnected) return true;
    if (typeof el.hasAttribute === 'function' && el.hasAttribute('hidden')) return true;
    if (typeof el.getAttribute === 'function' && el.getAttribute('aria-hidden') === 'true') return true;
    if (el.style && el.style.display === 'none') return true;
    try {
      const cs = window.getComputedStyle(el);
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return true;
    } catch {}
    return false;
  }

  function getRectArea(el) {
    try {
      if (typeof el.getBoundingClientRect !== 'function') return -1;
      const r = el.getBoundingClientRect();
      if (!r) return -1;
      return Math.max(0, r.width) * Math.max(0, r.height);
    } catch {
      return -1;
    }
  }

  function isElementVisible(el) {
    if (!el || !el.isConnected || isInExcludedContainer(el)) return false;
    try {
      const style = window.getComputedStyle(el);
      if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) {
        return false;
      }
      const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
      return !!(rect && rect.width > 0 && rect.height > 0);
    } catch {
      return false;
    }
  }

  function findFirstCandidate(selector) {
    if (typeof document === 'undefined') return null;
    const nodes = document.querySelectorAll(selector);
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (!isInExcludedContainer(node) && !isSurfaceCandidateHidden(node)) {
        return node;
      }
    }
    return null;
  }

  function findTargetSurface(scope) {
    const activeScope = scope === 'home' || scope === 'chat' ? scope : 'all';
    if (activeScope === 'home') {
      const homeEl = findFirstCandidate(HOME_VIEW_SELECTOR);
      return homeEl ? { surface: 'home', el: homeEl } : null;
    }
    if (activeScope === 'chat') {
      const convEl = findFirstCandidate(CONVERSATION_VIEW_SELECTOR);
      return convEl ? { surface: 'conv', el: convEl } : null;
    }

    const convEl = findFirstCandidate(CONVERSATION_VIEW_SELECTOR);
    const homeEl = findFirstCandidate(HOME_VIEW_SELECTOR);

    if (convEl && homeEl) {
      if (typeof homeEl.contains === 'function' && homeEl.contains(convEl)) {
        return { surface: 'conv', el: convEl };
      }
      const convArea = getRectArea(convEl);
      const homeArea = getRectArea(homeEl);
      if (homeArea > 0 && convArea === 0) {
        return { surface: 'home', el: homeEl };
      }
      if (convArea > 0 && homeArea === 0) {
        return { surface: 'conv', el: convEl };
      }
      return { surface: 'conv', el: convEl };
    }
    if (convEl) return { surface: 'conv', el: convEl };
    if (homeEl) return { surface: 'home', el: homeEl };
    return null;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(cur, target, t) {
    cur[0] = lerp(cur[0], target[0], t);
    cur[1] = lerp(cur[1], target[1], t);
    cur[2] = lerp(cur[2], target[2], t);
  }

  function clonePalette(pal) {
    return pal.map((c) => c.slice());
  }

  function normRgb(rgb) {
    return [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];
  }

  function parseHexRgb(hex) {
    if (typeof hex !== 'string') return null;
    const trimmed = hex.trim();
    if (!HEX_RGB_RE.test(trimmed)) return null;
    const val = parseInt(trimmed.slice(1), 16);
    return [(val >> 16) & 255, (val >> 8) & 255, val & 255];
  }

  function rgbToHsl(rgb) {
    const r = rgb[0] / 255;
    const g = rgb[1] / 255;
    const b = rgb[2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) * 0.5;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return [(h * 60) % 360, s, l];
  }

  function hslToRgb(h, s, l) {
    const hue = ((h % 360) + 360) % 360 / 360;
    const sat = clamp01(s);
    const lig = clamp01(l);
    if (sat === 0) {
      const v = Math.round(lig * 255);
      return [v, v, v];
    }
    const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
    const p = 2 * lig - q;
    const hue2rgb = (t) => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    return [
      Math.round(hue2rgb(hue + 1 / 3) * 255),
      Math.round(hue2rgb(hue) * 255),
      Math.round(hue2rgb(hue - 1 / 3) * 255),
    ];
  }

  function deriveCustomRgbPalette(hex, isLight) {
    const rgb = parseHexRgb(hex);
    if (!rgb) return null;
    const [h, s, l] = rgbToHsl(rgb);
    const dark = [
      hslToRgb(h, s, Math.max(0.48, Math.min(0.68, l))),
      hslToRgb(h + 28, Math.min(1, s * 0.95), Math.max(0.52, Math.min(0.72, l + 0.06))),
      hslToRgb(h - 26, Math.min(1, s * 0.92), Math.max(0.46, Math.min(0.66, l - 0.04))),
      hslToRgb(h + 56, Math.min(1, s * 0.96), Math.max(0.56, Math.min(0.76, l + 0.10))),
    ];
    const light = [
      hslToRgb(h, Math.min(1, s * 1.04), Math.max(0.34, Math.min(0.52, l * 0.85))),
      hslToRgb(h + 28, Math.min(1, s * 0.98), Math.max(0.32, Math.min(0.50, l * 0.82))),
      hslToRgb(h - 26, Math.min(1, s * 0.94), Math.max(0.36, Math.min(0.54, l * 0.88))),
      hslToRgb(h + 56, Math.min(1, s * 0.96), Math.max(0.34, Math.min(0.52, l * 0.84))),
    ];
    return {
      dark,
      light,
      baseDark: [
        dark[0].slice(),
        hslToRgb(h + 18, Math.min(1, s * 0.90), Math.max(0.56, Math.min(0.76, l + 0.10))),
      ],
      baseLight: [
        light[0].slice(),
        light[2].slice(),
      ],
      surgeLead: isLight
        ? light[1].slice()
        : hslToRgb(h + 18, Math.min(1, s * 0.92), 0.72),
      chimeLead: hslToRgb(h, Math.min(0.75, s), isLight ? 0.78 : 0.88),
      hotAnchor: hslToRgb(h, Math.min(1, s * 1.05), isLight ? 0.36 : 0.42),
      prismScale: s < 0.08 ? 0.45 : 1.0,
    };
  }

  function rgbaStr(rgb, alpha) {
    const r = Math.round(rgb[0]);
    const g = Math.round(rgb[1]);
    const b = Math.round(rgb[2]);
    const a = Math.max(0, Math.min(1, alpha)).toFixed(4);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  function scaleConvReach(r) {
    return Math.max(0.08, Math.min(0.98, r / CONV_AURA_HEIGHT_RATIO));
  }

  function resolveAuraBrightness(cfg) {
    const raw = cfg && cfg.auraBrightness;
    if (raw === undefined || raw === null || raw === '') return DEFAULT_AURA_BRIGHTNESS;
    const num = Number(raw);
    if (!Number.isFinite(num)) return DEFAULT_AURA_BRIGHTNESS;
    return Math.max(0, Math.min(100, Math.round(num)));
  }

  function resolveAuraHeight(cfg) {
    const raw = cfg && cfg.auraHeight;
    if (raw === undefined || raw === null || raw === '') return DEFAULT_AURA_HEIGHT;
    const num = Number(raw);
    if (!Number.isFinite(num)) return DEFAULT_AURA_HEIGHT;
    return Math.max(16, Math.min(48, Math.round(num)));
  }

  function resolveAuraScope(cfg) {
    const raw = cfg && typeof cfg.auraScope === 'string' ? cfg.auraScope.trim().toLowerCase() : 'all';
    return raw === 'home' || raw === 'chat' ? raw : 'all';
  }

  function resolveAuraSpeedScale(cfg) {
    const raw = cfg && typeof cfg.auraSpeed === 'string' ? cfg.auraSpeed.trim().toLowerCase() : 'normal';
    return Object.prototype.hasOwnProperty.call(AURA_SPEED_SCALES, raw) ? AURA_SPEED_SCALES[raw] : 1.0;
  }

  function getHomeGlHeightPercent(auraHeight) {
    return Math.min(65, Math.round(auraHeight * 1.45));
  }

  function ensureStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ID)) return;
    const styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
    styleEl.setAttribute(OWN_ATTR, '1');
    styleEl.textContent = [
      `html[data-agy-guise="1"] .${HOST_CLASS}[data-aura-surface="home"],`,
      `.${HOST_CLASS}[data-aura-surface="home"] {`,
      '  position: absolute;',
      '  inset: auto 0 0 0;',
      '  height: 46%;',
      '  pointer-events: none;',
      '  z-index: 0;',
      '  overflow: hidden;',
      '  background: transparent;',
      '  background-image: none;',
      '  opacity: 1;',
      '}',
      `html[data-agy-guise="1"] .${HOST_CLASS}[data-aura-surface="conv"],`,
      `.${HOST_CLASS}[data-aura-surface="conv"] {`,
      '  position: absolute;',
      '  inset: auto 0 0 0;',
      '  height: 32%;',
      '  pointer-events: none;',
      '  z-index: 0;',
      '  overflow: hidden;',
      '  background: transparent;',
      '  background-image: none;',
      '  opacity: 1;',
      '}',
      `.${HOST_CLASS} canvas {`,
      '  display: block;',
      '  pointer-events: none;',
      '}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(styleEl);
  }

  function removeStyles() {
    if (typeof document === 'undefined') return;
    const styleEl = document.getElementById(STYLE_ID);
    if (styleEl && styleEl.parentNode) {
      styleEl.parentNode.removeChild(styleEl);
    }
  }

  function resolveThemeMeta(cfg) {
    let theme = cfg && typeof cfg.theme === 'string' ? cfg.theme : '';
    let accent = cfg && typeof cfg.accent === 'string' ? cfg.accent : '';
    const rawTone = cfg && typeof cfg.auraTone === 'string' ? cfg.auraTone.trim().toLowerCase() : 'follow';
    const rawCustomAccent = cfg && typeof cfg.customAccent === 'string' ? cfg.customAccent.trim() : '';
    let dataTheme = '';
    if (typeof document !== 'undefined' && document.documentElement) {
      if (!theme) theme = document.documentElement.getAttribute('data-guise-theme') || 'obsidian';
      if (!accent) accent = document.documentElement.getAttribute('data-guise-accent') || 'cobalt';
      dataTheme = document.documentElement.getAttribute('data-theme') || '';
    }
    const resolvedTheme = theme || 'obsidian';
    const isLight = LIGHT_THEMES.has(resolvedTheme) || dataTheme === 'light';
    const accentKey = accent === 'cobalt' || accent === 'iris' || accent === 'amber' || accent === 'mono'
      ? accent
      : 'cobalt';
    const tone = Object.prototype.hasOwnProperty.call(VALID_TONES, rawTone) ? rawTone : 'follow';
    const customPalette = tone === 'follow' ? deriveCustomRgbPalette(rawCustomAccent, isLight) : null;
    let paletteKey;
    if (customPalette) {
      paletteKey = 'custom';
    } else if (tone === 'follow') {
      if (accentKey === 'cobalt') {
        if (resolvedTheme === 'warm') paletteKey = 'warm';
        else if (resolvedTheme === 'starvault') paletteKey = 'starvault';
        else if (resolvedTheme === 'astra' || resolvedTheme === 'astra-light') paletteKey = 'astra';
        else paletteKey = 'prism';
      } else {
        paletteKey = accentKey;
      }
    } else {
      paletteKey = Object.prototype.hasOwnProperty.call(TONE_PALETTES, tone) ? tone : 'prism';
    }
    return {
      theme: resolvedTheme,
      accent: accentKey,
      tone,
      paletteKey,
      customPalette,
      isLight,
      isMono: customPalette ? false : paletteKey === 'mono',
    };
  }

  function getActivePalette(meta) {
    if (meta && meta.customPalette) return meta.customPalette;
    const key = meta && meta.paletteKey;
    return TONE_PALETTES[key] || TONE_PALETTES.prism;
  }

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Unable to create shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader) || 'Shader compilation failed';
      gl.deleteShader(shader);
      throw new Error(info);
    }
    return shader;
  }

  function createHorizonGLRenderer(canvas) {
    let gl = null;
    try {
      gl = canvas && typeof canvas.getContext === 'function'
        ? canvas.getContext('webgl2', {
            alpha: true,
            premultipliedAlpha: true,
            antialias: false,
            depth: false,
            stencil: false,
            powerPreference: 'low-power',
            preserveDrawingBuffer: false,
          })
        : null;
    } catch {
      gl = null;
    }
    if (!gl || (typeof gl.isContextLost === 'function' && gl.isContextLost())) return null;

    let program = null;
    let vao = null;
    let uniforms = {};

    function freeProgram() {
      if (vao && typeof gl.deleteVertexArray === 'function') {
        try { gl.deleteVertexArray(vao); } catch {}
        vao = null;
      }
      if (program && typeof gl.deleteProgram === 'function') {
        try { gl.deleteProgram(program); } catch {}
        program = null;
      }
      uniforms = {};
    }

    function build() {
      freeProgram();
      let vs = null;
      let fs = null;
      try {
        vs = compileShader(gl, gl.VERTEX_SHADER, HORIZON_VERT_SHADER);
        fs = compileShader(gl, gl.FRAGMENT_SHADER, HORIZON_FRAG_SHADER);
        program = gl.createProgram();
        if (!program) throw new Error('Unable to create program');
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        vs = null;
        fs = null;
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
          throw new Error(gl.getProgramInfoLog(program) || 'Program link failed');
        }
        gl.useProgram(program);
        const u = {};
        for (let i = 0; i < UNIFORM_NAMES.length; i += 1) {
          u[UNIFORM_NAMES[i]] = gl.getUniformLocation(program, UNIFORM_NAMES[i]);
        }
        uniforms = u;
        if (typeof gl.createVertexArray === 'function') {
          vao = gl.createVertexArray();
        }
      } catch (err) {
        if (vs) try { gl.deleteShader(vs); } catch {}
        if (fs) try { gl.deleteShader(fs); } catch {}
        freeProgram();
        throw err;
      }
    }

    try {
      build();
    } catch {
      return null;
    }

    const u1 = (loc, v) => { if (loc) gl.uniform1f(loc, v); };
    const u3 = (loc, v) => { if (loc && typeof gl.uniform3f === 'function') gl.uniform3f(loc, v[0], v[1], v[2]); };
    const u4 = (loc, v) => { if (loc && typeof gl.uniform4f === 'function') gl.uniform4f(loc, v[0], v[1], v[2], v[3]); };

    return {
      mode: 'webgl2',
      build,
      isContextLost: () => !!(typeof gl.isContextLost === 'function' && gl.isContextLost()),
      clear() {
        if (!program || (typeof gl.isContextLost === 'function' && gl.isContextLost())) return;
        gl.viewport(0, 0, canvas.width || 0, canvas.height || 0);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      },
      draw(params) {
        if (!program || (typeof gl.isContextLost === 'function' && gl.isContextLost())) return;
        const w = canvas.width || 0;
        const h = canvas.height || 0;
        if (w <= 0 || h <= 0) return;

        const surge = params.surge;
        const sp = surge > 1e-4 ? clamp01(surge) : 0;
        const cp = surge < -1e-4 ? clamp01(-surge) : 0;
        const p1m = sp > 0 ? Math.pow(1 - sp, 1.45) : cp > 0 ? Math.pow(1 - cp, 1.35) : 1;

        const pre0 = [
          sp > 0 ? Math.sin(sp * Math.PI) * (1 - 0.32 * sp) : cp > 0 ? Math.sin(cp * Math.PI) * (1 - 0.28 * cp) : 0,
          sp > 0 ? 1.15 * (1 - p1m) : cp > 0 ? 0.04 + 0.43 * (1 - p1m) : 0,
          cp > 0 ? 0.7 * p1m + 0.04 : 0,
          Math.pow(clamp01(params.presence), 0.68),
        ];
        const pre1 = [
          params.semId + (params.isConv ? 8 : 0),
          params.semMix,
          params.prism * params.prismScale,
          0.6 * (1 + 0.08 * (params.speed - 1)),
        ];

        gl.viewport(0, 0, w, h);
        gl.useProgram(program);
        if (vao && typeof gl.bindVertexArray === 'function') {
          gl.bindVertexArray(vao);
        }

        gl.uniform2f(uniforms.uRes, w, h);
        u1(uniforms.uTime, params.timeSec);
        u1(uniforms.uDpr, params.dpr);
        u1(uniforms.uDark, params.dark ? 1 : 0);
        u1(uniforms.uIntensity, params.intensity);
        u1(uniforms.uPresence, params.presence);
        u1(uniforms.uReach, params.reach);
        u1(uniforms.uPrism, params.prism);
        u1(uniforms.uSurge, surge);
        u1(uniforms.uIsConv, params.isConv ? 1 : 0);
        u1(uniforms.uIsMono, params.isMono ? 1 : 0);
        u4(uniforms.uPre0, pre0);
        u4(uniforms.uPre1, pre1);

        u3(uniforms.uBaseA, params.baseA);
        u3(uniforms.uBaseB, params.baseB);
        u3(uniforms.uC0, params.c0);
        u3(uniforms.uC1, params.c1);
        u3(uniforms.uC2, params.c2);
        u3(uniforms.uC3, params.c3);
        u3(uniforms.uSurgeLead, params.surgeLead);
        u3(uniforms.uChimeLead, params.chimeLead);
        u3(uniforms.uHotAnchor, params.hotAnchor);
        u3(uniforms.uSemA, params.semA);
        u3(uniforms.uSemB, params.semB);

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      dispose(loseCtx) {
        freeProgram();
        if (loseCtx && typeof gl.getExtension === 'function') {
          try {
            const ext = gl.getExtension('WEBGL_lose_context');
            if (ext && typeof ext.loseContext === 'function') ext.loseContext();
          } catch {}
        }
      },
    };
  }

  exports.createAura = function(options) {
    const getConfig =
      options && typeof options.getConfig === 'function' ? options.getConfig : () => ({});

    let mounted = false;
    let activated = false;
    let enabled = false;
    let latestConfig = {};

    let viewEl = null;
    let seatEl = null;
    let currentSurface = null; // 'home' | 'conv' | null
    let savedPosition = null;
    let hostEl = null;

    let glCanvasEl = null;
    let glRenderer = null;
    let glLost = false;
    let fallbackCtx = null;

    // Offscreen cache for 2D fallback halftone (released when hidden/disabled)
    let halftoneCanvas = null;
    let halftoneKey = '';

    let rafId = null;
    let domCheckTimer = null;
    let domObserver = null;
    let rootAttrObserver = null;
    let resizeObserver = null;
    let reducedMotionMql = null;
    let prefersReducedMotion = false;

    let glCssW = 0;
    let glCssH = 0;
    let currentDpr = 1;
    let lastDrawTs = 0;
    let flowSec = 2.4;
    let transitionBoostUntil = 0;

    let currentState = 'idle'; // 'idle' | 'streaming' | 'awaiting' | 'error' | 'complete' | 'long-task-complete'
    let wasStreaming = false;
    let streamingStartedAt = 0;
    let completeUntil = 0;
    let stateEnteredAt = 0;

    let themeMeta = resolveThemeMeta({});
    let basePalette = clonePalette(TONE_PALETTES.prism.dark);
    const curColors2D = clonePalette(TONE_PALETTES.prism.dark);

    // Smooth optical state variables (exponentially interpolated)
    let curStrength = 0.52;
    let curReach = scaleConvReach(0.23);
    let curPrism = 0.86;
    let curSurge = 0.0;
    let curSpeed = 0.72;
    let curSemMix = 0.0;
    let holdSemId = 0;
    let curOrbAlpha2D = 0.24;

    function hasCoexistingRippleHost(el) {
      if (!el) return false;
      try {
        if (typeof el.querySelector === 'function' && el.querySelector('.agy-guise-ripple-host')) {
          return true;
        }
      } catch {}
      try {
        if (el.children) {
          for (let i = 0; i < el.children.length; i += 1) {
            const child = el.children[i];
            if (child && typeof child.className === 'string' && child.className.indexOf('agy-guise-ripple-host') !== -1) {
              return true;
            }
          }
        }
      } catch {}
      return false;
    }

    function restoreSeatPosition() {
      const rippleCoexists = hasCoexistingRippleHost(seatEl);
      if (seatEl && !rippleCoexists && typeof seatEl.removeAttribute === 'function') {
        try { seatEl.removeAttribute(SEAT_ATTR); } catch {}
      }
      if (seatEl && !rippleCoexists && savedPosition && savedPosition.touched && seatEl.style) {
        if (savedPosition.value) {
          seatEl.style.setProperty('position', savedPosition.value, savedPosition.priority);
        } else {
          seatEl.style.removeProperty('position');
        }
      }
      savedPosition = null;
    }

    function releaseOffscreenCaches() {
      if (halftoneCanvas) {
        halftoneCanvas.width = 0;
        halftoneCanvas.height = 0;
        halftoneCanvas = null;
      }
      halftoneKey = '';
    }

    function releaseCanvasMemory() {
      if (glCanvasEl) {
        glCanvasEl.width = 0;
        glCanvasEl.height = 0;
      }
      releaseOffscreenCaches();
    }

    function clearRenderedCanvas() {
      if (glRenderer && !glLost && !glRenderer.isContextLost()) {
        glRenderer.clear();
        return;
      }
      if (fallbackCtx && glCanvasEl) {
        try {
          fallbackCtx.setTransform(1, 0, 0, 1, 0, 0);
          fallbackCtx.clearRect(0, 0, glCanvasEl.width || 0, glCanvasEl.height || 0);
        } catch {}
      }
    }

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function clearDomTimer() {
      if (domCheckTimer !== null) {
        clearTimeout(domCheckTimer);
        domCheckTimer = null;
      }
    }

    function isPausedByEnvironment() {
      if (!enabled) return true;
      if (typeof document === 'undefined') return true;
      if (document.hidden) return true;
      if (document.body && document.body.getAttribute('data-has-browser-hole') === 'true') {
        return true;
      }
      return false;
    }

    function isReducedMotionActive() {
      const mode = latestConfig && typeof latestConfig.reducedMotion === 'string'
        ? latestConfig.reducedMotion.trim().toLowerCase()
        : 'system';
      if (mode === 'on') return true;
      if (mode === 'off') return false;
      const attrOff = typeof document !== 'undefined' && document.documentElement
        && document.documentElement.getAttribute('data-ag-cs-motion') === 'off';
      return Boolean(prefersReducedMotion || attrOff);
    }

    function updateThemeFromConfig(cfg) {
      themeMeta = resolveThemeMeta(cfg);
      const modeKey = themeMeta.isLight ? 'light' : 'dark';
      const pal = getActivePalette(themeMeta);
      basePalette = clonePalette(pal[modeKey]);
      if (hostEl && typeof hostEl.setAttribute === 'function') {
        hostEl.setAttribute('data-aura-tone', themeMeta.paletteKey);
      }
    }

    function detectDomSignal() {
      if (typeof document === 'undefined') return 'idle';

      const errors = document.querySelectorAll(ERROR_SELECTOR);
      for (let i = 0; i < errors.length; i += 1) {
        if (isElementVisible(errors[i])) return 'error';
      }

      const awaiting = document.querySelectorAll(AWAITING_SELECTOR);
      for (let i = 0; i < awaiting.length; i += 1) {
        if (isElementVisible(awaiting[i])) return 'awaiting';
      }

      const streaming = document.querySelectorAll(STREAMING_SELECTOR);
      for (let i = 0; i < streaming.length; i += 1) {
        if (isElementVisible(streaming[i])) return 'streaming';
      }

      return 'idle';
    }

    function updateStateMachine(now) {
      const sig = detectDomSignal();
      let nextState = currentState;

      if (sig === 'error') {
        wasStreaming = false;
        streamingStartedAt = 0;
        completeUntil = 0;
        nextState = 'error';
      } else if (sig === 'awaiting') {
        wasStreaming = false;
        streamingStartedAt = 0;
        completeUntil = 0;
        nextState = 'awaiting';
      } else if (sig === 'streaming') {
        if (!wasStreaming || streamingStartedAt === 0) {
          streamingStartedAt = now;
        }
        wasStreaming = true;
        completeUntil = 0;
        nextState = 'streaming';
      } else {
        if (wasStreaming) {
          const streamDuration = streamingStartedAt > 0 ? Math.max(0, now - streamingStartedAt) : 0;
          wasStreaming = false;
          streamingStartedAt = 0;
          if (streamDuration >= LONG_TASK_THRESHOLD_MS) {
            completeUntil = now + LONG_TASK_COMPLETE_HOLD_MS;
            nextState = 'long-task-complete';
          } else {
            completeUntil = now + COMPLETE_HOLD_MS;
            nextState = 'complete';
          }
        } else if (
          (currentState === 'long-task-complete' || currentState === 'complete') &&
          now < completeUntil
        ) {
          nextState = currentState;
        } else {
          completeUntil = 0;
          nextState = 'idle';
        }
      }

      if (nextState !== currentState) {
        currentState = nextState;
        stateEnteredAt = now;
        transitionBoostUntil = now + 1200;
        if (hostEl && typeof hostEl.setAttribute === 'function') {
          hostEl.setAttribute('data-aura-phase', currentState);
        }
      }
      return currentState;
    }

    function computeConvReach(baseRatio) {
      const h = resolveAuraHeight(latestConfig);
      const heightFactor = lerp(0.88, 1.12, (h - 16) / 32);
      return Math.max(0.42, Math.min(0.88, scaleConvReach(baseRatio) * heightFactor));
    }

    function computeHomeReach(baseRatio) {
      const h = resolveAuraHeight(latestConfig);
      const heightFactor = lerp(0.88, 1.12, (h - 16) / 32);
      return Math.max(0.36, Math.min(0.64, baseRatio * heightFactor));
    }

    function getOpticalTargets(state, now) {
      const isConv = currentSurface === 'conv';
      const isDark = !themeMeta.isLight;
      const modeKey = isDark ? 'dark' : 'light';
      const ageSec = Math.max(0, (now - stateEnteredAt) / 1000);
      const speedScale = resolveAuraSpeedScale(latestConfig);

      const idleReach = isConv ? computeConvReach(0.23) : computeHomeReach(0.47);
      const runReach = isConv ? computeConvReach(0.265) : computeHomeReach(0.54);

      if (state === 'error') {
        return {
          strength: isDark ? 0.50 : 0.56,
          reach: isConv ? computeConvReach(0.21) : computeHomeReach(0.44),
          prism: 0.55,
          surge: ageSec < 0.7 ? -0.32 * (1 - ageSec / 0.7) : 0,
          speed: 0.82 * speedScale,
          semId: 2,
          semMix: 1,
          colors2D: ERROR_PALETTE_4[modeKey],
          orbAlpha2D: isDark ? 0.30 : 0.24,
        };
      }
      if (state === 'awaiting') {
        return {
          strength: isDark ? 0.48 : 0.54,
          reach: isConv ? computeConvReach(0.20) : computeHomeReach(0.44),
          prism: 0.62,
          surge: ageSec < 1.1 ? 0.09 * Math.sin((ageSec / 1.1) * Math.PI * 2) : 0,
          speed: 0.76 * speedScale,
          semId: 1,
          semMix: 1,
          colors2D: AWAITING_PALETTE_4[modeKey],
          orbAlpha2D: isDark ? 0.30 : 0.24,
        };
      }
      if (state === 'streaming') {
        const startPulse = ageSec < 1.15 ? 0.36 * Math.sin((ageSec / 1.15) * Math.PI) : 0;
        return {
          strength: isDark ? 0.68 : 0.72,
          reach: runReach,
          prism: 0.94,
          surge: startPulse > 0.01 ? startPulse : 0.025 * (1 + Math.sin(now * 0.0016)),
          speed: 1.45 * speedScale,
          semId: 0,
          semMix: 0,
          colors2D: basePalette,
          orbAlpha2D: isDark ? 0.40 : 0.32,
        };
      }
      if (state === 'long-task-complete') {
        const p = Math.min(1, (now - stateEnteredAt) / LONG_TASK_COMPLETE_HOLD_MS);
        const ease = 1 - Math.pow(1 - p, 2.0);
        const outP = Math.max(0, Math.min(1, (p - 0.52) / 0.48));
        const fadeOut = 1 - outP * outP * (3 - 2 * outP);
        const waveP = Math.min(1, p / 0.72);
        return {
          strength: lerp(isDark ? 0.64 : 0.68, isDark ? 0.52 : 0.56, ease),
          reach: lerp(runReach, idleReach, ease),
          prism: lerp(0.90, 0.86, ease),
          surge: waveP < 1 ? -(0.04 + 0.88 * waveP) : 0,
          speed: lerp(1.12, 0.72, ease) * speedScale,
          semId: 3,
          semMix: clamp01(fadeOut * 0.92),
          colors2D: LONG_COMPLETE_PALETTE_4[modeKey],
          orbAlpha2D: lerp(isDark ? 0.36 : 0.30, isDark ? 0.24 : 0.19, ease),
        };
      }
      if (state === 'complete') {
        const p = Math.min(1, (now - stateEnteredAt) / COMPLETE_HOLD_MS);
        const ease = 1 - Math.pow(1 - p, 2.1);
        return {
          strength: lerp(isDark ? 0.64 : 0.70, isDark ? 0.52 : 0.56, ease),
          reach: lerp(runReach, idleReach, ease),
          prism: lerp(0.92, 0.86, ease),
          surge: -0.34 * (1 - ease * 0.85),
          speed: lerp(1.35, 0.72, ease) * speedScale,
          semId: 0,
          semMix: 0,
          colors2D: basePalette,
          orbAlpha2D: isDark ? 0.32 : 0.26,
        };
      }
      return {
        strength: isDark ? 0.52 : 0.56,
        reach: idleReach,
        prism: 0.86,
        surge: 0,
        speed: 0.72 * speedScale,
        semId: 0,
        semMix: 0,
        colors2D: basePalette,
        orbAlpha2D: isDark ? 0.24 : 0.19,
      };
    }

    function readElementSize(el, fallbackW, fallbackH) {
      if (!el) return [fallbackW, fallbackH];
      try {
        const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
        const rw = r ? Math.max(0, Math.round(r.width)) : 0;
        const rh = r ? Math.max(0, Math.round(r.height)) : 0;
        if (rw > 0 && rh > 0) return [rw, rh];
      } catch {}
      const cw = el.clientWidth || 0;
      const ch = el.clientHeight || 0;
      if (cw > 0 && ch > 0) return [cw, ch];
      return [fallbackW, fallbackH];
    }

    function syncCanvasSizes() {
      if (!hostEl || !glCanvasEl) return false;
      if (isPausedByEnvironment()) return false;

      const [hostW, hostH] = readElementSize(hostEl, 0, 0);
      const [gw, gh] = readElementSize(glCanvasEl, hostW, hostH);
      if (gw <= 0 || gh <= 0) return false;

      currentDpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, MAX_DPR);

      glCssW = gw;
      glCssH = gh;
      const gpw = Math.max(1, Math.round(gw * currentDpr));
      const gph = Math.max(1, Math.round(gh * currentDpr));
      if (glCanvasEl.width !== gpw || glCanvasEl.height !== gph) {
        glCanvasEl.width = gpw;
        glCanvasEl.height = gph;
      }

      return true;
    }

    // 2D Fallback Halftone Cache (never uses per-pixel putImageData loops)
    function ensureHalftoneBuffer(w, h, dpr, isLight) {
      const key = `${w}x${h}@${dpr.toFixed(2)}:${isLight ? 'L' : 'D'}`;
      if (halftoneCanvas && halftoneKey === key) return halftoneCanvas;
      if (typeof document === 'undefined') return null;
      if (!halftoneCanvas) halftoneCanvas = document.createElement('canvas');

      halftoneCanvas.width = Math.max(1, Math.round(w * dpr));
      halftoneCanvas.height = Math.max(1, Math.round(h * dpr));
      const hctx = halftoneCanvas.getContext('2d');
      if (!hctx) return null;

      hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hctx.clearRect(0, 0, w, h);

      const stepX = currentSurface === 'conv' ? 11 : 8;
      const baseColor = isLight ? '30, 41, 59' : '240, 245, 255';
      const maxAlpha = isLight ? 0.085 : 0.125;
      const maxRise = Math.min(h * 0.64, 150);

      let y = h - 10;
      let row = 0;
      while (y >= h - maxRise) {
        const tY = (h - y) / maxRise;
        const rowStepY = lerp(stepX * 0.85, stepX * 1.45, tY);
        const xOffset = (row % 2) * (stepX * 0.5);
        const midBand = Math.sin(Math.min(1, Math.max(0, tY)) * Math.PI);
        const vertFalloff = Math.pow(midBand, 0.85);

        for (let x = xOffset + 8; x < w - 4; x += stepX) {
          const nx = (x / w - 0.5) / 0.44;
          const arcFalloff = Math.max(0, 1 - nx * nx);
          const alpha = maxAlpha * vertFalloff * Math.pow(arcFalloff, 1.15);
          if (alpha < 0.012) continue;

          const dotR = lerp(1.05, 0.6, tY);
          hctx.fillStyle = `rgba(${baseColor}, ${alpha.toFixed(4)})`;
          hctx.beginPath();
          hctx.arc(x, y, dotR, 0, Math.PI * 2);
          hctx.fill();
        }

        y -= rowStepY;
        row += 1;
      }

      halftoneKey = key;
      return halftoneCanvas;
    }

    // Smooth Canvas 2D Fallback (no bottom 1px/2px fillRect, no putImageData loop, smooth S-curve top-35% zero mask)
    function drawFallback2DHorizon(targetCtx, w, h, brightnessScale) {
      const isLight = themeMeta.isLight;
      const breath = 0.88 + 0.12 * Math.sin(flowSec * 1.15);
      const scale = typeof brightnessScale === 'number' ? brightnessScale : 1;
      const orbAlpha = Math.min(0.55, curOrbAlpha2D * scale * breath);
      const auraH = Math.max(72, h * (currentSurface === 'conv' ? 0.92 : 0.85));

      targetCtx.setTransform(1, 0, 0, 1, 0, 0);
      targetCtx.clearRect(0, 0, glCanvasEl.width, glCanvasEl.height);
      targetCtx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);

      targetCtx.save();
      targetCtx.globalCompositeOperation = isLight ? 'source-over' : 'screen';

      const clouds = [
        {
          cx: w * (0.20 + 0.055 * Math.sin(flowSec * 0.52)),
          cy: h + auraH * 0.18,
          rx: Math.max(180, w * 0.38),
          ry: auraH * 0.90,
          color: curColors2D[0],
          alpha: orbAlpha,
        },
        {
          cx: w * (0.48 + 0.065 * Math.cos(flowSec * 0.44 + 0.6)),
          cy: h + auraH * 0.22,
          rx: Math.max(210, w * 0.44),
          ry: auraH * 0.98,
          color: curColors2D[1],
          alpha: orbAlpha * 0.94,
        },
        {
          cx: w * (0.76 + 0.05 * Math.sin(flowSec * 0.60 + 2.1)),
          cy: h + auraH * 0.16,
          rx: Math.max(175, w * 0.36),
          ry: auraH * 0.86,
          color: curColors2D[2],
          alpha: orbAlpha * 0.84,
        },
        {
          cx: w * (0.61 + 0.08 * Math.cos(flowSec * 0.48 + 1.4)),
          cy: h + auraH * 0.26,
          rx: Math.max(150, w * 0.30),
          ry: auraH * 0.72,
          color: curColors2D[3],
          alpha: orbAlpha * 0.40,
        },
      ];

      for (let i = 0; i < clouds.length; i += 1) {
        const c = clouds[i];
        const scaleY = c.ry / c.rx;
        targetCtx.save();
        targetCtx.translate(c.cx, c.cy);
        targetCtx.scale(1, scaleY);
        const grad = targetCtx.createRadialGradient(0, 0, 0, 0, 0, c.rx);
        grad.addColorStop(0.0, rgbaStr(c.color, c.alpha));
        grad.addColorStop(0.22, rgbaStr(c.color, c.alpha * 0.76));
        grad.addColorStop(0.48, rgbaStr(c.color, c.alpha * 0.38));
        grad.addColorStop(0.74, rgbaStr(c.color, c.alpha * 0.12));
        grad.addColorStop(0.90, rgbaStr(c.color, c.alpha * 0.02));
        grad.addColorStop(1.0, rgbaStr(c.color, 0));
        targetCtx.fillStyle = grad;
        targetCtx.beginPath();
        targetCtx.arc(0, 0, c.rx, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();
      }
      targetCtx.restore();

      const ht = ensureHalftoneBuffer(w, h, currentDpr, isLight);
      if (ht) {
        targetCtx.save();
        targetCtx.globalAlpha = currentState === 'streaming' ? 0.95 : 0.82;
        targetCtx.drawImage(ht, 0, 0, w, h);
        targetCtx.restore();
      }

      // Multi-stop S-curve destination-in mask guaranteeing smooth top-35% zeroing
      targetCtx.save();
      targetCtx.globalCompositeOperation = 'destination-in';
      const mask = targetCtx.createLinearGradient(0, 0, 0, h);
      mask.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      mask.addColorStop(0.08, 'rgba(0, 0, 0, 0.03)');
      mask.addColorStop(0.17, 'rgba(0, 0, 0, 0.18)');
      mask.addColorStop(0.26, 'rgba(0, 0, 0, 0.52)');
      mask.addColorStop(0.35, 'rgba(0, 0, 0, 0.88)');
      mask.addColorStop(0.45, 'rgba(0, 0, 0, 1)');
      mask.addColorStop(1.0, 'rgba(0, 0, 0, 1)');
      targetCtx.fillStyle = mask;
      targetCtx.fillRect(0, 0, w, h);
      targetCtx.restore();
    }

    function drawFrame(dtSeconds, now) {
      const brightness = resolveAuraBrightness(latestConfig);
      if (brightness <= 0) {
        clearRenderedCanvas();
        return;
      }
      if (!syncCanvasSizes()) return;

      const brightnessScale = 0.25 + (brightness / 100) * 1.15;
      const targets = getOpticalTargets(currentState, now);
      const reduced = isReducedMotionActive();
      const blendFast = reduced ? 1 : 1 - Math.exp(-dtSeconds / 0.28);
      const blendSem = reduced ? 1 : 1 - Math.exp(-dtSeconds / 0.42);

      curStrength = lerp(curStrength, targets.strength, blendFast);
      curReach = lerp(curReach, targets.reach, blendFast);
      curPrism = lerp(curPrism, targets.prism, blendFast);
      curSurge = lerp(curSurge, targets.surge, blendFast);
      curSpeed = lerp(curSpeed, targets.speed, blendFast);
      curOrbAlpha2D = lerp(curOrbAlpha2D, targets.orbAlpha2D, blendFast);

      if (targets.semId > 0) holdSemId = targets.semId;
      curSemMix = lerp(curSemMix, targets.semMix, blendSem);
      if (Math.abs(targets.semMix - curSemMix) < 0.01) curSemMix = targets.semMix;

      for (let i = 0; i < 4; i += 1) {
        lerpColor(curColors2D[i], targets.colors2D[i], blendFast);
      }

      if (!reduced) {
        flowSec += dtSeconds * curSpeed;
      }

      const canGL = glRenderer && !glLost && !glRenderer.isContextLost();
      if (canGL) {
        const isDark = !themeMeta.isLight;
        const pal = getActivePalette(themeMeta);
        const modeKey = isDark ? 'dark' : 'light';
        const stops = pal[modeKey];
        const basePair = isDark ? pal.baseDark : pal.baseLight;
        const semKey = holdSemId === 3 ? 'longComplete' : holdSemId === 2 ? 'error' : 'awaiting';
        const semPair = SEMANTIC_PALETTES[semKey][modeKey];

        const breath = reduced
          ? 0.64
          : 0.52 + 0.14 * Math.sin(flowSec * 1.15) + 0.04 * Math.sin(flowSec * 2.05 + 0.9);
        const scaledStrength = Math.min(0.98, Math.max(0.05, curStrength * brightnessScale));
        const ambientScale = Math.min(1.26, 0.42 + 0.58 * brightnessScale);
        const intensity = clamp01(breath * (0.55 + 0.45 * scaledStrength) * ambientScale);
        const presence = clamp01(Math.pow(clamp01(scaledStrength), 0.78));

        glRenderer.draw({
          dpr: currentDpr,
          timeSec: 12 + flowSec,
          dark: isDark,
          intensity,
          presence,
          reach: curReach,
          prism: curPrism,
          surge: curSurge,
          speed: curSpeed,
          isConv: currentSurface === 'conv',
          isMono: themeMeta.isMono,
          prismScale: pal.prismScale,
          semId: holdSemId > 0 && curSemMix > 0.005 ? holdSemId : 0,
          semMix: curSemMix,
          baseA: normRgb(basePair[0]),
          baseB: normRgb(basePair[1]),
          c0: normRgb(stops[0]),
          c1: normRgb(stops[1]),
          c2: normRgb(stops[2]),
          c3: normRgb(stops[3]),
          surgeLead: normRgb(pal.surgeLead),
          chimeLead: normRgb(pal.chimeLead),
          hotAnchor: normRgb(pal.hotAnchor),
          semA: normRgb(semPair[0]),
          semB: normRgb(semPair[1]),
        });
      } else {
        if (!fallbackCtx && glCanvasEl && typeof glCanvasEl.getContext === 'function') {
          try { fallbackCtx = glCanvasEl.getContext('2d'); } catch { fallbackCtx = null; }
        }
        if (fallbackCtx && glCssW > 0 && glCssH > 0) {
          drawFallback2DHorizon(fallbackCtx, glCssW, glCssH, brightnessScale);
        }
      }
    }

    function hasActiveAnimationDemand(now) {
      if (currentState !== 'idle') return true;
      if (now < transitionBoostUntil) return true;
      return false;
    }

    function frameStep(ts) {
      rafId = null;
      if (!mounted || !enabled) return;

      if (isPausedByEnvironment()) {
        releaseCanvasMemory();
        return;
      }

      if (resolveAuraBrightness(latestConfig) <= 0) {
        clearRenderedCanvas();
        return;
      }

      const now = Date.now();
      updateStateMachine(now);

      const minInterval = hasActiveAnimationDemand(now) ? ACTIVE_FRAME_MS : CALM_FRAME_MS;
      if (!lastDrawTs || ts - lastDrawTs >= minInterval) {
        const dt = lastDrawTs ? Math.min(0.12, (ts - lastDrawTs) / 1000) : 0.033;
        lastDrawTs = ts;
        drawFrame(dt, now);
      }

      if (isReducedMotionActive()) {
        return;
      }

      rafId = requestAnimationFrame(frameStep);
    }

    function scheduleRender(boostMs) {
      if (!mounted || !enabled) return;
      if (isPausedByEnvironment()) {
        stopLoop();
        releaseCanvasMemory();
        return;
      }
      if (!hostEl || !hostEl.isConnected) {
        rebindHost();
      }
      if (!hostEl) return;

      if (resolveAuraBrightness(latestConfig) <= 0) {
        stopLoop();
        clearRenderedCanvas();
        return;
      }

      const now = Date.now();
      if (boostMs) {
        transitionBoostUntil = Math.max(transitionBoostUntil, now + boostMs);
      }

      if (isReducedMotionActive()) {
        stopLoop();
        drawFrame(0.033, now);
        return;
      }

      if (rafId === null) {
        lastDrawTs = 0;
        rafId = requestAnimationFrame(frameStep);
      }
    }

    function onWebGLContextLost(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      glLost = true;
      if (mounted && enabled && !isPausedByEnvironment()) {
        scheduleRender(600);
      }
    }

    function onWebGLContextRestored() {
      glLost = false;
      if (glRenderer) {
        try { glRenderer.build(); } catch { glLost = true; }
      }
      if (mounted && enabled && !isPausedByEnvironment()) {
        scheduleRender(600);
      }
    }

    function clearHost() {
      stopLoop();
      if (resizeObserver) resizeObserver.disconnect();

      if (glCanvasEl && typeof glCanvasEl.removeEventListener === 'function') {
        glCanvasEl.removeEventListener('webglcontextlost', onWebGLContextLost);
        glCanvasEl.removeEventListener('webglcontextrestored', onWebGLContextRestored);
      }
      if (glRenderer) {
        try { glRenderer.dispose(true); } catch {}
        glRenderer = null;
      }
      glLost = false;
      fallbackCtx = null;

      releaseCanvasMemory();

      if (hostEl && hostEl.parentNode) {
        hostEl.parentNode.removeChild(hostEl);
      }

      hostEl = null;
      glCanvasEl = null;

      restoreSeatPosition();
      seatEl = null;
      viewEl = null;
      currentSurface = null;
    }

    function isOwnElement(node) {
      return Boolean(
        node &&
        node.nodeType === 1 &&
        typeof node.hasAttribute === 'function' &&
        node.hasAttribute(OWN_ATTR)
      );
    }

    function isInOwnBackdropPrefix(parent, el) {
      if (!parent || !el || el.parentNode !== parent) return false;
      let node = parent.firstChild;
      while (node && node !== el) {
        if (!isOwnElement(node)) {
          return false;
        }
        node = node.nextSibling;
      }
      return node === el;
    }

    function areAllOwnNodes(nodeList) {
      if (!nodeList || nodeList.length === 0) return true;
      for (let i = 0; i < nodeList.length; i += 1) {
        if (!isOwnElement(nodeList[i])) {
          return false;
        }
      }
      return true;
    }

    function applyHostInlineLayout(el, surface) {
      if (!el || !el.style) return;
      const brightness = resolveAuraBrightness(latestConfig);
      const convHeight = resolveAuraHeight(latestConfig);
      const homeHeight = getHomeGlHeightPercent(convHeight);
      el.style.position = 'absolute';
      el.style.inset = 'auto 0 0 0';
      el.style.height = surface === 'home' ? `${homeHeight}%` : `${convHeight}%`;
      el.style.pointerEvents = 'none';
      el.style.zIndex = '0';
      el.style.overflow = 'hidden';
      el.style.background = 'transparent';
      el.style.backgroundImage = 'none';
      el.style.opacity = brightness <= 0 ? '0' : '1';
    }

    function rebindHost() {
      if (!mounted || !enabled) return;
      const target = findTargetSurface(resolveAuraScope(latestConfig));
      if (!target) {
        if (hostEl) clearHost();
        return;
      }

      const nextSeatEl = target.surface === 'conv' ? (target.el.parentElement || target.el) : target.el;

      if (
        target.el === viewEl &&
        nextSeatEl === seatEl &&
        target.surface === currentSurface &&
        hostEl &&
        hostEl.parentNode === nextSeatEl
      ) {
        if (!isInOwnBackdropPrefix(nextSeatEl, hostEl)) {
          nextSeatEl.insertBefore(hostEl, nextSeatEl.firstChild || null);
        }
        if (currentSurface === 'conv' && typeof nextSeatEl.setAttribute === 'function') {
          if (nextSeatEl.getAttribute(SEAT_ATTR) !== '1') {
            nextSeatEl.setAttribute(SEAT_ATTR, '1');
          }
        }
        hostEl.setAttribute('data-aura-tone', themeMeta.paletteKey);
        applyHostInlineLayout(hostEl, currentSurface);
        return;
      }

      clearHost();

      viewEl = target.el;
      seatEl = nextSeatEl;
      currentSurface = target.surface;

      if (currentSurface === 'conv' && typeof seatEl.setAttribute === 'function') {
        seatEl.setAttribute(SEAT_ATTR, '1');
      }

      try {
        const cs = window.getComputedStyle(seatEl);
        if (cs && cs.position === 'static') {
          savedPosition = {
            touched: true,
            value: seatEl.style.getPropertyValue('position'),
            priority: seatEl.style.getPropertyPriority('position'),
          };
          seatEl.style.setProperty('position', 'relative');
        }
      } catch {}

      hostEl = document.createElement('div');
      hostEl.className = HOST_CLASS;
      hostEl.setAttribute('data-aura-surface', currentSurface);
      hostEl.setAttribute('data-aura-phase', currentState);
      hostEl.setAttribute('data-aura-tone', themeMeta.paletteKey);
      hostEl.setAttribute(OWN_ATTR, '1');
      hostEl.setAttribute('aria-hidden', 'true');
      applyHostInlineLayout(hostEl, currentSurface);

      glCanvasEl = document.createElement('canvas');
      glCanvasEl.setAttribute(OWN_ATTR, '1');
      if (glCanvasEl.style) {
        glCanvasEl.style.position = 'absolute';
        glCanvasEl.style.inset = '0';
        glCanvasEl.style.width = '100%';
        glCanvasEl.style.height = '100%';
      }
      hostEl.appendChild(glCanvasEl);

      if (typeof glCanvasEl.addEventListener === 'function') {
        glCanvasEl.addEventListener('webglcontextlost', onWebGLContextLost);
        glCanvasEl.addEventListener('webglcontextrestored', onWebGLContextRestored);
      }

      glRenderer = createHorizonGLRenderer(glCanvasEl);
      if (!glRenderer) {
        try { fallbackCtx = typeof glCanvasEl.getContext === 'function' ? glCanvasEl.getContext('2d') : null; } catch { fallbackCtx = null; }
      }

      // Snap reach immediately on surface change so initial frame matches surface height ratio
      curReach = currentSurface === 'conv' ? computeConvReach(0.23) : computeHomeReach(0.47);

      // Insert as first child of seatEl so z-index: 0 renders behind content cleanly
      seatEl.insertBefore(hostEl, seatEl.firstChild || null);

      if (typeof ResizeObserver !== 'undefined') {
        if (!resizeObserver) {
          resizeObserver = new ResizeObserver(() => {
            scheduleRender(600);
          });
        }
        resizeObserver.observe(hostEl);
      }

      scheduleRender(900);
    }

    function runDebouncedDomCheck() {
      if (!mounted || !enabled) return;
      if (isPausedByEnvironment()) return;
      rebindHost();
      const prevState = currentState;
      updateStateMachine(Date.now());
      if (currentState !== prevState) {
        scheduleRender(1200);
      }
    }

    function queueDomCheck() {
      if (!mounted || !enabled) return;
      clearDomTimer();
      domCheckTimer = setTimeout(() => {
        domCheckTimer = null;
        runDebouncedDomCheck();
      }, DOM_DEBOUNCE_MS);
    }

    function handleEnvironmentChange() {
      if (!mounted || !enabled) return;
      updateThemeFromConfig(latestConfig);
      if (isPausedByEnvironment()) {
        stopLoop();
        releaseCanvasMemory();
      } else {
        rebindHost();
        scheduleRender(900);
      }
    }

    function handleResize() {
      if (!mounted || !enabled) return;
      scheduleRender(600);
    }

    function handleReducedMotionChange(e) {
      prefersReducedMotion = Boolean(e && e.matches);
      if (mounted && enabled) {
        scheduleRender(600);
      }
    }

    function activate() {
      if (typeof document === 'undefined' || activated) return;
      activated = true;
      ensureStyles();
      updateThemeFromConfig(latestConfig);

      const now = Date.now();
      stateEnteredAt = now;
      updateStateMachine(now);
      const initTargets = getOpticalTargets(currentState, now);
      curStrength = initTargets.strength;
      curReach = initTargets.reach;
      curPrism = initTargets.prism;
      curSurge = 0;
      curSpeed = initTargets.speed;
      curSemMix = initTargets.semMix;
      holdSemId = initTargets.semId;
      curOrbAlpha2D = initTargets.orbAlpha2D;
      for (let i = 0; i < 4; i += 1) {
        curColors2D[i][0] = initTargets.colors2D[i][0];
        curColors2D[i][1] = initTargets.colors2D[i][1];
        curColors2D[i][2] = initTargets.colors2D[i][2];
      }

      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        try {
          reducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
          prefersReducedMotion = Boolean(reducedMotionMql && reducedMotionMql.matches);
          if (reducedMotionMql) {
            if (typeof reducedMotionMql.addEventListener === 'function') {
              reducedMotionMql.addEventListener('change', handleReducedMotionChange);
            } else if (typeof reducedMotionMql.addListener === 'function') {
              reducedMotionMql.addListener(handleReducedMotionChange);
            }
          }
        } catch {}
      }

      if (!domObserver && typeof MutationObserver !== 'undefined') {
        domObserver = new MutationObserver((mutations) => {
          for (let i = 0; i < mutations.length; i += 1) {
            const m = mutations[i];
            if (isOwnElement(m.target)) {
              continue;
            }
            if (m.type === 'childList' && areAllOwnNodes(m.addedNodes) && areAllOwnNodes(m.removedNodes)) {
              continue;
            }
            queueDomCheck();
            break;
          }
        });
        domObserver.observe(document.body || document.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['style', 'class', 'hidden', 'aria-hidden', 'data-error', 'data-op-thought-state', 'data-state'],
        });
      }

      if (!rootAttrObserver && typeof MutationObserver !== 'undefined') {
        rootAttrObserver = new MutationObserver(() => {
          handleEnvironmentChange();
        });
        rootAttrObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['style', 'class', 'data-guise-theme', 'data-guise-accent', 'data-theme', 'data-ag-cs-motion'],
        });
        if (document.body) {
          rootAttrObserver.observe(document.body, {
            attributes: true,
            attributeFilter: ['data-has-browser-hole', 'class', 'style'],
          });
        }
      }

      document.addEventListener('visibilitychange', handleEnvironmentChange);
      if (typeof window !== 'undefined') {
        window.addEventListener('resize', handleResize);
      }

      rebindHost();
      if (isPausedByEnvironment()) {
        stopLoop();
        releaseCanvasMemory();
      } else {
        scheduleRender(900);
      }
    }

    function deactivate() {
      activated = false;
      stopLoop();
      clearDomTimer();
      if (domObserver) {
        domObserver.disconnect();
        domObserver = null;
      }
      if (rootAttrObserver) {
        rootAttrObserver.disconnect();
        rootAttrObserver = null;
      }
      if (reducedMotionMql) {
        try {
          if (typeof reducedMotionMql.removeEventListener === 'function') {
            reducedMotionMql.removeEventListener('change', handleReducedMotionChange);
          } else if (typeof reducedMotionMql.removeListener === 'function') {
            reducedMotionMql.removeListener(handleReducedMotionChange);
          }
        } catch {}
        reducedMotionMql = null;
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleEnvironmentChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', handleResize);
      }
      clearHost();
      removeStyles();
      currentState = 'idle';
      wasStreaming = false;
      streamingStartedAt = 0;
      completeUntil = 0;
    }

    function applyConfig(cfg) {
      const fromGetter = getConfig();
      const baseFallback = fromGetter && typeof fromGetter === 'object' ? fromGetter : {};
      const incoming = cfg && typeof cfg === 'object' ? cfg : {};
      latestConfig = Object.assign({}, baseFallback, latestConfig, incoming);
      enabled = Boolean(latestConfig.bottomAura === true);

      if (!mounted) return;
      if (!enabled) {
        deactivate();
        return;
      }

      updateThemeFromConfig(latestConfig);
      if (!activated) {
        activate();
      } else if (isPausedByEnvironment()) {
        stopLoop();
        releaseCanvasMemory();
      } else {
        rebindHost();
        scheduleRender(900);
      }
    }

    return {
      mount(config) {
        if (mounted) return;
        mounted = true;
        applyConfig(config !== undefined ? config : getConfig());
      },
      update(config) {
        applyConfig(config !== undefined ? config : getConfig());
      },
      destroy() {
        if (!mounted) return;
        mounted = false;
        enabled = false;
        deactivate();
      },
    };
  };
})(typeof __modules !== 'undefined' ? __modules : {});

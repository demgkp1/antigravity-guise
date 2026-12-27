(function(exports) {
  'use strict';

  var HOST_CLASS = 'agy-guise-bg-host';
  var OWN_ATTR = 'data-agy-guise-own';

  var QUALITY_MAP = {
    low: { scale: 0.5, maxDpr: 1.25 },
    balanced: { scale: 0.75, maxDpr: 1.75 },
    high: { scale: 1.0, maxDpr: 2.0 }
  };

  var SPEED_MAP = {
    calm: { fps: 24, speed: 0.45 },
    normal: { fps: 36, speed: 1.0 },
    vivid: { fps: 60, speed: 1.75 }
  };

  var VERTEX_SRC = [
    '#version 300 es',
    'precision highp float;',
    'layout(location = 0) in vec2 aPos;',
    'out vec2 vUv;',
    'void main() {',
    '  vUv = aPos * 0.5 + 0.5;',
    '  gl_Position = vec4(aPos, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FRAG_HEADER = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv;',
    'out vec4 fragColor;',
    'uniform float uTime;',
    'uniform vec2 uResolution;',
    'uniform float uDpr;',
    'uniform float uDark;',
    'uniform vec3 uBg;',
    'uniform vec3 uC1;',
    'uniform vec3 uC2;',
    'uniform vec3 uC3;',
    'uniform vec3 uC4;',
    'uniform float uStrength;',
    '',
    'float hash21(vec2 p) {',
    '  p = fract(p * vec2(123.34, 456.21));',
    '  p += dot(p, p + 45.32);',
    '  return fract(p.x * p.y);',
    '}',
    '',
    'float vnoise(vec2 p) {',
    '  vec2 i = floor(p);',
    '  vec2 f = fract(p);',
    '  vec2 u = f * f * (3.0 - 2.0 * f);',
    '  float a = hash21(i);',
    '  float b = hash21(i + vec2(1.0, 0.0));',
    '  float c = hash21(i + vec2(0.0, 1.0));',
    '  float d = hash21(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
    '}',
    '',
    'float fbm4(vec2 p) {',
    '  float val = 0.0;',
    '  float amp = 0.5;',
    '  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);',
    '  for (int i = 0; i < 4; i++) {',
    '    val += amp * vnoise(p);',
    '    p = rot * p * 2.02 + vec2(1.7, 9.2);',
    '    amp *= 0.5;',
    '  }',
    '  return val;',
    '}',
    '',
    'mat2 rot2(float a) {',
    '  float c = cos(a);',
    '  float s = sin(a);',
    '  return mat2(c, -s, s, c);',
    '}',
    '',
    'float fbm6(vec2 p) {',
    '  float val = 0.0;',
    '  float amp = 0.5;',
    '  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);',
    '  for (int i = 0; i < 6; i++) {',
    '    val += amp * vnoise(p);',
    '    p = rot * p * 2.03 + vec2(2.3, 7.1);',
    '    amp *= 0.5;',
    '  }',
    '  return val;',
    '}',
    '',
    'vec3 outTonemap(vec3 linCol) {',
    '  vec3 x = max(linCol, vec3(0.0));',
    '  vec3 mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);',
    '  return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));',
    '}'
  ].join('\n');

  var DEFAULT_SHADER = 'eclipse';

  var SHADER_BODIES = {
    washi: [
      'float washiGoldFleck(vec2 uv, float scale, float seed) {',
      '  vec2 gv = fract(uv * scale) - 0.5;',
      '  vec2 id = floor(uv * scale);',
      '  float r1 = hash21(id + seed);',
      '  float r2 = hash21(id * 1.91 + seed + 7.3);',
      '  if (r1 < 0.935) return 0.0;',
      '  vec2 off = vec2(r1 - 0.965, r2 - 0.5) * 0.70;',
      '  vec2 d = gv - off;',
      '  float ang = r2 * 6.2831;',
      '  vec2 rd = rot2(ang) * d;',
      '  float flake = smoothstep(0.095, 0.018, length(rd * vec2(1.0, 2.1)));',
      '  float sheen = 0.72 + 0.28 * sin(uTime * 0.55 + r2 * 19.0);',
      '  return flake * sheen;',
      '}',
      '',
      'void main() {',
      '  vec2 res = max(uResolution, vec2(1.0));',
      '  float aspect = res.x / res.y;',
      '  vec2 uv = vUv;',
      '  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);',
      '  float t = uTime * 0.14;',
      '  if (uDark > 0.5) {',
      '    float fiber = vnoise(p * 165.0) * 0.5 + vnoise(vec2(p.x * 230.0, p.y * 42.0)) * 0.25 + vnoise(vec2(p.x * 38.0, p.y * 195.0)) * 0.25;',
      '    float bamboo = 0.5 + 0.5 * sin(uv.y * res.y * 0.36 + vnoise(p * 14.0) * 1.1);',
      '    vec3 deepInk = mix(uBg * 0.85, vec3(0.085, 0.088, 0.105), 0.5);',
      '    vec3 upperInk = vec3(0.165, 0.172, 0.205);',
      '    vec3 mistGold = mix(vec3(0.29, 0.255, 0.215), uC2 * 0.42, 0.32);',
      '    vec3 skyPaper = mix(deepInk, upperInk, smoothstep(0.18, 0.96, uv.y));',
      '    float moonGlow = exp(-length((uv - vec2(0.76, 0.74)) * vec2(aspect * 0.85, 1.05)) * 2.1);',
      '    skyPaper += mix(vec3(0.14, 0.125, 0.105), uC2 * 0.22, 0.45) * moonGlow * 0.85;',
      '    skyPaper *= 0.965 + 0.065 * (fiber - 0.5) - 0.006 * bamboo;',
      '    float drift = t * 0.16;',
      '    float upperCloud = smoothstep(0.36, 0.80, fbm4(vec2(p.x * 1.15 - drift, uv.y * 3.1 + 1.2)));',
      '    vec3 sceneCol = mix(skyPaper, mistGold + vec3(0.04, 0.045, 0.055), upperCloud * smoothstep(0.32, 0.82, uv.y) * 0.42);',
      '    float hy = 0.24;',
      '    for (int i = 0; i < 4; i++) {',
      '      float fi = float(i);',
      '      float freq = 1.05 + fi * 0.40;',
      '      float baseH = hy + 0.40 - fi * 0.088;',
      '      float amp = 0.145 - fi * 0.020;',
      '      float ridge = baseH + (fbm6(vec2(p.x * freq + fi * 3.9 + 0.6, 1.4 + fi * 2.2)) - 0.48) * amp;',
      '      float ridgeR = baseH + (fbm6(vec2((p.x + 0.018) * freq + fi * 3.9 + 0.6, 1.4 + fi * 2.2)) - 0.48) * amp;',
      '      float slopeLit = clamp((ridgeR - ridge) * 18.0 + 0.42, 0.0, 1.0);',
      '      float inMtn = 1.0 - smoothstep(ridge - 0.006, ridge + 0.008, uv.y);',
      '      float valleyMist = smoothstep(ridge - 0.17, ridge - 0.01, uv.y);',
      '      float washTex = 0.86 + 0.24 * fbm4(vec2(p.x * 3.6 + fi * 1.7, uv.y * 7.2));',
      '      vec3 bodyCol = mix(vec3(0.21, 0.22, 0.26), vec3(0.075, 0.078, 0.092), fi / 3.0);',
      '      vec3 footMist = mix(vec3(0.28, 0.265, 0.245), vec3(0.14, 0.138, 0.155), fi / 3.0);',
      '      vec3 mtnCol = mix(footMist, bodyCol * washTex, clamp(valleyMist, 0.0, 1.0));',
      '      sceneCol = mix(sceneCol, mtnCol, inMtn * (0.86 + fi * 0.04));',
      '      float rimBand = exp(-abs(uv.y - ridge) * (62.0 + fi * 16.0));',
      '      float goldBreak = smoothstep(0.32, 0.74, fbm4(vec2(p.x * 3.2 + fi * 5.1, fi * 2.3)));',
      '      vec3 goldInk = mix(vec3(0.86, 0.68, 0.36), uC2, 0.45);',
      '      sceneCol += goldInk * rimBand * (0.20 + 0.55 * slopeLit) * (0.45 + 0.55 * goldBreak) * (0.58 - fi * 0.08);',
      '    }',
      '    float mistRibbon = smoothstep(0.42, 0.78, fbm4(vec2(p.x * 1.25 - drift * 1.3, uv.y * 4.8 + 2.8)));',
      '    float mistBandMask = mistRibbon * exp(-pow((uv.y - 0.32) / 0.16, 2.0));',
      '    sceneCol = mix(sceneCol, mix(vec3(0.26, 0.24, 0.22), uC2 * 0.58, 0.26), mistBandMask * 0.46);',
      '    float cinnabarHaze = exp(-length((uv - vec2(0.18, 0.24)) * vec2(aspect * 0.9, 1.3)) * 2.4);',
      '    sceneCol += uC1 * cinnabarHaze * 0.085;',
      '    float flecks = washiGoldFleck(p, 11.0, 3.1) * 0.65 + washiGoldFleck(p, 21.0, 14.7) * 0.45;',
      '    sceneCol += mix(vec3(0.95, 0.78, 0.44), uC2, 0.35) * flecks * 0.30;',
      '    float vig = smoothstep(1.32, 0.26, length(p));',
      '    sceneCol *= 0.86 + 0.14 * vig;',
      '    float amt = 0.48 + 0.52 * uStrength;',
      '    fragColor = vec4(mix(uBg, clamp(sceneCol, 0.0, 1.0), amt), 1.0);',
      '  } else {',
      '    float fiber = vnoise(p * 185.0) * 0.5 + vnoise(vec2(p.x * 260.0, p.y * 44.0)) * 0.25 + vnoise(vec2(p.x * 40.0, p.y * 230.0)) * 0.25;',
      '    float bamboo = 0.5 + 0.5 * sin(uv.y * res.y * 0.42 + vnoise(p * 18.0) * 1.2);',
      '    vec3 paperCol = uBg * (0.965 + 0.055 * (fiber - 0.5) - 0.015 * bamboo);',
      '    float hy = 0.36;',
      '    bool isWater = uv.y < hy;',
      '    float sampleY = isWater ? hy + (hy - uv.y) * 1.04 : uv.y;',
      '    float waterDist = isWater ? (hy - uv.y) : 0.0;',
      '    float rip = isWater ? sin(waterDist * 110.0 + t * 5.2 + fbm4(vec2(p.x * 6.0, waterDist * 24.0)) * 3.0) * 0.012 * (0.3 + waterDist * 2.2) : 0.0;',
      '    float sx = p.x + rip;',
      '    vec3 sceneCol = paperCol;',
      '    for (int i = 0; i < 4; i++) {',
      '      float fi = float(i);',
      '      float freq = 1.15 + fi * 0.42;',
      '      float baseH = hy + 0.28 - fi * 0.055;',
      '      float amp = 0.14 - fi * 0.018;',
      '      float ridge = baseH + (fbm6(vec2(sx * freq + fi * 3.7, 1.2 + fi * 2.1)) - 0.48) * amp;',
      '      float inMtn = 1.0 - smoothstep(ridge - 0.005, ridge + 0.005, sampleY);',
      '      float mistFade = smoothstep(hy - 0.01, ridge, sampleY);',
      '      float inkGrad = mix(0.22, 0.88, mistFade);',
      '      float washTex = 0.85 + 0.25 * fbm4(vec2(sx * 4.5 + fi, sampleY * 8.0));',
      '      vec3 layerTint = mix(vec3(0.30, 0.29, 0.28), uC3, 0.30);',
      '      if (i == 0) layerTint = mix(uBg, uC3, 0.34);',
      '      else if (i == 1) layerTint = mix(uBg, uC3, 0.56);',
      '      else if (i == 2) layerTint = mix(vec3(0.24, 0.26, 0.28), uC3, 0.35);',
      '      vec3 mCol = mix(paperCol, layerTint, clamp(inkGrad * washTex, 0.0, 0.80));',
      '      sceneCol = mix(sceneCol, mCol, inMtn);',
      '    }',
      '    float cloudA = smoothstep(0.46, 0.78, fbm4(vec2(sx * 1.45 - t * 0.42, (sampleY - hy) * 5.8 + 1.4)));',
      '    float cloudMask = cloudA * smoothstep(hy - 0.02, hy + 0.14, sampleY) * (1.0 - smoothstep(0.68, 0.92, sampleY));',
      '    sceneCol = mix(sceneCol, mix(paperCol, vec3(0.99, 0.97, 0.93), 0.75), cloudMask * 0.65);',
      '    if (isWater) {',
      '      float waterFade = smoothstep(0.0, 0.34, waterDist);',
      '      sceneCol = mix(sceneCol, paperCol * vec3(0.95, 0.94, 0.91), 0.34 + 0.48 * waterFade);',
      '      float shimmer = exp(-abs(sin(waterDist * 85.0 + t * 3.6 + p.x * 5.0)) * 6.0) * 0.05;',
      '      sceneCol += vec3(0.95, 0.88, 0.74) * shimmer * (1.0 - waterFade);',
      '    }',
      '    float amt = 0.38 + 0.62 * uStrength;',
      '    fragColor = vec4(mix(uBg, sceneCol, amt), 1.0);',
      '  }',
      '}'
    ].join('\n'),

    eclipse: [
      'vec3 sampleEclipseDawnSky(vec2 sp, float sy, float hy, float t, vec3 c1, vec3 c2, vec3 c3, vec3 c4) {',
      '  float hNorm = clamp((sy - hy) / max(1.0 - hy, 0.01), 0.0, 1.0);',
      '  vec3 stop0 = mix(vec3(0.97, 0.80, 0.72), c4, 0.30);',
      '  vec3 stop1 = vec3(0.95, 0.83, 0.87);',
      '  vec3 stop2 = mix(c3, vec3(0.79, 0.76, 0.90), 0.52);',
      '  vec3 stop3 = mix(c2, vec3(0.56, 0.67, 0.82), 0.32);',
      '  vec3 stop4 = mix(c1, vec3(0.24, 0.48, 0.58), 0.38);',
      '  vec3 sky = mix(stop0, stop1, smoothstep(0.0, 0.19, hNorm));',
      '  sky = mix(sky, stop2, smoothstep(0.19, 0.44, hNorm));',
      '  sky = mix(sky, stop3, smoothstep(0.44, 0.74, hNorm));',
      '  sky = mix(sky, stop4, smoothstep(0.74, 1.0, hNorm));',
      '  vec2 sunPos = vec2(0.16 * (uResolution.x / max(uResolution.y, 1.0)), hy + 0.105);',
      '  float sunDist = length(vec2(sp.x, sy) - sunPos);',
      '  float sunHalo = exp(-sunDist * 3.8) * 0.34 + exp(-sunDist * 13.0) * 0.40 + smoothstep(0.048, 0.012, sunDist) * 0.24;',
      '  sky += vec3(1.0, 0.90, 0.78) * sunHalo;',
      '  float cNoise = fbm6(vec2(sp.x * 1.45 - t * 0.14, hNorm * 4.8 + 2.1));',
      '  float cMask = smoothstep(0.44, 0.76, cNoise) * smoothstep(0.05, 0.26, hNorm) * (1.0 - smoothstep(0.64, 0.96, hNorm));',
      '  vec3 cloudCol = mix(vec3(0.99, 0.87, 0.84), vec3(0.90, 0.85, 0.94), smoothstep(0.16, 0.56, hNorm));',
      '  cloudCol += vec3(0.98, 0.82, 0.68) * exp(-sunDist * 3.0) * 0.26;',
      '  sky = mix(sky, cloudCol, cMask * 0.56);',
      '  float m1 = hy + 0.042 * fbm4(vec2(sp.x * 2.2 + 1.1, 0.5));',
      '  float m2 = hy + 0.025 * fbm4(vec2(sp.x * 3.6 + 4.8, 1.7));',
      '  float m3 = hy + 0.014 * fbm4(vec2(sp.x * 5.2 + 8.3, 2.9));',
      '  sky = mix(sky, vec3(0.58, 0.53, 0.67), 1.0 - smoothstep(m1 - 0.003, m1 + 0.003, sy));',
      '  sky = mix(sky, vec3(0.43, 0.40, 0.54), 1.0 - smoothstep(m2 - 0.002, m2 + 0.002, sy));',
      '  sky = mix(sky, vec3(0.30, 0.29, 0.42), 1.0 - smoothstep(m3 - 0.002, m3 + 0.002, sy));',
      '  return clamp(sky, 0.0, 1.0);',
      '}',
      '',
      'float eclipseStarLayer(vec2 uv, float scale, float seed, out float hVal) {',
      '  vec2 gv = fract(uv * scale) - 0.5;',
      '  vec2 id = floor(uv * scale);',
      '  float rnd = hash21(id + seed);',
      '  hVal = hash21(id * 1.73 + seed + 9.1);',
      '  if (rnd < 0.79) return 0.0;',
      '  vec2 off = vec2(rnd - 0.895, hVal - 0.5) * 0.74;',
      '  float d = length(gv - off);',
      '  float tw = 0.76 + 0.24 * sin(uTime * 1.1 + hVal * 24.0);',
      '  float radius = 0.045 + 0.035 * fract(hVal * 11.3);',
      '  return smoothstep(radius, 0.0, d) * tw;',
      '}',
      '',
      'void main() {',
      '  vec2 res = max(uResolution, vec2(1.0));',
      '  float aspect = res.x / res.y;',
      '  vec2 uv = vUv;',
      '  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);',
      '  float t = uTime * 0.14;',
      '  if (uDark > 0.5) {',
      '    vec3 bgLin = pow(max(uBg, vec3(0.001)), vec3(2.2));',
      '    vec3 c1Lin = pow(max(uC1, vec3(0.01)), vec3(2.2));',
      '    vec3 c2Lin = pow(max(uC2, vec3(0.01)), vec3(2.2));',
      '    vec3 c3Lin = pow(max(uC3, vec3(0.01)), vec3(2.2));',
      '    vec3 spaceGrad = mix(bgLin * 0.78, bgLin * 1.35 + c3Lin * 0.032, smoothstep(0.0, 1.0, uv.y));',
      '    vec3 lin = spaceGrad;',
      '    vec2 mp = rot2(-0.46) * (p + vec2(0.12, -0.04));',
      '    float bandMask = exp(-mp.y * mp.y * 4.6);',
      '    float dust = fbm6(mp * vec2(1.35, 2.7) + vec2(t * 0.06, 0.0));',
      '    float rift = smoothstep(0.42, 0.74, fbm6(mp * vec2(2.4, 5.2) + 6.4));',
      '    vec3 mwCol = mix(c3Lin * 0.22, mix(c3Lin * 0.18, c2Lin * 0.14, 0.45), smoothstep(0.28, 0.78, dust));',
      '    lin += mwCol * bandMask * pow(dust, 1.45) * (1.0 - rift * 0.76);',
      '    float h1 = 0.0; float h2 = 0.0; float h3 = 0.0;',
      '    float s1 = eclipseStarLayer(p + vec2(t * 0.006, 0.0), 28.0, 1.7, h1);',
      '    float s2 = eclipseStarLayer(p + vec2(t * 0.010, 0.0), 48.0, 5.3, h2);',
      '    float s3 = eclipseStarLayer(p + vec2(t * 0.004, 0.0), 15.0, 11.9, h3);',
      '    vec3 st1 = mix(c3Lin * 1.15, vec3(0.95, 0.97, 1.0), h1);',
      '    vec3 st2 = mix(c2Lin * 0.95, vec3(0.94, 0.95, 0.98), h2);',
      '    vec3 st3 = mix(vec3(0.92, 0.95, 1.0), c2Lin * 1.15, h3 * 0.55);',
      '    lin += st1 * s1 * 0.95 + st2 * s2 * 0.65 + st3 * s3 * 1.15;',
      '    vec2 pc = vec2(0.26 * aspect, 0.02);',
      '    float pr = 0.165;',
      '    vec2 dp = p - pc;',
      '    float pd = length(dp);',
      '    float moonMask = 1.0 - smoothstep(pr - 0.003, pr + 0.003, pd);',
      '    vec2 dir = normalize(dp + vec2(0.0001));',
      '    vec2 sunDir = normalize(vec2(-0.70, 0.71));',
      '    float crescent = pow(clamp(dot(dir, sunDir) * 0.5 + 0.5, 0.0, 1.0), 2.8);',
      '    vec2 ep = rot2(-0.34) * dp;',
      '    float eqStretch = 1.0 + 0.75 * exp(-abs(ep.y) / max(abs(ep.x) * 0.62 + 0.08, 0.06));',
      '    float ang = atan(dp.y, dp.x);',
      '    float rayNoise = fbm4(vec2(cos(ang) * 2.4 + t * 0.12, sin(ang) * 2.4 - t * 0.08));',
      '    float fineRays = 0.72 + 0.28 * fbm4(vec2(cos(ang) * 6.5, sin(ang) * 6.5 + pd * 4.5 - t * 0.18));',
      '    float radialOut = max(pd - pr, 0.0);',
      '    float innerRim = exp(-radialOut * 78.0) * (0.48 + 1.55 * crescent);',
      '    float midCorona = exp(-radialOut * (15.5 / eqStretch)) * (0.36 + 0.64 * rayNoise) * fineRays;',
      '    float outerCorona = exp(-radialOut * (4.8 / eqStretch)) * (0.26 + 0.44 * rayNoise);',
      '    float diamondPos = pow(clamp(dot(dir, sunDir), 0.0, 1.0), 26.0);',
      '    float diamondGlint = (exp(-radialOut * 28.0) * diamondPos * 2.4 + exp(-radialOut * 9.0) * pow(clamp(dot(dir, sunDir), 0.0, 1.0), 10.0) * 0.42) * 0.65;',
      '    vec3 pearlGold = mix(c2Lin * 1.15, vec3(1.0, 0.94, 0.80), 0.55);',
      '    vec3 amberCorona = mix(c1Lin * 0.85, c2Lin * 0.75, 0.5);',
      '    vec3 coolHalo = mix(c3Lin * 0.32, vec3(0.18, 0.28, 0.46), 0.45);',
      '    vec3 eclipseLight = pearlGold * (innerRim * 1.45 + diamondGlint) + amberCorona * (midCorona * 0.68) + coolHalo * (outerCorona * 0.62);',
      '    lin += eclipseLight * (1.0 - moonMask);',
      '    vec3 moonDisc = bgLin * 0.22 + c3Lin * 0.014 * (1.0 - smoothstep(0.0, pr, pd)) + pearlGold * 0.09 * crescent * exp(-(pr - pd) * 42.0);',
      '    lin = mix(lin, moonDisc, moonMask);',
      '    vec3 mapped = outTonemap(lin);',
      '    float amt = 0.42 + 0.58 * uStrength;',
      '    fragColor = vec4(mix(uBg, mapped, amt), 1.0);',
      '  } else {',
      '    float hy = 0.34;',
      '    vec3 skyCol = uBg;',
      '    if (uv.y >= hy) {',
      '      skyCol = sampleEclipseDawnSky(p, uv.y, hy, t, uC1, uC2, uC3, uC4);',
      '    } else {',
      '      float wd = hy - uv.y;',
      '      float ry = hy + wd;',
      '      float rip = (fbm4(vec2(p.x * 9.5, wd * 32.0 - t * 1.2)) - 0.5) * 0.011 * (0.20 + wd * 2.1);',
      '      float rx = p.x + rip + sin(wd * 88.0 - t * 3.2) * 0.0028;',
      '      vec3 refl = sampleEclipseDawnSky(vec2(rx, p.y), ry, hy, t, uC1, uC2, uC3, uC4);',
      '      refl = mix(refl, vec3(0.95, 0.90, 0.94), 0.16 + 0.24 * smoothstep(0.0, 0.34, wd));',
      '      float waterLine = exp(-abs(sin(wd * 92.0 + t * 2.4 + fbm4(vec2(p.x * 5.0, wd * 18.0)) * 2.2)) * 8.0);',
      '      refl += vec3(0.99, 0.94, 0.92) * waterLine * 0.045 * (1.0 - smoothstep(0.02, 0.32, wd));',
      '      float sunX = 0.16 * aspect;',
      '      float pillar = exp(-abs(p.x - sunX) * (9.5 + wd * 20.0));',
      '      float glint = pow(smoothstep(0.32, 0.86, fbm4(vec2(p.x * 26.0, wd * 74.0 - t * 2.4))), 2.2);',
      '      refl += vec3(1.0, 0.90, 0.78) * pillar * (0.16 + 0.42 * glint);',
      '      skyCol = clamp(refl, 0.0, 1.0);',
      '    }',
    '    float amt = 0.38 + 0.62 * uStrength;',
    '    fragColor = vec4(mix(uBg, skyCol, amt), 1.0);',
    '  }',
    '}'
  ].join('\n'),

    impasto: [
      'uniform sampler2D uTex0;',
      'uniform sampler2D uTex1;',
      'uniform vec2 uTexel;',
      '',
      'void main() {',
      '  vec2 res = max(uResolution, vec2(1.0));',
      '  float viewAspect = res.x / res.y;',
      '  float texAspect = 16.0 / 9.0;',
      '  vec2 uv = vUv;',
      '  if (viewAspect > texAspect) {',
      '    float s = texAspect / viewAspect;',
      '    uv.y = (uv.y - 0.5) * s + 0.5;',
      '  } else {',
      '    float s = viewAspect / texAspect;',
      '    uv.x = (uv.x - 0.5) * s + 0.5;',
      '  }',
      '  vec3 paint = texture(uTex0, uv).rgb;',
      '  float hC = texture(uTex1, uv).r;',
      '  float hL = texture(uTex1, uv - vec2(uTexel.x, 0.0)).r;',
      '  float hR = texture(uTex1, uv + vec2(uTexel.x, 0.0)).r;',
      '  float hD = texture(uTex1, uv - vec2(0.0, uTexel.y)).r;',
      '  float hU = texture(uTex1, uv + vec2(0.0, uTexel.y)).r;',
      '  vec2 px = uv / max(uTexel, vec2(0.0001));',
      '  float weave = sin(px.x * 1.45) * sin(px.y * 1.45) * 0.04;',
      '  vec3 N = normalize(vec3((hL - hR) * 6.5 + weave, (hD - hU) * 6.5 - weave, 1.0));',
      '  float t = uTime * 0.22;',
      '  vec3 L = normalize(vec3(cos(t) * 0.58, sin(t * 0.83) * 0.42 + 0.24, 0.84));',
      '  vec3 V = vec3(0.0, 0.0, 1.0);',
      '  vec3 H = normalize(L + V);',
      '  float diff = 0.86 + 0.28 * max(dot(N, L), 0.0);',
      '  float spec = pow(max(dot(N, H), 0.0), 34.0) * (0.12 + 0.42 * hC);',
      '  vec3 warmSpec = mix(vec3(1.0, 0.96, 0.90), vec3(1.0, 0.91, 0.78), uDark);',
      '  vec3 lit = paint * diff + warmSpec * spec * mix(0.22, 0.34, uDark);',
      '  float amt = 0.38 + 0.62 * uStrength;',
      '  vec3 col = mix(uBg, clamp(lit, 0.0, 1.0), amt);',
      '  fragColor = vec4(col, 1.0);',
      '}'
    ].join('\n'),

    starvault: [
      'float svStar(vec2 uv, float scale, float seed, out float h) {',
      '  vec2 gv = fract(uv * scale) - 0.5;',
      '  vec2 id = floor(uv * scale);',
      '  float r = hash21(id + seed);',
      '  h = hash21(id * 1.73 + seed + 5.1);',
      '  if (r < 0.84) return 0.0;',
      '  vec2 off = vec2(r - 0.92, h - 0.5) * 0.72;',
      '  float d = length(gv - off);',
      '  float tw = 0.70 + 0.30 * sin(uTime * 1.2 + h * 28.0);',
      '  return smoothstep(0.055 + 0.03 * fract(h * 7.3), 0.0, d) * tw;',
      '}',
      '',
      'float svShard(vec2 p, vec2 c, vec2 hs, float ang, out float edge) {',
      '  vec2 q = rot2(ang) * (p - c);',
      '  vec2 d = abs(q) - hs;',
      '  float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);',
      '  edge = exp(-abs(dist) * 95.0) * smoothstep(-0.04, 0.01, q.x + q.y * 0.6);',
      '  return (1.0 - smoothstep(-0.004, 0.006, dist)) * smoothstep(-hs.x, hs.x, q.x);',
      '}',
      '',
      'void main() {',
      '  vec2 res = max(uResolution, vec2(1.0));',
      '  vec2 p = (vUv - 0.5) * vec2(res.x / res.y, 1.0);',
      '  float t = uTime * 0.08;',
      '  vec3 lav = vec3(0.655, 0.545, 0.980);',
      '  vec3 ice = vec3(0.220, 0.741, 0.973);',
      '  vec3 baseDark = mix(vec3(0.035, 0.039, 0.078), uBg, 0.45);',
      '  vec3 base = mix(uBg, baseDark, uDark);',
      '  float neb = vnoise(p * 2.2 + vec2(t * 0.35, -t * 0.2));',
      '  vec3 col = base + mix(lav, ice, neb) * (0.04 + 0.05 * neb) * mix(0.45, 1.0, uDark);',
      '  float h1 = 0.0; float h2 = 0.0;',
      '  float s1 = svStar(p + vec2(t * 0.07, t * 0.02), 26.0, 2.3, h1);',
      '  float s2 = svStar(p + vec2(t * 0.12, -t * 0.03), 44.0, 8.7, h2);',
      '  col += mix(lav, ice, h1) * s1 * 0.85 + mix(ice, vec3(0.94, 0.96, 1.0), h2) * s2 * 0.65;',
      '  float e1 = 0.0; float e2 = 0.0; float e3 = 0.0;',
      '  float f1 = svShard(p, vec2(-0.34, 0.12) + vec2(sin(t) * 0.015, cos(t * 0.8) * 0.01), vec2(0.18, 0.09), 0.42, e1);',
      '  float f2 = svShard(p, vec2(0.32, -0.14) + vec2(cos(t * 0.7) * 0.012, sin(t) * 0.012), vec2(0.22, 0.10), -0.58, e2);',
      '  float f3 = svShard(p, vec2(0.04, 0.26) + vec2(sin(t * 0.6) * 0.01, -cos(t) * 0.01), vec2(0.13, 0.06), 1.05, e3);',
      '  col += lav * (f1 * 0.11 + e1 * 0.28 + f3 * 0.08) + ice * (f2 * 0.11 + e2 * 0.28 + e3 * 0.24);',
      '  float amt = 0.42 + 0.58 * uStrength;',
      '  fragColor = vec4(mix(uBg, clamp(col, 0.0, 1.0), amt), 1.0);',
      '}'
    ].join('\n'),

    astra: [
      'float astraOrbit(vec2 p, vec2 c, vec2 r, float tilt, float bAng, out float beacon) {',
      '  vec2 q = rot2(tilt) * (p - c);',
      '  float d = abs(length(q / r) - 1.0) * min(r.x, r.y);',
      '  float ring = exp(-d * 260.0);',
      '  vec2 bp = c + rot2(-tilt) * (vec2(cos(bAng), sin(bAng)) * r);',
      '  float bd = length(p - bp);',
      '  beacon = exp(-bd * 55.0) + exp(-bd * 18.0) * 0.25;',
      '  return ring;',
      '}',
      '',
      'void main() {',
      '  vec2 res = max(uResolution, vec2(1.0));',
      '  vec2 p = (vUv - 0.5) * vec2(res.x / res.y, 1.0);',
      '  float t = uTime * 0.14;',
      '  float isLight = 1.0 - step(0.5, uDark);',
      '  vec3 verm = mix(vec3(0.839, 0.286, 0.247), vec3(0.725, 0.227, 0.196), isLight);',
      '  vec3 ochre = mix(vec3(0.851, 0.608, 0.220), vec3(0.722, 0.478, 0.118), isLight);',
      '  vec3 cyan = mix(vec3(0.231, 0.604, 0.612), vec3(0.169, 0.478, 0.486), isLight);',
      '  vec3 base = mix(uBg * 0.92 + vec3(0.01, 0.014, 0.022), uBg, isLight);',
      '  vec2 c = vec2(0.14, -0.04);',
      '  float b1 = 0.0; float b2 = 0.0;',
      '  float o1 = astraOrbit(p, c, vec2(0.68, 0.27), -0.34, t * 0.95, b1);',
      '  float o2 = astraOrbit(p, c, vec2(0.52, 0.21), 0.48, -t * 0.72 + 2.1, b2);',
      '  float horY = -0.34 + 0.06 * exp(-p.x * p.x * 1.4);',
      '  float horBand = exp(-abs(p.y - horY) * 18.0) * exp(-p.x * p.x * 0.9);',
      '  float horLine = exp(-abs(p.y - horY) * 280.0) * exp(-p.x * p.x * 1.1);',
      '  float grid = smoothstep(0.012, 0.0, length(fract(p * 8.0) - 0.5)) * 0.08;',
      '  vec3 col = base;',
      '  if (isLight < 0.5) {',
      '    col += cyan * (o1 * 0.42 + grid + horBand * 0.09) + ochre * (o2 * 0.36 + b2 * 0.65 + horLine * 0.22);',
      '    col += verm * (b1 * 0.85 + horBand * 0.06);',
      '  } else {',
      '    col = mix(col, cyan, clamp(o1 * 0.26 + grid * 0.65 + horBand * 0.08, 0.0, 0.5));',
      '    col = mix(col, ochre, clamp(o2 * 0.24 + b2 * 0.42 + horLine * 0.18, 0.0, 0.5));',
      '    col = mix(col, verm, clamp(b1 * 0.52 + horBand * 0.05, 0.0, 0.5));',
      '  }',
      '  float amt = 0.42 + 0.58 * uStrength;',
      '  fragColor = vec4(mix(uBg, clamp(col, 0.0, 1.0), amt), 1.0);',
      '}'
    ].join('\n')
  };

  var IMPASTO_W = 960;
  var IMPASTO_H = 540;

  function makePrng(seed) {
    var s = seed >>> 0;
    return function() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function hexToRgbTuple(hex) {
    var v = parseCssColor(hex, [0.5, 0.5, 0.5]);
    return [Math.round(v[0] * 255), Math.round(v[1] * 255), Math.round(v[2] * 255)];
  }

  function buildImpastoCanvases(isDark) {
    var paintCanvas = document.createElement('canvas');
    var reliefCanvas = document.createElement('canvas');
    paintCanvas.width = IMPASTO_W;
    paintCanvas.height = IMPASTO_H;
    reliefCanvas.width = IMPASTO_W;
    reliefCanvas.height = IMPASTO_H;

    var pCtx = paintCanvas.getContext('2d');
    var rCtx = reliefCanvas.getContext('2d');
    if (!pCtx || !rCtx) return null;

    var w = IMPASTO_W;
    var h = IMPASTO_H;

    // Base canvas & linen weave
    pCtx.fillStyle = isDark ? '#121619' : '#F6F3EC';
    pCtx.fillRect(0, 0, w, h);

    rCtx.fillStyle = '#222222';
    rCtx.fillRect(0, 0, w, h);

    // Subtle linen weave lines in relief
    rCtx.strokeStyle = 'rgba(255,255,255,0.035)';
    rCtx.lineWidth = 1;
    var gx;
    for (gx = 0; gx < w; gx += 4) {
      rCtx.beginPath();
      rCtx.moveTo(gx, 0);
      rCtx.lineTo(gx, h);
      rCtx.stroke();
    }
    var gy;
    for (gy = 0; gy < h; gy += 4) {
      rCtx.beginPath();
      rCtx.moveTo(0, gy);
      rCtx.lineTo(w, gy);
      rCtx.stroke();
    }

    var paletteSpecs = isDark
      ? [
          { hex: '#1F3B5C', weight: 0.20, role: 'cool' },
          { hex: '#2C5D68', weight: 0.20, role: 'cool' },
          { hex: '#5E8F86', weight: 0.17, role: 'cool' },
          { hex: '#9DB5A8', weight: 0.10, role: 'highlight' },
          { hex: '#C9A55A', weight: 0.15, role: 'warm' },
          { hex: '#E6CC8E', weight: 0.12, role: 'warm' },
          { hex: '#A35A38', weight: 0.06, role: 'spark' }
        ]
      : [
          { hex: '#2F5D73', weight: 0.22, role: 'cool' },
          { hex: '#6E9A8E', weight: 0.22, role: 'cool' },
          { hex: '#A9BFC9', weight: 0.18, role: 'highlight' },
          { hex: '#C9A55A', weight: 0.16, role: 'warm' },
          { hex: '#D98E6A', weight: 0.14, role: 'warm' },
          { hex: '#9A4A3C', weight: 0.08, role: 'spark' }
        ];
    var palette = [];
    for (var pi = 0; pi < paletteSpecs.length; pi++) {
      palette.push({
        rgb: hexToRgbTuple(paletteSpecs[pi].hex),
        weight: paletteSpecs[pi].weight,
        role: paletteSpecs[pi].role
      });
    }

    var rand = makePrng(isDark ? 913741 : 482917);

    // Partial-painting composition: paint is massed in a dominant lower-right corner,
    // trails along the bottom edge, and leaves a small echo in the upper-left.
    // Density falls off smoothly so the canvas transitions to bare linen with no hard edge.
    var anchors = [
      { x: 0.90, y: 0.88, rx: 0.50, ry: 0.62, weight: 1.00, washIdx: 0 },
      { x: 0.40, y: 1.04, rx: 0.42, ry: 0.26, weight: 0.72, washIdx: 1 },
      { x: 0.03, y: 0.05, rx: 0.26, ry: 0.34, weight: 0.50, washIdx: 2 }
    ];

    function densityAt(nx, ny) {
      var best = 0;
      var bestIdx = 0;
      var total = 0;
      for (var ai = 0; ai < anchors.length; ai++) {
        var an = anchors[ai];
        var ddx = (nx - an.x) / an.rx;
        var ddy = (ny - an.y) / an.ry;
        var dv = Math.exp(-(ddx * ddx + ddy * ddy) * 1.15) * an.weight;
        total += dv;
        if (dv > best) { best = dv; bestIdx = ai; }
      }
      return { d: clamp(total, 0, 1), idx: bestIdx };
    }

    function gauss() {
      return (rand() + rand() + rand() - 1.5) / 1.5;
    }

    function mixRgb(a, b, t) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }

    function pickWeightedPigment(nx, ny) {
      // Bias warm ochre/gold strokes toward the upper crown of the bottom-right cluster
      // (lamplight over dark water), while keeping the lower edge cooler.
      var topRightBias = clamp((0.86 - ny) / 0.48, 0, 1) * clamp((nx - 0.45) / 0.45, 0, 1);
      var bottomWaterBias = clamp((ny - 0.84) / 0.20, 0, 1);
      var totalW = 0;
      var weights = [];
      for (var wi = 0; wi < palette.length; wi++) {
        var entry = palette[wi];
        var wgt = entry.weight;
        if (entry.role === 'warm') {
          wgt *= (1.0 + topRightBias * 2.6) * (1.0 - bottomWaterBias * 0.45);
        } else if (entry.role === 'highlight') {
          wgt *= (1.0 + topRightBias * 0.6);
        } else if (entry.role === 'cool') {
          wgt *= (1.0 - topRightBias * 0.45) * (1.0 + bottomWaterBias * 0.55);
        }
        weights.push(wgt);
        totalW += wgt;
      }
      var r = rand() * totalW;
      for (var pi2 = 0; pi2 < palette.length; pi2++) {
        r -= weights[pi2];
        if (r <= 0) return palette[pi2].rgb;
      }
      return palette[0].rgb;
    }

    // Soft underpainting wash so the stroke clusters melt into the linen
    var washColors = [
      mixRgb(palette[0].rgb, palette[1].rgb, 0.45),
      mixRgb(palette[1].rgb, palette[0].rgb, 0.35),
      mixRgb(palette[0].rgb, palette[2].rgb, 0.40)
    ];
    for (var ui = 0; ui < anchors.length; ui++) {
      var ua = anchors[ui];
      var uRgb = washColors[ua.washIdx];
      var ugx = ua.x * w;
      var ugy = ua.y * h;
      var uRad = Math.max(ua.rx * w, ua.ry * h) * 1.35;
      var uGrad = pCtx.createRadialGradient(ugx, ugy, 0, ugx, ugy, uRad);
      var uAlpha = (isDark ? 0.46 : 0.30) * ua.weight;
      var uCss = Math.round(uRgb[0]) + ',' + Math.round(uRgb[1]) + ',' + Math.round(uRgb[2]);
      uGrad.addColorStop(0, 'rgba(' + uCss + ',' + uAlpha.toFixed(3) + ')');
      uGrad.addColorStop(0.55, 'rgba(' + uCss + ',' + (uAlpha * 0.35).toFixed(3) + ')');
      uGrad.addColorStop(1, 'rgba(' + uCss + ',0)');
      pCtx.fillStyle = uGrad;
      pCtx.fillRect(0, 0, w, h);
    }

    // Generate strokes around the anchors, then paint sparse outskirts first and dense cores last
    var strokes = [];
    var totalStrokes = 476;
    var weightSum = 0;
    for (var wi = 0; wi < anchors.length; wi++) weightSum += anchors[wi].weight;
    for (var si = 0; si < totalStrokes; si++) {
      var pick = rand() * weightSum;
      var an = anchors[0];
      for (var pk = 0; pk < anchors.length; pk++) {
        pick -= anchors[pk].weight;
        if (pick <= 0) { an = anchors[pk]; break; }
      }
      var snx = an.x + gauss() * an.rx * 0.82;
      var sny = an.y + gauss() * an.ry * 0.82;
      if (snx < -0.08 || snx > 1.08 || sny < -0.08 || sny > 1.08) continue;
      var info = densityAt(snx, sny);
      if (info.d < 0.16) continue;
      strokes.push({ nx: snx, ny: sny, d: info.d, anchor: anchors[info.idx], r1: rand(), r2: rand(), r3: rand(), r4: rand() });
    }
    strokes.sort(function(a, b) { return a.d - b.d; });

    for (var i = 0; i < strokes.length; i++) {
      var st = strokes[i];
      var px = st.nx * w;
      var py = st.ny * h;
      var edgeFade = st.d;
      var aX = st.anchor.x * w;
      var aY = st.anchor.y * h;
      // Sweeping arcs around each cluster, nudged by a shared diagonal brush direction
      var tangent = Math.atan2(py - aY, px - aX) + Math.PI * 0.5;
      var tx = Math.cos(tangent) * 0.75 + Math.cos(-0.42) * 0.55;
      var ty = Math.sin(tangent) * 0.75 + Math.sin(-0.42) * 0.55;
      var strokeAngle = Math.atan2(ty, tx) + (st.r1 - 0.5) * 0.5;
      var strokeLen = (34 + st.r2 * 92) * (0.55 + 0.65 * edgeFade);
      var strokeWidth = (10 + st.r3 * 22) * (0.55 + 0.6 * edgeFade);

      var baseRgb = pickWeightedPigment(st.nx, st.ny);
      var shade = isDark ? (0.68 + rand() * 0.40) : (0.82 + rand() * 0.20);
      var cr = Math.round(clamp(baseRgb[0] * shade + (rand() - 0.5) * 14, 0, 255));
      var cg = Math.round(clamp(baseRgb[1] * shade + (rand() - 0.5) * 14, 0, 255));
      var cb = Math.round(clamp(baseRgb[2] * shade + (rand() - 0.5) * 14, 0, 255));
      var alphaCurve = Math.pow(clamp((edgeFade - 0.16) / 0.84, 0, 1), 0.85);
      var alpha = (isDark ? 0.06 + 0.68 * alphaCurve : 0.05 + 0.58 * alphaCurve);

      pCtx.save();
      pCtx.translate(px, py);
      pCtx.rotate(strokeAngle);

      rCtx.save();
      rCtx.translate(px, py);
      rCtx.rotate(strokeAngle);

      // Base thick pigment stroke
      pCtx.fillStyle = 'rgba(' + cr + ',' + cg + ',' + cb + ',' + alpha.toFixed(3) + ')';
      pCtx.beginPath();
      pCtx.ellipse(0, 0, strokeLen * 0.5, strokeWidth * 0.5, 0, 0, Math.PI * 2);
      pCtx.fill();

      var baseHeight = Math.round(95 + 115 * edgeFade * (0.4 + 0.6 * rand()));
      rCtx.fillStyle = 'rgba(' + baseHeight + ',' + baseHeight + ',' + baseHeight + ',' + (0.48 * edgeFade + 0.15).toFixed(3) + ')';
      rCtx.beginPath();
      rCtx.ellipse(0, 0, strokeLen * 0.5, strokeWidth * 0.5, 0, 0, Math.PI * 2);
      rCtx.fill();

      // Bristle ribs inside each stroke
      var bristles = 5;
      for (var bi = 0; bi < bristles; bi++) {
        var frac = (bi / (bristles - 1)) - 0.5;
        var yOff = frac * strokeWidth * 0.66;
        var ribLen = strokeLen * (0.72 + rand() * 0.28);
        var ribW = Math.max(1.6, strokeWidth * 0.12);
        var hl = rand() > 0.45 ? 18 : -14;
        var rr = Math.round(clamp(cr + hl, 0, 255));
        var rg = Math.round(clamp(cg + hl, 0, 255));
        var rb = Math.round(clamp(cb + hl, 0, 255));

        pCtx.strokeStyle = 'rgba(' + rr + ',' + rg + ',' + rb + ',' + (alpha * 0.82).toFixed(3) + ')';
        pCtx.lineWidth = ribW;
        pCtx.lineCap = 'round';
        pCtx.beginPath();
        pCtx.moveTo(-ribLen * 0.44, yOff);
        pCtx.quadraticCurveTo(0, yOff + (rand() - 0.5) * 3.5, ribLen * 0.44, yOff);
        pCtx.stroke();

        var ridgeLum = Math.round(clamp(baseHeight + (bi % 2 === 0 ? 48 : -28), 30, 255));
        rCtx.strokeStyle = 'rgba(' + ridgeLum + ',' + ridgeLum + ',' + ridgeLum + ',0.72)';
        rCtx.lineWidth = ribW;
        rCtx.lineCap = 'round';
        rCtx.beginPath();
        rCtx.moveTo(-ribLen * 0.44, yOff);
        rCtx.quadraticCurveTo(0, yOff, ribLen * 0.44, yOff);
        rCtx.stroke();
      }

      pCtx.restore();
      rCtx.restore();
    }

    return { paintCanvas: paintCanvas, reliefCanvas: reliefCanvas };
  }

  function resolveShaderKey(raw) {
    return typeof raw === 'string' && Object.prototype.hasOwnProperty.call(SHADER_BODIES, raw)
      ? raw
      : DEFAULT_SHADER;
  }

  function clamp(val, min, max) {
    return val < min ? min : (val > max ? max : val);
  }

  function parseCssColor(raw, fallback) {
    if (typeof raw !== 'string') return fallback;
    var s = raw.trim();
    if (!s) return fallback;
    if (s.charAt(0) === '#') {
      var hex = s.slice(1);
      if (hex.length === 3) {
        return [
          parseInt(hex.charAt(0) + hex.charAt(0), 16) / 255,
          parseInt(hex.charAt(1) + hex.charAt(1), 16) / 255,
          parseInt(hex.charAt(2) + hex.charAt(2), 16) / 255
        ];
      }
      if (hex.length === 6 || hex.length === 8) {
        return [
          parseInt(hex.slice(0, 2), 16) / 255,
          parseInt(hex.slice(2, 4), 16) / 255,
          parseInt(hex.slice(4, 6), 16) / 255
        ];
      }
    }
    var m = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i.exec(s);
    if (m) {
      return [
        clamp(Number(m[1]) / 255, 0, 1),
        clamp(Number(m[2]) / 255, 0, 1),
        clamp(Number(m[3]) / 255, 0, 1)
      ];
    }
    return fallback;
  }

  function rgbVecToCss(v, alpha) {
    var r = Math.round(clamp(v[0], 0, 1) * 255);
    var g = Math.round(clamp(v[1], 0, 1) * 255);
    var b = Math.round(clamp(v[2], 0, 1) * 255);
    if (typeof alpha === 'number') {
      return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + Number(clamp(alpha, 0, 1).toFixed(3)) + ')';
    }
    return 'rgb(' + r + ', ' + g + ', ' + b + ')';
  }

  exports.createSceneBg = function(ctx) {
    var getConfig = ctx && typeof ctx.getConfig === 'function' ? ctx.getConfig : function() { return {}; };
    var getWallpaperAssetArg = ctx && typeof ctx.getWallpaperAsset === 'function' ? ctx.getWallpaperAsset : null;

    var mounted = false;
    var destroyed = false;
    var currentConfig = {};
    var wallpaperAsset = { id: '', dataUrl: '' };

    var hostEl = null;
    var wallpaperWrap = null;
    var wallpaperImg = null;
    var canvasEl = null;
    var scrimEl = null;

    var gl = null;
    var ctx2d = null;
    var programs = {};
    var currentShaderKey = '';
    var vbo = null;
    var webglFailed = false;
    var contextLost = false;

    var rafId = 0;
    var startTimeMs = 0;
    var lastFrameMs = 0;
    var animTime = 0;
    var renderedStaticOnce = false;
    var lastWidth = 0;
    var lastHeight = 0;
    var lastDpr = 1;

    var impastoCanvases = { dark: null, light: null };
    var impastoTextures = { dark: null, light: null };

    var docObserver = null;
    var bodyObserver = null;
    var mediaQuery = null;

    var colorCache = {
      isDark: true,
      bg: [0.043, 0.043, 0.055],
      c1: [0.259, 0.522, 0.957],
      c2: [0.608, 0.447, 0.796],
      c3: [0.918, 0.263, 0.208],
      c4: [0.984, 0.737, 0.016]
    };

    function readThemeColors() {
      var root = document.documentElement;
      if (!root) return;
      var cs = getComputedStyle(root);
      var dataTheme = root.getAttribute('data-theme');
      var guiseTheme = root.getAttribute('data-guise-theme');
      var bgVec = parseCssColor(cs.getPropertyValue('--background'), [0.043, 0.043, 0.055]);
      var cPrimary = parseCssColor(cs.getPropertyValue('--primary'), [0.231, 0.51, 0.965]);
      var c1 = parseCssColor(cs.getPropertyValue('--guise-prism-c1'), cPrimary);
      var c2 = parseCssColor(cs.getPropertyValue('--guise-prism-c2'), [0.608, 0.447, 0.796]);
      var c3 = parseCssColor(cs.getPropertyValue('--guise-prism-c3'), [0.918, 0.263, 0.208]);
      var c4 = parseCssColor(cs.getPropertyValue('--guise-prism-c4'), [0.984, 0.737, 0.016]);

      var lum = 0.2126 * bgVec[0] + 0.7152 * bgVec[1] + 0.0722 * bgVec[2];
      var isLightGuise = guiseTheme === 'light' || guiseTheme === 'paper' ||
        guiseTheme === 'washi-light' || guiseTheme === 'eclipse-light' ||
        guiseTheme === 'astra-light';
      var isDark = dataTheme ? dataTheme !== 'light' : (!isLightGuise && lum < 0.44);

      colorCache.isDark = isDark;
      colorCache.bg = bgVec;
      colorCache.c1 = c1;
      colorCache.c2 = c2;
      colorCache.c3 = c3;
      colorCache.c4 = c4;
    }

    function isReducedMotion() {
      var mode = currentConfig && currentConfig.reducedMotion ? currentConfig.reducedMotion : 'system';
      if (mode === 'on') return true;
      if (mode === 'off') return false;
      return Boolean(mediaQuery && mediaQuery.matches);
    }

    function hasBrowserHole() {
      var body = document.body;
      if (!body) return false;
      return body.getAttribute('data-has-browser-hole') === 'true' ||
        body.getAttribute('data-has-drawer-browser-hole') === 'true';
    }

    function hasOpenDialog() {
      return Boolean(document.querySelector('[role="dialog"], [role="alertdialog"]'));
    }

    function releaseCanvasMemory() {
      if (!canvasEl) return;
      if (canvasEl.width !== 0 || canvasEl.height !== 0) {
        canvasEl.width = 0;
        canvasEl.height = 0;
      }
      lastWidth = 0;
      lastHeight = 0;
    }

    function stopRaf() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function ensureHost() {
      if (!document.body) return null;
      if (hostEl && hostEl.parentNode === document.body) {
        if (document.body.firstChild !== hostEl) {
          document.body.insertBefore(hostEl, document.body.firstChild);
        }
        return hostEl;
      }

      var existing = document.body.querySelector('.' + HOST_CLASS);
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }

      hostEl = document.createElement('div');
      hostEl.className = HOST_CLASS;
      hostEl.setAttribute(OWN_ATTR, '1');

      wallpaperWrap = document.createElement('div');
      wallpaperWrap.className = 'agy-guise-bg-wallpaper';
      wallpaperWrap.style.display = 'none';

      wallpaperImg = document.createElement('img');
      wallpaperImg.className = 'agy-guise-bg-img';
      wallpaperImg.alt = '';
      wallpaperWrap.appendChild(wallpaperImg);

      canvasEl = document.createElement('canvas');
      canvasEl.className = 'agy-guise-bg-canvas';
      canvasEl.style.display = 'none';

      scrimEl = document.createElement('div');
      scrimEl.className = 'agy-guise-bg-scrim';

      hostEl.appendChild(wallpaperWrap);
      hostEl.appendChild(canvasEl);
      hostEl.appendChild(scrimEl);

      canvasEl.addEventListener('webglcontextlost', onContextLost, false);
      canvasEl.addEventListener('webglcontextrestored', onContextRestored, false);

      document.body.insertBefore(hostEl, document.body.firstChild);
      return hostEl;
    }

    function compileShader(context, type, src) {
      var shader = context.createShader(type);
      if (!shader) return null;
      context.shaderSource(shader, src);
      context.compileShader(shader);
      if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
        try {
          console.warn('[agy-guise] shader compile:', context.getShaderInfoLog(shader));
        } catch (_) {}
        context.deleteShader(shader);
        return null;
      }
      return shader;
    }

    function getProgram(shaderKey) {
      if (!gl || contextLost) return null;
      var key = resolveShaderKey(shaderKey);
      if (programs[key]) return programs[key];

      var vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SRC);
      var fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_HEADER + '\n' + SHADER_BODIES[key]);
      if (!vs || !fs) {
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
        return null;
      }

      var prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        try {
          console.warn('[agy-guise] shader link:', gl.getProgramInfoLog(prog));
        } catch (_) {}
        gl.deleteProgram(prog);
        return null;
      }

      var entry = {
        program: prog,
        uTime: gl.getUniformLocation(prog, 'uTime'),
        uResolution: gl.getUniformLocation(prog, 'uResolution'),
        uDpr: gl.getUniformLocation(prog, 'uDpr'),
        uDark: gl.getUniformLocation(prog, 'uDark'),
        uBg: gl.getUniformLocation(prog, 'uBg'),
        uC1: gl.getUniformLocation(prog, 'uC1'),
        uC2: gl.getUniformLocation(prog, 'uC2'),
        uC3: gl.getUniformLocation(prog, 'uC3'),
        uC4: gl.getUniformLocation(prog, 'uC4'),
        uStrength: gl.getUniformLocation(prog, 'uStrength'),
        uTex0: gl.getUniformLocation(prog, 'uTex0'),
        uTex1: gl.getUniformLocation(prog, 'uTex1'),
        uTexel: gl.getUniformLocation(prog, 'uTexel')
      };
      programs[key] = entry;
      return entry;
    }

    function ensureImpastoCanvases(isDark) {
      var modeKey = isDark ? 'dark' : 'light';
      if (!impastoCanvases[modeKey]) {
        impastoCanvases[modeKey] = buildImpastoCanvases(isDark);
      }
      return impastoCanvases[modeKey];
    }

    function uploadCanvasTexture(canvas) {
      if (!gl || !canvas) return null;
      var tex = gl.createTexture();
      if (!tex) return null;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      return tex;
    }

    function ensureImpastoTextures(isDark) {
      if (!gl || contextLost) return null;
      var modeKey = isDark ? 'dark' : 'light';
      if (impastoTextures[modeKey]) return impastoTextures[modeKey];
      var canvases = ensureImpastoCanvases(isDark);
      if (!canvases) return null;
      var tex0 = uploadCanvasTexture(canvases.paintCanvas);
      var tex1 = uploadCanvasTexture(canvases.reliefCanvas);
      if (!tex0 || !tex1) {
        if (tex0) try { gl.deleteTexture(tex0); } catch (_) {}
        if (tex1) try { gl.deleteTexture(tex1); } catch (_) {}
        return null;
      }
      impastoTextures[modeKey] = { tex0: tex0, tex1: tex1 };
      return impastoTextures[modeKey];
    }

    function initGraphics() {
      if (!canvasEl) return false;
      if (gl && !contextLost) return true;
      if (ctx2d) return true;

      if (!webglFailed) {
        try {
          gl = canvasEl.getContext('webgl2', {
            alpha: true,
            antialias: false,
            depth: false,
            stencil: false,
            preserveDrawingBuffer: false,
            powerPreference: 'low-power'
          });
        } catch (_) {
          gl = null;
        }
        if (gl) {
          vbo = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
          return true;
        }
        webglFailed = true;
      }

      try {
        ctx2d = canvasEl.getContext('2d');
      } catch (_) {
        ctx2d = null;
      }
      return Boolean(ctx2d);
    }

    function disposeWebglResources() {
      if (gl) {
        var keys = Object.keys(programs);
        for (var i = 0; i < keys.length; i++) {
          var item = programs[keys[i]];
          if (item && item.program) {
            try { gl.deleteProgram(item.program); } catch (_) {}
          }
        }
        var modes = ['dark', 'light'];
        for (var mi = 0; mi < modes.length; mi++) {
          var pair = impastoTextures[modes[mi]];
          if (pair) {
            if (pair.tex0) try { gl.deleteTexture(pair.tex0); } catch (_) {}
            if (pair.tex1) try { gl.deleteTexture(pair.tex1); } catch (_) {}
          }
        }
        if (vbo) {
          try { gl.deleteBuffer(vbo); } catch (_) {}
          vbo = null;
        }
      }
      programs = {};
      impastoTextures = { dark: null, light: null };
    }

    function onContextLost(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      contextLost = true;
      stopRaf();
    }

    function onContextRestored() {
      contextLost = false;
      programs = {};
      impastoTextures = { dark: null, light: null };
      vbo = null;
      gl = null;
      renderedStaticOnce = false;
      syncMode();
    }

    function resizeCanvas() {
      if (!canvasEl || !hostEl) return false;
      var qPreset = QUALITY_MAP[currentConfig.bgShaderQuality] || QUALITY_MAP.balanced;
      var rawDpr = window.devicePixelRatio || 1;
      var dpr = Math.min(rawDpr, qPreset.maxDpr);
      var rect = hostEl.getBoundingClientRect();
      var cssW = Math.max(1, Math.round(rect.width || window.innerWidth || 1));
      var cssH = Math.max(1, Math.round(rect.height || window.innerHeight || 1));
      var targetW = Math.max(2, Math.round(cssW * dpr * qPreset.scale));
      var targetH = Math.max(2, Math.round(cssH * dpr * qPreset.scale));
      if (canvasEl.width !== targetW || canvasEl.height !== targetH || lastDpr !== dpr) {
        canvasEl.width = targetW;
        canvasEl.height = targetH;
        lastWidth = targetW;
        lastHeight = targetH;
        lastDpr = dpr;
        return true;
      }
      return false;
    }

    function drawCoverCanvas(targetCtx, srcCanvas, dw, dh, alpha) {
      var sw = srcCanvas.width;
      var sh = srcCanvas.height;
      if (!sw || !sh) return;
      var scale = Math.max(dw / sw, dh / sh);
      var drawW = sw * scale;
      var drawH = sh * scale;
      var dx = (dw - drawW) * 0.5;
      var dy = (dh - drawH) * 0.5;
      targetCtx.save();
      targetCtx.globalAlpha = alpha;
      targetCtx.drawImage(srcCanvas, dx, dy, drawW, drawH);
      targetCtx.restore();
    }

    function renderCanvas2d(tSec, strength) {
      if (!ctx2d || !canvasEl || !canvasEl.width || !canvasEl.height) return;
      var w = canvasEl.width;
      var h = canvasEl.height;
      ctx2d.fillStyle = rgbVecToCss(colorCache.bg, 1);
      ctx2d.fillRect(0, 0, w, h);

      var shaderKey = resolveShaderKey(currentConfig.bgShader);
      if (shaderKey === 'impasto') {
        var impastoPair = ensureImpastoCanvases(colorCache.isDark);
        if (impastoPair && impastoPair.paintCanvas) {
          drawCoverCanvas(ctx2d, impastoPair.paintCanvas, w, h, 0.38 + 0.62 * strength);
          return;
        }
      }
      if (shaderKey === 'eclipse') {
        if (!colorCache.isDark) {
          var hy = Math.round(h * 0.66);
          var skyGrad = ctx2d.createLinearGradient(0, 0, 0, hy);
          skyGrad.addColorStop(0, rgbVecToCss(colorCache.c1, 0.85));
          skyGrad.addColorStop(0.45, rgbVecToCss(colorCache.c2, 0.72));
          skyGrad.addColorStop(1, rgbVecToCss(colorCache.c4, 0.65));
          ctx2d.save();
          ctx2d.globalAlpha = 0.38 + 0.62 * strength;
          ctx2d.fillStyle = skyGrad;
          ctx2d.fillRect(0, 0, w, hy);
          var lakeGrad = ctx2d.createLinearGradient(0, hy, 0, h);
          lakeGrad.addColorStop(0, rgbVecToCss(colorCache.c4, 0.58));
          lakeGrad.addColorStop(1, rgbVecToCss(colorCache.c2, 0.50));
          ctx2d.fillStyle = lakeGrad;
          ctx2d.fillRect(0, hy, w, h - hy);
          ctx2d.restore();
          return;
        }

        var bg = colorCache.bg;
        var c1 = colorCache.c1;
        var c2 = colorCache.c2;
        var c3 = colorCache.c3;
        ctx2d.save();
        ctx2d.globalAlpha = 0.42 + 0.58 * strength;
        var spaceGrad = ctx2d.createLinearGradient(0, h, 0, 0);
        spaceGrad.addColorStop(0, rgbVecToCss([bg[0] * 0.78, bg[1] * 0.78, bg[2] * 0.78], 1));
        spaceGrad.addColorStop(1, rgbVecToCss([
          clamp(bg[0] * 1.35 + c3[0] * 0.06, 0, 1),
          clamp(bg[1] * 1.35 + c3[1] * 0.06, 0, 1),
          clamp(bg[2] * 1.35 + c3[2] * 0.06, 0, 1)
        ], 1));
        ctx2d.fillStyle = spaceGrad;
        ctx2d.fillRect(0, 0, w, h);

        var cx = w * 0.76;
        var cy = h * 0.48;
        var r = Math.max(16, Math.min(w, h) * 0.165);
        var warmRing = [
          c2[0] * 0.45 + 0.55,
          c2[1] * 0.45 + 0.50,
          c2[2] * 0.45 + 0.42
        ];
        var amberHalo = [
          c1[0] * 0.5 + c2[0] * 0.5,
          c1[1] * 0.5 + c2[1] * 0.5,
          c1[2] * 0.5 + c2[2] * 0.5
        ];
        var ringGrad = ctx2d.createRadialGradient(cx, cy, r * 0.82, cx, cy, r * 2.2);
        ringGrad.addColorStop(0, rgbVecToCss(bg, 0));
        ringGrad.addColorStop(0.14, rgbVecToCss(warmRing, 0.34));
        ringGrad.addColorStop(0.38, rgbVecToCss(amberHalo, 0.11));
        ringGrad.addColorStop(1, rgbVecToCss(amberHalo, 0));
        ctx2d.fillStyle = ringGrad;
        ctx2d.fillRect(0, 0, w, h);
        ctx2d.restore();
        return;
      }

      if (shaderKey === 'starvault') {
        ctx2d.save();
        ctx2d.globalAlpha = 0.42 + 0.58 * strength;
        var svBg = ctx2d.createLinearGradient(0, 0, w, h);
        svBg.addColorStop(0, colorCache.isDark ? '#070812' : rgbVecToCss(colorCache.bg, 1));
        svBg.addColorStop(1, colorCache.isDark ? '#111428' : rgbVecToCss(colorCache.bg, 1));
        ctx2d.fillStyle = svBg;
        ctx2d.fillRect(0, 0, w, h);

        var svGlow = ctx2d.createRadialGradient(w * 0.35, h * 0.38, 0, w * 0.35, h * 0.38, Math.max(w, h) * 0.55);
        svGlow.addColorStop(0, 'rgba(167, 139, 250, 0.14)');
        svGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.07)');
        svGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx2d.fillStyle = svGlow;
        ctx2d.fillRect(0, 0, w, h);

        var shards = [
          { x: 0.28, y: 0.36, sw: 0.22, sh: 0.11, ang: 0.42, c: 'rgba(167, 139, 250, 0.12)', bd: 'rgba(167, 139, 250, 0.30)' },
          { x: 0.72, y: 0.62, sw: 0.26, sh: 0.12, ang: -0.58, c: 'rgba(56, 189, 248, 0.11)', bd: 'rgba(56, 189, 248, 0.28)' }
        ];
        for (var si = 0; si < shards.length; si++) {
          var sd = shards[si];
          ctx2d.save();
          ctx2d.translate(w * sd.x, h * sd.y);
          ctx2d.rotate(sd.ang);
          ctx2d.fillStyle = sd.c;
          ctx2d.strokeStyle = sd.bd;
          ctx2d.lineWidth = 1;
          ctx2d.fillRect(-w * sd.sw * 0.5, -h * sd.sh * 0.5, w * sd.sw, h * sd.sh);
          ctx2d.strokeRect(-w * sd.sw * 0.5, -h * sd.sh * 0.5, w * sd.sw, h * sd.sh);
          ctx2d.restore();
        }

        for (var st = 0; st < 20; st++) {
          var sx = (((st * 73 + 19) % 97) / 97 + tSec * 0.004 * ((st % 3) + 1)) % 1;
          var sy = ((st * 41 + 11) % 89) / 89;
          var tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * 1.1 + st * 1.9));
          ctx2d.fillStyle = st % 2 === 0
            ? 'rgba(167, 139, 250, ' + (0.48 * tw).toFixed(2) + ')'
            : 'rgba(56, 189, 248, ' + (0.46 * tw).toFixed(2) + ')';
          ctx2d.beginPath();
          ctx2d.arc(sx * w, sy * h, st % 4 === 0 ? 1.6 : 1.1, 0, Math.PI * 2);
          ctx2d.fill();
        }
        ctx2d.restore();
        return;
      }

      if (shaderKey === 'astra') {
        ctx2d.save();
        ctx2d.globalAlpha = 0.42 + 0.58 * strength;
        var isDarkAstra = colorCache.isDark;
        var cxA = w * 0.58;
        var cyA = h * 0.52;
        var minDim = Math.min(w, h);
        var horGrad = ctx2d.createRadialGradient(w * 0.5, h * 0.84, 0, w * 0.5, h * 0.84, w * 0.52);
        horGrad.addColorStop(0, isDarkAstra ? 'rgba(59, 154, 156, 0.14)' : 'rgba(43, 122, 124, 0.10)');
        horGrad.addColorStop(0.55, isDarkAstra ? 'rgba(214, 73, 63, 0.06)' : 'rgba(185, 58, 50, 0.05)');
        horGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx2d.fillStyle = horGrad;
        ctx2d.fillRect(0, 0, w, h);

        var orbits = [
          { rx: minDim * 0.56, ry: minDim * 0.22, tilt: -0.34, ang: tSec * 0.13, ring: isDarkAstra ? 'rgba(59, 154, 156, 0.42)' : 'rgba(43, 122, 124, 0.34)', dot: isDarkAstra ? 'rgba(214, 73, 63, 0.90)' : 'rgba(185, 58, 50, 0.85)' },
          { rx: minDim * 0.43, ry: minDim * 0.17, tilt: 0.48, ang: -tSec * 0.10 + 2.1, ring: isDarkAstra ? 'rgba(217, 155, 56, 0.36)' : 'rgba(184, 122, 30, 0.30)', dot: isDarkAstra ? 'rgba(242, 184, 75, 0.90)' : 'rgba(184, 122, 30, 0.85)' }
        ];
        for (var oi = 0; oi < orbits.length; oi++) {
          var ob = orbits[oi];
          ctx2d.strokeStyle = ob.ring;
          ctx2d.lineWidth = 1;
          ctx2d.beginPath();
          ctx2d.ellipse(cxA, cyA, ob.rx, ob.ry, ob.tilt, 0, Math.PI * 2);
          ctx2d.stroke();

          var lx = Math.cos(ob.ang) * ob.rx;
          var ly = Math.sin(ob.ang) * ob.ry;
          var bx = cxA + lx * Math.cos(ob.tilt) - ly * Math.sin(ob.tilt);
          var by = cyA + lx * Math.sin(ob.tilt) + ly * Math.cos(ob.tilt);
          ctx2d.fillStyle = ob.dot;
          ctx2d.beginPath();
          ctx2d.arc(bx, by, 2.5, 0, Math.PI * 2);
          ctx2d.fill();
        }
        ctx2d.restore();
        return;
      }

      if (colorCache.isDark) {
        ctx2d.save();
        ctx2d.globalAlpha = 0.48 + 0.52 * strength;
        var inkGrad = ctx2d.createLinearGradient(0, h, 0, 0);
        inkGrad.addColorStop(0, '#16161B');
        inkGrad.addColorStop(1, '#2A2C34');
        ctx2d.fillStyle = inkGrad;
        ctx2d.fillRect(0, 0, w, h);

        var gx = w * 0.76;
        var gy = h * 0.26;
        var gr = Math.max(w, h) * 0.42;
        var warmGlow = [
          colorCache.c2[0] * 0.4 + 0.42,
          colorCache.c2[1] * 0.4 + 0.36,
          colorCache.c2[2] * 0.4 + 0.28
        ];
        var moonGrad = ctx2d.createRadialGradient(gx, gy, 0, gx, gy, gr);
        moonGrad.addColorStop(0, rgbVecToCss(warmGlow, 0.16));
        moonGrad.addColorStop(0.5, rgbVecToCss(warmGlow, 0.06));
        moonGrad.addColorStop(1, rgbVecToCss(warmGlow, 0));
        ctx2d.fillStyle = moonGrad;
        ctx2d.fillRect(0, 0, w, h);
        ctx2d.restore();
        return;
      }

      ctx2d.save();
      ctx2d.globalAlpha = 0.38 + 0.62 * strength;
      var hazeGrad = ctx2d.createLinearGradient(0, 0, 0, h);
      hazeGrad.addColorStop(0.14, rgbVecToCss(colorCache.c3, 0));
      hazeGrad.addColorStop(0.38, rgbVecToCss(colorCache.c3, 0.22));
      hazeGrad.addColorStop(0.44, rgbVecToCss(colorCache.c3, 0.18));
      hazeGrad.addColorStop(0.70, rgbVecToCss(colorCache.c3, 0));
      ctx2d.fillStyle = hazeGrad;
      ctx2d.fillRect(0, 0, w, h);
      ctx2d.restore();
    }

    function renderFrame(tSec) {
      if (destroyed || contextLost) return;
      if (!initGraphics()) return;
      resizeCanvas();
      if (!canvasEl.width || !canvasEl.height) return;

      var opacityNum = Number(currentConfig.bgOpacity);
      if (!isFinite(opacityNum)) opacityNum = 55;
      var strength = clamp(opacityNum, 10, 95) / 100;

      if (gl) {
        var shaderKey = resolveShaderKey(currentConfig.bgShader);
        var progEntry = getProgram(shaderKey);
        if (!progEntry) {
          webglFailed = true;
          gl = null;
          initGraphics();
          renderCanvas2d(tSec, strength);
          return;
        }
        currentShaderKey = shaderKey;

        gl.viewport(0, 0, canvasEl.width, canvasEl.height);
        gl.useProgram(progEntry.program);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

        gl.uniform1f(progEntry.uTime, tSec);
        gl.uniform2f(progEntry.uResolution, canvasEl.width, canvasEl.height);
        gl.uniform1f(progEntry.uDpr, lastDpr);
        gl.uniform1f(progEntry.uDark, colorCache.isDark ? 1.0 : 0.0);
        gl.uniform3fv(progEntry.uBg, colorCache.bg);
        gl.uniform3fv(progEntry.uC1, colorCache.c1);
        gl.uniform3fv(progEntry.uC2, colorCache.c2);
        gl.uniform3fv(progEntry.uC3, colorCache.c3);
        gl.uniform3fv(progEntry.uC4, colorCache.c4);
        gl.uniform1f(progEntry.uStrength, strength);

        if (shaderKey === 'impasto') {
          var impTex = ensureImpastoTextures(colorCache.isDark);
          if (!impTex) {
            webglFailed = true;
            gl = null;
            initGraphics();
            renderCanvas2d(tSec, strength);
            return;
          }
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, impTex.tex0);
          if (progEntry.uTex0) gl.uniform1i(progEntry.uTex0, 0);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, impTex.tex1);
          if (progEntry.uTex1) gl.uniform1i(progEntry.uTex1, 1);
          if (progEntry.uTexel) gl.uniform2f(progEntry.uTexel, 1 / IMPASTO_W, 1 / IMPASTO_H);
        }

        gl.drawArrays(gl.TRIANGLES, 0, 6);
        return;
      }

      renderCanvas2d(tSec, strength);
    }

    function tick(now) {
      rafId = 0;
      if (destroyed || currentConfig.bgMode !== 'shader') return;
      if (document.hidden || hasBrowserHole() || hasOpenDialog()) {
        if (document.hidden || hasBrowserHole()) releaseCanvasMemory();
        return;
      }

      var speedPreset = SPEED_MAP[currentConfig.bgShaderSpeed] || SPEED_MAP.normal;
      var minFrameMs = 1000 / speedPreset.fps;
      if (!startTimeMs) {
        startTimeMs = now;
        lastFrameMs = now;
      }
      var elapsed = now - lastFrameMs;
      if (elapsed >= minFrameMs - 1) {
        var dt = Math.min(elapsed, 200) / 1000;
        animTime += dt * speedPreset.speed;
        lastFrameMs = now;
        renderFrame(animTime);
      }

      if (isReducedMotion()) {
        renderedStaticOnce = true;
        return;
      }
      rafId = requestAnimationFrame(tick);
    }

    function syncMode() {
      if (destroyed || !mounted) return;
      ensureHost();
      if (!hostEl) return;

      readThemeColors();

      var bgMode = currentConfig.bgMode || 'none';
      var hole = hasBrowserHole();

      if (hole) {
        stopRaf();
        releaseCanvasMemory();
        hostEl.style.display = 'none';
        return;
      }

      if (bgMode === 'wallpaper') {
        stopRaf();
        releaseCanvasMemory();
        if (canvasEl) canvasEl.style.display = 'none';
        if (wallpaperAsset && wallpaperAsset.dataUrl) {
          hostEl.style.display = 'block';
          if (wallpaperWrap) wallpaperWrap.style.display = 'block';
          if (wallpaperImg && wallpaperImg.getAttribute('src') !== wallpaperAsset.dataUrl) {
            wallpaperImg.src = wallpaperAsset.dataUrl;
          }
        } else {
          if (wallpaperWrap) wallpaperWrap.style.display = 'none';
          if (wallpaperImg) wallpaperImg.removeAttribute('src');
          hostEl.style.display = 'none';
        }
        return;
      }

      if (bgMode === 'shader') {
        if (wallpaperWrap) wallpaperWrap.style.display = 'none';
        if (wallpaperImg) wallpaperImg.removeAttribute('src');
        hostEl.style.display = 'block';
        if (canvasEl) canvasEl.style.display = 'block';

        if (document.hidden) {
          stopRaf();
          releaseCanvasMemory();
          return;
        }

        if (hasOpenDialog()) {
          stopRaf();
          if (!lastWidth || !lastHeight) {
            renderFrame(animTime);
          }
          return;
        }

        if (isReducedMotion()) {
          stopRaf();
          renderFrame(animTime);
          renderedStaticOnce = true;
          return;
        }

        renderedStaticOnce = false;
        if (!rafId) {
          lastFrameMs = performance.now();
          renderFrame(animTime);
          rafId = requestAnimationFrame(tick);
        } else if (currentShaderKey !== resolveShaderKey(currentConfig.bgShader)) {
          renderFrame(animTime);
        }
        return;
      }

      stopRaf();
      releaseCanvasMemory();
      if (wallpaperWrap) wallpaperWrap.style.display = 'none';
      if (wallpaperImg) wallpaperImg.removeAttribute('src');
      if (canvasEl) canvasEl.style.display = 'none';
      hostEl.style.display = 'none';
    }

    function onVisibilityChange() {
      syncMode();
    }

    function onResize() {
      if (destroyed || !mounted || currentConfig.bgMode !== 'shader') return;
      if (document.hidden || hasBrowserHole()) return;
      if (isReducedMotion() || hasOpenDialog()) {
        renderFrame(animTime);
      } else {
        resizeCanvas();
      }
    }

    function onMediaChange() {
      syncMode();
    }

    function attachListeners() {
      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('resize', onResize, { passive: true });
      if (typeof window.matchMedia === 'function') {
        mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (typeof mediaQuery.addEventListener === 'function') {
          mediaQuery.addEventListener('change', onMediaChange);
        } else if (typeof mediaQuery.addListener === 'function') {
          mediaQuery.addListener(onMediaChange);
        }
      }
      if (typeof MutationObserver === 'function') {
        docObserver = new MutationObserver(function() {
          readThemeColors();
          if (currentConfig.bgMode === 'shader' && (isReducedMotion() || hasOpenDialog())) {
            renderFrame(animTime);
          }
        });
        docObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: [
            'data-theme', 'data-guise-theme', 'data-guise-accent',
            'data-guise-adaptive-palette', 'data-guise-bg-mode', 'style'
          ]
        });

        if (document.body) {
          bodyObserver = new MutationObserver(function() {
            syncMode();
          });
          bodyObserver.observe(document.body, {
            attributes: true,
            attributeFilter: ['data-has-browser-hole', 'data-has-drawer-browser-hole'],
            childList: true,
            subtree: true
          });
        }
      }
    }

    function detachListeners() {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', onMediaChange);
        } else if (typeof mediaQuery.removeListener === 'function') {
          mediaQuery.removeListener(onMediaChange);
        }
        mediaQuery = null;
      }
      if (docObserver) {
        docObserver.disconnect();
        docObserver = null;
      }
      if (bodyObserver) {
        bodyObserver.disconnect();
        bodyObserver = null;
      }
    }

    return {
      mount: function(cfg) {
        if (mounted || destroyed) return;
        mounted = true;
        currentConfig = cfg || getConfig() || {};
        if (getWallpaperAssetArg) {
          var initial = getWallpaperAssetArg();
          if (initial && typeof initial === 'object') {
            wallpaperAsset = { id: initial.id || '', dataUrl: initial.dataUrl || '' };
          }
        }
        ensureHost();
        attachListeners();
        syncMode();
      },
      update: function(cfg) {
        if (destroyed) return;
        currentConfig = cfg || getConfig() || {};
        if (!mounted) {
          this.mount(currentConfig);
          return;
        }
        if (currentConfig.bgMode === 'shader' && isReducedMotion()) {
          renderedStaticOnce = false;
        }
        syncMode();
        if (currentConfig.bgMode === 'shader' && !document.hidden && !hasBrowserHole()) {
          renderFrame(animTime);
        }
      },
      setWallpaperAsset: function(asset) {
        if (asset && typeof asset === 'object') {
          wallpaperAsset = {
            id: typeof asset.id === 'string' ? asset.id : '',
            dataUrl: typeof asset.dataUrl === 'string' ? asset.dataUrl : ''
          };
        } else {
          wallpaperAsset = { id: '', dataUrl: '' };
        }
        if (mounted && !destroyed) {
          syncMode();
        }
      },
      destroy: function() {
        if (destroyed) return;
        destroyed = true;
        mounted = false;
        stopRaf();
        detachListeners();
        if (canvasEl) {
          canvasEl.removeEventListener('webglcontextlost', onContextLost, false);
          canvasEl.removeEventListener('webglcontextrestored', onContextRestored, false);
        }
        releaseCanvasMemory();
        disposeWebglResources();
        impastoCanvases = { dark: null, light: null };
        if (hostEl && hostEl.parentNode) {
          hostEl.parentNode.removeChild(hostEl);
        }
        hostEl = null;
        wallpaperWrap = null;
        wallpaperImg = null;
        canvasEl = null;
        scrimEl = null;
        gl = null;
        ctx2d = null;
      }
    };
  };
})(typeof __modules !== 'undefined' ? __modules : {});

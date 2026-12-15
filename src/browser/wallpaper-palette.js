(function(root) {
  'use strict';

  var DEFAULT_DARK_PALETTE = {
    mode: 'dark',
    primary: '#3B82F6',
    secondary: '#9B72CB',
    surface: '#13161E',
    c1: '#4285F4',
    c2: '#9B72CB',
    c3: '#EA4335',
    c4: '#FBBC04'
  };

  var DEFAULT_LIGHT_PALETTE = {
    mode: 'light',
    primary: '#2563EB',
    secondary: '#7C3AED',
    surface: '#F4F7FB',
    c1: '#2563EB',
    c2: '#7C3AED',
    c3: '#EA4335',
    c4: '#D97706'
  };

  function clamp(val, min, max) {
    return val < min ? min : (val > max ? max : val);
  }

  function normalizeHex(raw) {
    if (typeof raw !== 'string') return '';
    var s = raw.trim();
    if (s.charAt(0) === '#') s = s.slice(1);
    if (/^[0-9a-fA-F]{6}$/.test(s)) {
      return '#' + s.toUpperCase();
    }
    if (/^[0-9a-fA-F]{3}$/.test(s)) {
      var r = s.charAt(0);
      var g = s.charAt(1);
      var b = s.charAt(2);
      return '#' + (r + r + g + g + b + b).toUpperCase();
    }
    return '';
  }

  function hexToRgb(hex) {
    var norm = normalizeHex(hex);
    if (!norm) return { r: 0, g: 0, b: 0 };
    return {
      r: parseInt(norm.slice(1, 3), 16),
      g: parseInt(norm.slice(3, 5), 16),
      b: parseInt(norm.slice(5, 7), 16)
    };
  }

  function componentToHex(n) {
    var v = clamp(Math.round(n), 0, 255);
    return (v < 16 ? '0' : '') + v.toString(16).toUpperCase();
  }

  function rgbToHex(r, g, b) {
    return '#' + componentToHex(r) + componentToHex(g) + componentToHex(b);
  }

  function hexToRgba(hex, alpha) {
    var rgb = hexToRgb(hex);
    var a = clamp(Number(alpha), 0, 1);
    return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + Number(a.toFixed(3)) + ')';
  }

  function rgbToHsl(r, g, b) {
    var r0 = r / 255;
    var g0 = g / 255;
    var b0 = b / 255;
    var max = Math.max(r0, g0, b0);
    var min = Math.min(r0, g0, b0);
    var h = 0;
    var s = 0;
    var l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r0) h = (g0 - b0) / d + (g0 < b0 ? 6 : 0);
      else if (max === g0) h = (b0 - r0) / d + 2;
      else h = (r0 - g0) / d + 4;
      h *= 60;
    }
    return { h: h, s: s * 100, l: l * 100 };
  }

  function hslToHex(h, s, l) {
    var hn = ((h % 360) + 360) % 360;
    var sn = clamp(s, 0, 100) / 100;
    var ln = clamp(l, 0, 100) / 100;
    var c = (1 - Math.abs(2 * ln - 1)) * sn;
    var x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
    var m = ln - c / 2;
    var r1 = 0;
    var g1 = 0;
    var b1 = 0;
    if (hn < 60) { r1 = c; g1 = x; }
    else if (hn < 120) { r1 = x; g1 = c; }
    else if (hn < 180) { g1 = c; b1 = x; }
    else if (hn < 240) { g1 = x; b1 = c; }
    else if (hn < 300) { r1 = x; b1 = c; }
    else { r1 = c; b1 = x; }
    return rgbToHex((r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255);
  }

  function relativeLuminanceRgb(r, g, b) {
    function lin(v) {
      var c = v / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function relativeLuminance(hex) {
    var norm = normalizeHex(hex);
    if (!norm) return 0;
    var rgb = hexToRgb(norm);
    return relativeLuminanceRgb(rgb.r, rgb.g, rgb.b);
  }

  function contrastRatio(hexA, hexB) {
    var la = relativeLuminance(hexA);
    var lb = relativeLuminance(hexB);
    var hi = Math.max(la, lb);
    var lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  function hueDistance(h1, h2) {
    var d = Math.abs(((h1 - h2) % 360 + 540) % 360 - 180);
    return d;
  }

  function cloneFallbackPalette(isLight) {
    var src = isLight ? DEFAULT_LIGHT_PALETTE : DEFAULT_DARK_PALETTE;
    return {
      mode: src.mode,
      primary: src.primary,
      secondary: src.secondary,
      surface: src.surface,
      c1: src.c1,
      c2: src.c2,
      c3: src.c3,
      c4: src.c4
    };
  }

  function extractPaletteFromPixels(rgbaData, width, height) {
    var w = Math.floor(Number(width) || 0);
    var h = Math.floor(Number(height) || 0);
    if (!rgbaData || !rgbaData.length || w <= 0 || h <= 0) {
      return cloneFallbackPalette(false);
    }

    var totalPixels = w * h;
    var stride = totalPixels > 16384 ? Math.max(1, Math.floor(Math.sqrt(totalPixels / 4096))) : 1;
    var cxMin = w * 0.2;
    var cxMax = w * 0.8;
    var cyMin = h * 0.2;
    var cyMax = h * 0.8;

    var lumSum = 0;
    var weightSum = 0;
    var buckets = Object.create(null);
    var maxLen = rgbaData.length;

    var y;
    var x;
    for (y = 0; y < h; y += stride) {
      var inY = y >= cyMin && y <= cyMax;
      for (x = 0; x < w; x += stride) {
        var idx = (y * w + x) * 4;
        if (idx + 3 >= maxLen) continue;
        var a = rgbaData[idx + 3];
        if (a < 16) continue;
        var r = rgbaData[idx];
        var g = rgbaData[idx + 1];
        var b = rgbaData[idx + 2];
        var wt = (inY && x >= cxMin && x <= cxMax) ? 1.5 : 1.0;

        lumSum += relativeLuminanceRgb(r, g, b) * wt;
        weightSum += wt;

        var key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        var bucket = buckets[key];
        if (!bucket) {
          buckets[key] = {
            key: key,
            rSum: r * wt,
            gSum: g * wt,
            bSum: b * wt,
            w: wt
          };
        } else {
          bucket.rSum += r * wt;
          bucket.gSum += g * wt;
          bucket.bSum += b * wt;
          bucket.w += wt;
        }
      }
    }

    if (weightSum <= 0) {
      return cloneFallbackPalette(false);
    }

    var avgLum = lumSum / weightSum;
    var mode = avgLum > 0.44 ? 'light' : 'dark';
    var isLight = mode === 'light';

    var bucketList = [];
    var keys = Object.keys(buckets);
    var i;
    for (i = 0; i < keys.length; i++) {
      var bk = buckets[keys[i]];
      bucketList.push({
        key: bk.key,
        r: bk.rSum / bk.w,
        g: bk.gSum / bk.w,
        b: bk.bSum / bk.w,
        w: bk.w
      });
    }

    bucketList.sort(function(a, b) {
      if (b.w !== a.w) return b.w - a.w;
      return a.key - b.key;
    });

    var k = Math.min(6, bucketList.length);
    var centroids = [];
    centroids.push({ r: bucketList[0].r, g: bucketList[0].g, b: bucketList[0].b });

    var seedPoolSize = Math.min(bucketList.length, 160);
    var cIdx;
    for (cIdx = 1; cIdx < k; cIdx++) {
      var bestIdx = cIdx;
      var bestScore = -1;
      for (i = 0; i < seedPoolSize; i++) {
        var cand = bucketList[i];
        var minDist = 1e12;
        var j;
        for (j = 0; j < centroids.length; j++) {
          var dr = cand.r - centroids[j].r;
          var dg = cand.g - centroids[j].g;
          var db = cand.b - centroids[j].b;
          var d2 = dr * dr + dg * dg + db * db;
          if (d2 < minDist) minDist = d2;
        }
        var score = minDist * Math.pow(cand.w, 0.25);
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      centroids.push({
        r: bucketList[bestIdx].r,
        g: bucketList[bestIdx].g,
        b: bucketList[bestIdx].b
      });
    }

    var iter;
    var clusterWeights = [];
    for (iter = 0; iter < 10; iter++) {
      var sums = [];
      for (cIdx = 0; cIdx < k; cIdx++) {
        sums.push({ r: 0, g: 0, b: 0, w: 0 });
      }
      for (i = 0; i < bucketList.length; i++) {
        var pt = bucketList[i];
        var nearest = 0;
        var nearestDist = 1e12;
        for (cIdx = 0; cIdx < k; cIdx++) {
          var dr2 = pt.r - centroids[cIdx].r;
          var dg2 = pt.g - centroids[cIdx].g;
          var db2 = pt.b - centroids[cIdx].b;
          var dist2 = dr2 * dr2 + dg2 * dg2 + db2 * db2;
          if (dist2 < nearestDist) {
            nearestDist = dist2;
            nearest = cIdx;
          }
        }
        sums[nearest].r += pt.r * pt.w;
        sums[nearest].g += pt.g * pt.w;
        sums[nearest].b += pt.b * pt.w;
        sums[nearest].w += pt.w;
      }

      var shift = 0;
      for (cIdx = 0; cIdx < k; cIdx++) {
        if (sums[cIdx].w > 0) {
          var nr = sums[cIdx].r / sums[cIdx].w;
          var ng = sums[cIdx].g / sums[cIdx].w;
          var nb = sums[cIdx].b / sums[cIdx].w;
          shift += Math.abs(nr - centroids[cIdx].r) + Math.abs(ng - centroids[cIdx].g) + Math.abs(nb - centroids[cIdx].b);
          centroids[cIdx].r = nr;
          centroids[cIdx].g = ng;
          centroids[cIdx].b = nb;
        }
        clusterWeights[cIdx] = sums[cIdx].w;
      }
      if (shift < 0.5) break;
    }

    var clusters = [];
    for (cIdx = 0; cIdx < k; cIdx++) {
      if (clusterWeights[cIdx] > 0) {
        var cr = clamp(Math.round(centroids[cIdx].r), 0, 255);
        var cg = clamp(Math.round(centroids[cIdx].g), 0, 255);
        var cb = clamp(Math.round(centroids[cIdx].b), 0, 255);
        clusters.push({
          r: cr,
          g: cg,
          b: cb,
          hex: rgbToHex(cr, cg, cb),
          hsl: rgbToHsl(cr, cg, cb),
          w: clusterWeights[cIdx]
        });
      }
    }

    clusters.sort(function(a, b) {
      if (b.w !== a.w) return b.w - a.w;
      return a.hex < b.hex ? -1 : (a.hex > b.hex ? 1 : 0);
    });

    if (!clusters.length) {
      return cloneFallbackPalette(isLight);
    }

    var surfaceHex = clusters[0].hex;

    var bestPrimary = null;
    var bestPrimaryScore = -1e9;
    for (i = 0; i < clusters.length; i++) {
      var cl = clusters[i];
      var s = cl.hsl.s;
      var l = cl.hsl.l;
      var share = cl.w / weightSum;
      var lightScore = 1 - Math.abs(l - 54) / 54;
      var penalty = 0;
      if (l < 15 || l > 90) penalty += 50;
      if (s < 16) penalty += 40;
      var pScore = s * 1.45 + lightScore * 32 + Math.log(1 + share * 24) * 8 - penalty;
      if (pScore > bestPrimaryScore) {
        bestPrimaryScore = pScore;
        bestPrimary = cl;
      }
    }

    var primaryHsl;
    var primaryHex;
    if (!bestPrimary || bestPrimary.hsl.s < 12) {
      var baseH = clusters[0].hsl.s >= 5 ? clusters[0].hsl.h : 217;
      primaryHsl = { h: baseH, s: 64, l: isLight ? 44 : 58 };
      primaryHex = hslToHex(primaryHsl.h, primaryHsl.s, primaryHsl.l);
    } else {
      primaryHsl = {
        h: bestPrimary.hsl.h,
        s: clamp(bestPrimary.hsl.s, 30, 92),
        l: clamp(bestPrimary.hsl.l, isLight ? 30 : 38, isLight ? 56 : 68)
      };
      primaryHex = hslToHex(primaryHsl.h, primaryHsl.s, primaryHsl.l);
    }

    var bestSecondary = null;
    var bestSecScore = -1e9;
    for (i = 0; i < clusters.length; i++) {
      var cl2 = clusters[i];
      var hDiff = hueDistance(cl2.hsl.h, primaryHsl.h);
      if (hDiff < 35) continue;
      if (cl2.hsl.s < 14 || cl2.hsl.l < 14 || cl2.hsl.l > 90) continue;
      var sScore = cl2.hsl.s * 1.1 + hDiff * 0.35 + (cl2.w / weightSum) * 20;
      if (sScore > bestSecScore) {
        bestSecScore = sScore;
        bestSecondary = cl2;
      }
    }

    var secondaryHsl;
    var secondaryHex;
    if (bestSecondary) {
      secondaryHsl = {
        h: bestSecondary.hsl.h,
        s: clamp(bestSecondary.hsl.s, 28, 90),
        l: clamp(bestSecondary.hsl.l, isLight ? 32 : 40, isLight ? 58 : 70)
      };
      secondaryHex = hslToHex(secondaryHsl.h, secondaryHsl.s, secondaryHsl.l);
    } else {
      secondaryHsl = {
        h: (primaryHsl.h + 44) % 360,
        s: clamp(primaryHsl.s * 0.92, 34, 86),
        l: clamp(primaryHsl.l + (isLight ? -2 : 4), 34, 68)
      };
      secondaryHex = hslToHex(secondaryHsl.h, secondaryHsl.s, secondaryHsl.l);
    }

    function toPrismColor(hslObj) {
      return hslToHex(
        hslObj.h,
        clamp(hslObj.s, 40, 92),
        clamp(hslObj.l, isLight ? 36 : 46, isLight ? 60 : 72)
      );
    }

    var spectrum = [primaryHsl, secondaryHsl];
    for (i = 0; i < clusters.length && spectrum.length < 4; i++) {
      var candCl = clusters[i];
      if (candCl.hsl.s < 16 || candCl.hsl.l < 16 || candCl.hsl.l > 88) continue;
      var tooClose = false;
      var sIdx;
      for (sIdx = 0; sIdx < spectrum.length; sIdx++) {
        if (hueDistance(candCl.hsl.h, spectrum[sIdx].h) < 26) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        spectrum.push(candCl.hsl);
      }
    }

    var fallbackOffsets = [135, 295, 72, 210, 48, 175, 255];
    var offIdx = 0;
    while (spectrum.length < 4 && offIdx < 16) {
      var nextHue = (primaryHsl.h + fallbackOffsets[offIdx % fallbackOffsets.length] + Math.floor(offIdx / fallbackOffsets.length) * 29) % 360;
      offIdx++;
      var tooCloseFb = false;
      var fbCheckIdx;
      for (fbCheckIdx = 0; fbCheckIdx < spectrum.length; fbCheckIdx++) {
        if (hueDistance(nextHue, spectrum[fbCheckIdx].h) < 26) {
          tooCloseFb = true;
          break;
        }
      }
      if (tooCloseFb) continue;
      spectrum.push({
        h: nextHue,
        s: clamp(primaryHsl.s * 0.9, 44, 88),
        l: clamp(primaryHsl.l + (spectrum.length % 2 === 0 ? 4 : -4), 40, 70)
      });
    }

    return {
      mode: mode,
      primary: primaryHex,
      secondary: secondaryHex,
      surface: surfaceHex,
      c1: toPrismColor(spectrum[0]),
      c2: toPrismColor(spectrum[1]),
      c3: toPrismColor(spectrum[2]),
      c4: toPrismColor(spectrum[3])
    };
  }

  function extractPaletteFromImage(imgEl) {
    if (!imgEl || typeof document === 'undefined') {
      return cloneFallbackPalette(false);
    }
    try {
      var canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      var ctx = canvas.getContext('2d');
      if (!ctx) return cloneFallbackPalette(false);
      ctx.drawImage(imgEl, 0, 0, 64, 64);
      var imgData = ctx.getImageData(0, 0, 64, 64);
      return extractPaletteFromPixels(imgData.data, 64, 64);
    } catch (_) {
      return cloneFallbackPalette(false);
    }
  }

  function compressImageFile(file, opts, callback) {
    if (typeof opts === 'function') {
      callback = opts;
      opts = {};
    }
    if (typeof callback !== 'function') return;
    if (!file || typeof FileReader === 'undefined' || typeof Image === 'undefined' || typeof document === 'undefined') {
      callback(new Error('Unsupported environment or missing file'));
      return;
    }

    var maxEdge = opts && opts.maxEdge > 0 ? Number(opts.maxEdge) : 1920;
    var quality = opts && opts.quality > 0 && opts.quality <= 1 ? Number(opts.quality) : 0.86;

    var reader = new FileReader();
    reader.onerror = function() {
      callback(reader.error || new Error('Failed to read image file'));
    };
    reader.onload = function() {
      var img = new Image();
      img.onerror = function() {
        callback(new Error('Failed to decode image'));
      };
      img.onload = function() {
        try {
          var srcW = img.naturalWidth || img.width || 1;
          var srcH = img.naturalHeight || img.height || 1;
          var longest = Math.max(srcW, srcH);
          var scale = longest > maxEdge ? maxEdge / longest : 1;
          var targetW = Math.max(1, Math.round(srcW * scale));
          var targetH = Math.max(1, Math.round(srcH * scale));

          var canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          var ctx = canvas.getContext('2d');
          if (!ctx) {
            callback(new Error('Canvas 2D context unavailable'));
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);

          var dataUrl = canvas.toDataURL('image/webp', quality);
          if (!dataUrl || dataUrl.indexOf('data:image/webp') !== 0) {
            dataUrl = canvas.toDataURL('image/jpeg', quality);
          }

          var palette = extractPaletteFromImage(img);
          callback(null, {
            dataUrl: dataUrl,
            width: targetW,
            height: targetH,
            palette: palette
          });
        } catch (err) {
          callback(err);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function ensureContrast(fgHex, bgHex, minRatio, isLightBg) {
    var fg = normalizeHex(fgHex) || (isLightBg ? '#0F172A' : '#F2F2F5');
    if (contrastRatio(fg, bgHex) >= minRatio) return fg;
    var rgb = hexToRgb(fg);
    var hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    var dir = isLightBg ? -1 : 1;
    var step;
    for (step = 1; step <= 40; step++) {
      var nextL = clamp(hsl.l + dir * step * 2.5, 0, 100);
      var cand = hslToHex(hsl.h, hsl.s, nextL);
      if (contrastRatio(cand, bgHex) >= minRatio) return cand;
    }
    var fallback = isLightBg ? '#09090B' : '#FFFFFF';
    if (contrastRatio(fallback, bgHex) >= minRatio) return fallback;
    var altFallback = isLightBg ? '#FFFFFF' : '#000000';
    return contrastRatio(fallback, bgHex) >= contrastRatio(altFallback, bgHex) ? fallback : altFallback;
  }

  function deriveAdaptiveVars(palette, opts) {
    var options = opts && typeof opts === 'object' ? opts : {};
    var tintRaw = Number(options.tintStrength);
    var tintStrength = isFinite(tintRaw) ? clamp(tintRaw, 0, 100) : 75;
    var t = tintStrength / 100;
    var toneMode = options.toneMode || 'auto';
    var baseIsLight = Boolean(options.baseIsLight);

    var pal = palette && typeof palette === 'object' ? palette : null;
    var isLight = toneMode === 'light'
      ? true
      : (toneMode === 'dark' ? false : (pal && pal.mode ? pal.mode === 'light' : baseIsLight));

    var rawSurface = (pal && normalizeHex(pal.surface)) || (isLight ? '#F4F7FB' : '#0B0B0E');
    var surfRgb = hexToRgb(rawSurface);
    var surfHsl = rgbToHsl(surfRgb.r, surfRgb.g, surfRgb.b);
    var h = surfHsl.h;
    var satScale = surfHsl.s < 3 ? 0.35 : 1;

    var tonal0;
    var tonal1;
    var tonal2;
    var tonal3;
    var tonal4;
    var bodyBackground;
    var shell;
    var shellCanvas;
    var background;
    var content;
    var sidebar;
    var card;
    var cardBorder;
    var border;
    var muted;
    var secondary;
    var popover;
    var popoverForeground;
    var foreground;
    var secondaryForeground;
    var mutedForeground;
    var placeholder;
    var scrim;
    var cg;
    var pillBg;
    var bubble;
    var popoverBg;
    var menuBg;
    var menuBd;
    var codeBg;

    if (!isLight) {
      var darkSat = (4 + 11 * t) * satScale;
      tonal0 = hslToHex(h, darkSat, 4.5);
      tonal1 = hslToHex(h, darkSat, 6.5);
      tonal2 = hslToHex(h, darkSat, 9.5);
      tonal3 = hslToHex(h, darkSat, 13.0);
      tonal4 = hslToHex(h, darkSat, 17.0);

      bodyBackground = hslToHex(h, darkSat, 5.5);
      shell = bodyBackground;
      shellCanvas = tonal0;
      background = bodyBackground;
      content = hslToHex(h, darkSat, 6.8);
      sidebar = hslToHex(h, darkSat, 4.8);
      card = hslToHex(h, darkSat, 9.5);
      muted = hslToHex(h, darkSat, 13.0);
      secondary = muted;
      codeBg = hslToHex(h, darkSat * 0.85, 6.2);

      var darkTintEdge = hslToHex(h, Math.min(30, darkSat + 10), 86);
      cardBorder = hexToRgba(darkTintEdge, 0.085);
      border = hexToRgba(darkTintEdge, 0.06);
      popover = hexToRgba(hslToHex(h, darkSat, 10.5), 0.94);
      popoverBg = popover;
      menuBg = hexToRgba(hslToHex(h, darkSat, 7.5), 0.95);
      menuBd = hexToRgba(darkTintEdge, 0.12);
      cg = hexToRgba(card, 0.96);
      pillBg = hexToRgba(hslToHex(h, darkSat, 14.0), 0.80);
      bubble = hexToRgba('#FFFFFF', 0.06);
      scrim = hexToRgba(tonal0, 0.75);

      foreground = ensureContrast(hslToHex(h, Math.min(12, darkSat * 0.6), 95), background, 7.0, false);
      popoverForeground = foreground;
      secondaryForeground = ensureContrast(hslToHex(h, Math.min(14, darkSat * 0.7), 78), background, 4.5, false);
      mutedForeground = ensureContrast(hslToHex(h, Math.min(12, darkSat * 0.6), 62), background, 4.5, false);
      placeholder = hslToHex(h, Math.min(10, darkSat * 0.5), 48);
    } else {
      var lightSat = (5 + 13 * t) * satScale;
      tonal0 = hslToHex(h, lightSat, 91.5);
      tonal1 = hslToHex(h, lightSat, 96.5);
      tonal2 = hslToHex(h, Math.max(3, lightSat * 0.45), 99.2);
      tonal3 = hslToHex(h, lightSat, 93.8);
      tonal4 = '#FFFFFF';

      bodyBackground = hslToHex(h, lightSat, 96.2);
      shell = bodyBackground;
      shellCanvas = tonal0;
      background = bodyBackground;
      content = bodyBackground;
      sidebar = hslToHex(h, lightSat, 92.6);
      card = hslToHex(h, Math.max(3, lightSat * 0.4), 99.2);
      muted = hslToHex(h, lightSat, 92.2);
      secondary = muted;
      codeBg = hslToHex(h, lightSat * 0.65, 97.6);

      var lightTintEdge = hslToHex(h, Math.min(30, lightSat + 10), 16);
      cardBorder = hexToRgba(lightTintEdge, 0.13);
      border = hexToRgba(lightTintEdge, 0.09);
      popover = 'rgba(255, 255, 255, 0.96)';
      popoverBg = popover;
      menuBg = hexToRgba(hslToHex(h, Math.max(3, lightSat * 0.4), 99.0), 0.975);
      menuBd = hexToRgba(lightTintEdge, 0.12);
      cg = 'rgba(255, 255, 255, 0.96)';
      pillBg = hexToRgba(hslToHex(h, lightSat, 90.0), 0.82);
      bubble = hslToHex(h, lightSat, 93.0);
      scrim = hexToRgba(lightTintEdge, 0.28);

      foreground = ensureContrast(hslToHex(h, Math.min(24, lightSat + 6), 11), background, 7.0, true);
      popoverForeground = foreground;
      secondaryForeground = ensureContrast(hslToHex(h, Math.min(20, lightSat + 4), 26), background, 4.5, true);
      mutedForeground = ensureContrast(hslToHex(h, Math.min(18, lightSat + 4), 38), background, 4.5, true);
      placeholder = hslToHex(h, Math.min(16, lightSat + 2), 46);
    }

    var rawPrimary = (pal && normalizeHex(pal.primary)) || (isLight ? '#2563EB' : '#3B82F6');
    var primary = ensureContrast(rawPrimary, background, 4.5, isLight);
    var pRgb = hexToRgb(primary);
    var pHsl = rgbToHsl(pRgb.r, pRgb.g, pRgb.b);

    var cLight = contrastRatio('#FFFFFF', primary);
    var cDark = contrastRatio('#0B0B0E', primary);
    var primaryForeground = cDark >= cLight ? '#0B0B0E' : '#FFFFFF';
    if (Math.max(cLight, cDark) < 4.5) {
      var stepDir = isLight ? -1 : 1;
      var k;
      for (k = 1; k <= 12; k++) {
        var candP = hslToHex(pHsl.h, pHsl.s, clamp(pHsl.l + stepDir * k * 2, 10, 90));
        if (contrastRatio(candP, background) >= 4.5) {
          var cl2 = contrastRatio('#FFFFFF', candP);
          var cd2 = contrastRatio('#0B0B0E', candP);
          if (Math.max(cl2, cd2) >= 4.5) {
            primary = candP;
            primaryForeground = cd2 >= cl2 ? '#0B0B0E' : '#FFFFFF';
            break;
          }
        }
      }
      if (Math.max(contrastRatio('#FFFFFF', primary), contrastRatio('#0B0B0E', primary)) < 4.5) {
        var cBlack = contrastRatio('#000000', primary);
        var cWhite = contrastRatio('#FFFFFF', primary);
        primaryForeground = cBlack >= cWhite ? '#000000' : '#FFFFFF';
      }
    }

    var linkSeedL = isLight
      ? clamp(pHsl.l - 8, 18, 46)
      : clamp(pHsl.l + 10, 56, 86);
    var link = ensureContrast(hslToHex(pHsl.h, pHsl.s, linkSeedL), background, 4.5, isLight);

    var c1 = (pal && normalizeHex(pal.c1)) || primary;
    var c2 = (pal && normalizeHex(pal.c2)) || (pal && normalizeHex(pal.secondary)) || hslToHex(pHsl.h + 36, Math.max(45, pHsl.s), clamp(pHsl.l, 42, 68));
    var c3 = (pal && normalizeHex(pal.c3)) || hslToHex(pHsl.h + 140, Math.max(45, pHsl.s), clamp(pHsl.l, 42, 68));
    var c4 = (pal && normalizeHex(pal.c4)) || hslToHex(pHsl.h - 42, Math.max(45, pHsl.s), clamp(pHsl.l, 42, 68));
    var prism = '#FFFFFFF0, ' + c1 + ' 24%, ' + c2 + ' 50%, ' + c3 + ' 75%, ' + c4 + ' 92%, transparent';

    return {
      isLight: isLight,
      tonal0: tonal0,
      tonal1: tonal1,
      tonal2: tonal2,
      tonal3: tonal3,
      tonal4: tonal4,
      bodyBackground: bodyBackground,
      shell: shell,
      shellCanvas: shellCanvas,
      background: background,
      content: content,
      sidebar: sidebar,
      card: card,
      cardBorder: cardBorder,
      border: border,
      muted: muted,
      secondary: secondary,
      popover: popover,
      popoverForeground: popoverForeground,
      foreground: foreground,
      secondaryForeground: secondaryForeground,
      mutedForeground: mutedForeground,
      placeholder: placeholder,
      scrim: scrim,
      cg: cg,
      pillBg: pillBg,
      bubble: bubble,
      popoverBg: popoverBg,
      menuBg: menuBg,
      menuBd: menuBd,
      codeBg: codeBg,
      primary: primary,
      primaryForeground: primaryForeground,
      link: link,
      prism: prism,
      c1: c1,
      c2: c2,
      c3: c3,
      c4: c4
    };
  }

  var api = {
    normalizeHex: normalizeHex,
    relativeLuminance: relativeLuminance,
    contrastRatio: contrastRatio,
    extractPaletteFromPixels: extractPaletteFromPixels,
    extractPaletteFromImage: extractPaletteFromImage,
    compressImageFile: compressImageFile,
    deriveAdaptiveVars: deriveAdaptiveVars
  };

  if (typeof __modules !== 'undefined' && __modules) {
    __modules.wallpaperPalette = api;
  }
  if (typeof window !== 'undefined' && window) {
    window.__agyGuisePalette = api;
  }
  if (typeof globalThis !== 'undefined' && globalThis) {
    globalThis.__agyGuisePalette = api;
  }
  if (root && typeof root === 'object' && root !== (typeof __modules !== 'undefined' ? __modules : null)) {
    root.__agyGuisePalette = api;
  }
  if (typeof module !== 'undefined' && module && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

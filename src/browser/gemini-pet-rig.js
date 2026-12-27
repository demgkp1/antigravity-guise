(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof __modules !== 'undefined' && __modules) __modules.GeminiPetRig = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && typeof root === 'object') root.__agGeminiPetRig = api;
  if (typeof window !== 'undefined' && window && window !== root) window.__agGeminiPetRig = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const PET_W = 118;
  const CANVAS_CSS_W = 264;
  const CANVAS_CSS_H = 156;
  const CANVAS_DPR = 2;
  const CANVAS_PX_W = CANVAS_CSS_W * CANVAS_DPR;
  const CANVAS_PX_H = CANVAS_CSS_H * CANVAS_DPR;

  const STATIC_CROP = { sx: 96, sy: 4, sw: 528, sh: 311 };
  const STATIC_FILES = {
    rest: 'rest.png',
    drowsy: 'drowsy.png',
    sleep: 'sleep.png',
  };

  const SPRITE_MANIFEST = {
    idle: { file: 'idle_0.webp', cols: 8, rows: 6, frames: 48, frameW: 600, frameH: 400, fps: 12.13 },
    thinking: { file: 'work_think_0.webp', cols: 8, rows: 6, frames: 48, frameW: 600, frameH: 400, fps: 12.13, sustain: [27, 47] },
    streaming: { file: 'act_code_0.webp', cols: 9, rows: 8, frames: 72, frameW: 450, frameH: 300, fps: 10.5, sustain: [32, 55] },
    celebrate: { file: 'work_success_0.webp', cols: 8, rows: 6, frames: 48, frameW: 600, frameH: 400, fps: 12 },
    error: { file: 'work_error_0.webp', cols: 8, rows: 6, frames: 48, frameW: 600, frameH: 400, fps: 12 },
    boop: { file: 'click_happy_0.webp', cols: 8, rows: 6, frames: 48, frameW: 600, frameH: 400, fps: 12.13 },
  };

  const MAX_LRU_SHEETS = 1;
  const DOZE_MS = 90000;
  const PURGE_MS = 8000;
  const OPEN_CLOSE_DELAY_MS = 240;
  const BOOP_MS = Math.ceil((SPRITE_MANIFEST.boop.frames / SPRITE_MANIFEST.boop.fps) * 1000);
  const TYPE_MS = 1200;
  const WAIT_MS = 2400;
  const CEL_MS = Math.ceil((SPRITE_MANIFEST.celebrate.frames / SPRITE_MANIFEST.celebrate.fps) * 1000);

  const BLINK_MIN_MS = 3200;
  const BLINK_MAX_MS = 6200;
  const BLINK_DROWSY_1_MS = 80;
  const BLINK_SLEEP_MS = 140;
  const BLINK_DROWSY_2_MS = 70;

  const STATES = new Set(['idle', 'typing', 'thinking', 'streaming', 'celebrate', 'error', 'awaiting', 'doze']);
  const IDLE_STATIC_STATES = new Set(['idle', 'typing', 'awaiting']);
  const WEBP_ACTION_STATES = new Set(['thinking', 'streaming', 'celebrate', 'error']);
  const EFFORTS = new Set(['low', 'medium', 'high', 'xhigh']);
  const BLURS = ['off', 'light', 'standard', 'rich'];
  const AURAS = [0, 45, 65, 90];
  const OWN_ATTRS = [
    ['translate', 'no'],
    ['data-no-translate', 'true'],
    ['data-ag-localization-skip', 'true'],
    ['data-agy-no-translate', 'true'],
    ['data-antigravity-zh-skip', '1'],
    ['data-ag-owned', '1'],
    ['data-agy-guise-own', '1'],
  ];

  function markOwned(el) {
    if (el && typeof el.setAttribute === 'function') {
      for (let i = 0; i < OWN_ATTRS.length; i += 1) el.setAttribute(OWN_ATTRS[i][0], OWN_ATTRS[i][1]);
    }
    return el;
  }

  function isImageReady(img) {
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  function releaseImage(img) {
    if (!img) return;
    img.onload = null;
    img.onerror = null;
    try { img.src = ''; } catch {}
  }

  function mountGeminiPetStage(hostEl, options) {
    if (!hostEl) return null;
    const opts = options && typeof options === 'object' ? options : {};
    const doc = hostEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    const getConfig = typeof opts.getConfig === 'function' ? opts.getConfig : () => ({});
    const getAssetOrigin = typeof opts.getAssetOrigin === 'function' ? opts.getAssetOrigin : () => '';

    let destroyed = false;
    let state = 'idle';
    let effort = EFFORTS.has(opts.effort) ? opts.effort : 'medium';
    let yieldMode = opts.yieldMode === 'peek' ? 'peek' : 'none';
    let camp = opts.camp || 'gemini';
    let explicitRm = Boolean(opts.reducedMotion);
    let sysRm = false;
    let winBlurred = false;
    let hole = false;
    let paused = false;

    let posX = 0;
    let userDragged = false;
    let dragging = false;
    let dragMoved = false;
    let dragPid = null;
    let dragX0 = 0;
    let dragPos0 = 0;
    let pendX = null;
    let lastPointerBoopAt = 0;

    let dozeTimer = 0;
    let transTimer = 0;
    let transState = null;
    let boopTimer = 0;
    let boopActive = false;
    let blinkTimer = 0;
    let blinkStep = 0;
    let spriteTimer = 0;
    let purgeTimer = 0;
    let openCloseTimer = 0;
    let dragRaf = 0;

    let activeSheet = null;
    let spriteFrame = 0;
    const staticCache = Object.create(null);

    const rootEl = markOwned(doc.createElement('div'));
    rootEl.className = 'ag-guise-gemini-pet';
    rootEl.setAttribute('data-state', state);
    rootEl.setAttribute('data-effort', effort);
    rootEl.setAttribute('data-yield', yieldMode);
    rootEl.setAttribute('data-camp', camp);

    const bridgeEl = markOwned(doc.createElement('div'));
    bridgeEl.className = 'ag-gemini-bridge';

    const orbsEl = markOwned(doc.createElement('div'));
    orbsEl.className = 'ag-gemini-halo-orbs';
    for (const [act, lbl] of [
      ['blur', 'Toggle Surface Blur'],
      ['aura', 'Cycle Aura Brightness'],
      ['bg', 'Toggle Shader Background'],
      ['settings', 'Open Appearance Settings'],
    ]) {
      const btn = markOwned(doc.createElement('button'));
      btn.type = 'button';
      btn.className = 'ag-gemini-orb';
      btn.setAttribute('data-action', act);
      btn.setAttribute('aria-label', lbl);
      btn.title = lbl;
      orbsEl.appendChild(btn);
    }

    const catBtn = markOwned(doc.createElement('button'));
    catBtn.type = 'button';
    catBtn.className = 'ag-gemini-cat';
    catBtn.setAttribute('aria-label', 'Gemini Mascot');

    const canvasEl = markOwned(doc.createElement('canvas'));
    canvasEl.className = 'ag-gemini-canvas';
    canvasEl.width = CANVAS_PX_W;
    canvasEl.height = CANVAS_PX_H;
    canvasEl.setAttribute('width', String(CANVAS_PX_W));
    canvasEl.setAttribute('height', String(CANVAS_PX_H));
    catBtn.appendChild(canvasEl);

    rootEl.appendChild(bridgeEl);
    rootEl.appendChild(orbsEl);
    rootEl.appendChild(catBtn);
    hostEl.appendChild(rootEl);

    let ctx = null;
    try {
      if (typeof canvasEl.getContext === 'function') {
        ctx = canvasEl.getContext('2d');
      }
    } catch {
      ctx = null;
    }

    const resolveAssetUrl = (filename) => {
      let origin = '';
      try {
        origin = String(getAssetOrigin() || '').trim();
      } catch {
        origin = '';
      }
      if (!origin) return '';
      return `${origin.replace(/\/+$/, '')}/assets/gemini-pet/${filename}`;
    };

    const getImageCtor = () => {
      if (win && typeof win.Image === 'function') return win.Image;
      if (typeof Image === 'function') return Image;
      return null;
    };

    const drawStaticImage = (img) => {
      if (destroyed || !ctx || !isImageReady(img)) return false;
      try {
        if (typeof ctx.setTransform === 'function') {
          ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        }
        ctx.clearRect(0, 0, CANVAS_CSS_W, CANVAS_CSS_H);
        ctx.drawImage(
          img,
          STATIC_CROP.sx,
          STATIC_CROP.sy,
          STATIC_CROP.sw,
          STATIC_CROP.sh,
          0,
          0,
          CANVAS_CSS_W,
          CANVAS_CSS_H,
        );
        return true;
      } catch {
        return false;
      }
    };

    const drawSpriteFrame = (img, spec, frameIdx) => {
      if (destroyed || !ctx || !spec || !isImageReady(img)) return false;
      const clamped = Math.max(0, Math.min(spec.frames - 1, frameIdx));
      const col = clamped % spec.cols;
      const row = Math.floor(clamped / spec.cols);
      const fw = spec.frameW;
      const fh = spec.frameH;
      const sxOff = Math.round((fw * 80) / 600);
      const syOff = Math.round((fh * 3) / 400);
      const sw = Math.round((fw * 440) / 600);
      const sh = Math.round((fh * 259) / 400);
      const sx = col * fw + sxOff;
      const sy = row * fh + syOff;
      try {
        if (typeof ctx.setTransform === 'function') {
          ctx.setTransform(CANVAS_DPR, 0, 0, CANVAS_DPR, 0, 0);
        }
        ctx.clearRect(0, 0, CANVAS_CSS_W, CANVAS_CSS_H);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, CANVAS_CSS_W, CANVAS_CSS_H);
        return true;
      } catch {
        return false;
      }
    };

    const ensureStaticImage = (name, onLoadDraw) => {
      const file = STATIC_FILES[name];
      if (!file) return null;
      const url = resolveAssetUrl(file);
      if (!url) return null;

      const existing = staticCache[name];
      if (existing && existing.url === url) {
        if (existing.loaded && isImageReady(existing.img) && onLoadDraw) {
          onLoadDraw(existing.img);
        }
        return existing;
      }

      if (existing) {
        releaseImage(existing.img);
        delete staticCache[name];
      }

      const ImageCtor = getImageCtor();
      if (!ImageCtor) return null;

      const img = new ImageCtor();
      img.decoding = 'async';
      img.crossOrigin = 'anonymous';
      const entry = { name, url, img, loaded: false, failed: false };
      staticCache[name] = entry;

      const finalize = () => {
        if (destroyed || staticCache[name] !== entry) return;
        entry.loaded = true;
        if (onLoadDraw) onLoadDraw(img);
      };

      img.onload = () => {
        if (destroyed || staticCache[name] !== entry) return;
        if (typeof img.decode === 'function') {
          img.decode().then(finalize, finalize);
        } else {
          finalize();
        }
      };
      img.onerror = () => {
        if (destroyed || staticCache[name] !== entry) return;
        entry.failed = true;
      };
      img.src = url;
      return entry;
    };

    const getCurrentActionKey = () => {
      if (boopActive) return 'boop';
      if (WEBP_ACTION_STATES.has(state)) return state;
      return null;
    };

    const getDesiredStaticKey = () => {
      if (state === 'doze') return 'sleep';
      if (blinkStep === 1 || blinkStep === 3) return 'drowsy';
      if (blinkStep === 2) return 'sleep';
      return 'rest';
    };

    const purgeWebpSheet = () => {
      if (purgeTimer) {
        clearTimeout(purgeTimer);
        purgeTimer = 0;
      }
      if (!activeSheet) return;
      const oldImg = activeSheet.img;
      activeSheet = null;
      releaseImage(oldImg);
    };

    const cancelPurgeTimer = () => {
      if (purgeTimer) {
        clearTimeout(purgeTimer);
        purgeTimer = 0;
      }
    };

    const schedulePurgeTimer = () => {
      if (destroyed || purgeTimer || !activeSheet || getCurrentActionKey()) return;
      purgeTimer = setTimeout(() => {
        purgeTimer = 0;
        if (!destroyed && !getCurrentActionKey()) {
          purgeWebpSheet();
        }
      }, PURGE_MS);
    };

    const stopSpriteLoop = () => {
      if (spriteTimer) {
        clearTimeout(spriteTimer);
        spriteTimer = 0;
      }
    };

    const stopBlinkLoop = () => {
      if (blinkTimer) {
        clearTimeout(blinkTimer);
        blinkTimer = 0;
      }
      blinkStep = 0;
    };

    const drawDesiredStatic = () => {
      const staticKey = getDesiredStaticKey();
      ensureStaticImage(staticKey, (img) => {
        if (!getCurrentActionKey() && getDesiredStaticKey() === staticKey) {
          drawStaticImage(img);
        }
      });
    };

    const scheduleBlinkLoop = () => {
      stopBlinkLoop();
      if (destroyed || paused || getCurrentActionKey() || !IDLE_STATIC_STATES.has(state)) return;
      ensureStaticImage('drowsy');
      ensureStaticImage('sleep');
      const delay = Math.round(BLINK_MIN_MS + Math.random() * (BLINK_MAX_MS - BLINK_MIN_MS));
      blinkTimer = setTimeout(() => {
        blinkTimer = 0;
        if (destroyed || paused || getCurrentActionKey() || !IDLE_STATIC_STATES.has(state)) return;
        blinkStep = 1;
        drawDesiredStatic();
        blinkTimer = setTimeout(() => {
          blinkTimer = 0;
          if (destroyed || paused || getCurrentActionKey() || !IDLE_STATIC_STATES.has(state)) {
            blinkStep = 0;
            return;
          }
          blinkStep = 2;
          drawDesiredStatic();
          blinkTimer = setTimeout(() => {
            blinkTimer = 0;
            if (destroyed || paused || getCurrentActionKey() || !IDLE_STATIC_STATES.has(state)) {
              blinkStep = 0;
              return;
            }
            blinkStep = 3;
            drawDesiredStatic();
            blinkTimer = setTimeout(() => {
              blinkTimer = 0;
              blinkStep = 0;
              if (destroyed || paused || getCurrentActionKey() || !IDLE_STATIC_STATES.has(state)) return;
              drawDesiredStatic();
              scheduleBlinkLoop();
            }, BLINK_DROWSY_2_MS);
          }, BLINK_SLEEP_MS);
        }, BLINK_DROWSY_1_MS);
      }, delay);
    };

    const advanceSpriteFrame = () => {
      const actionKey = getCurrentActionKey();
      if (!actionKey) return;
      const spec = SPRITE_MANIFEST[actionKey];
      if (!spec) return;
      if (spec.sustain && Array.isArray(spec.sustain) && spec.sustain.length === 2) {
        const [sStart, sEnd] = spec.sustain;
        spriteFrame = spriteFrame >= sEnd ? sStart : spriteFrame + 1;
      } else if (actionKey === 'boop' || (actionKey === 'celebrate' && transState === 'celebrate') || (actionKey === 'error' && transState === 'error')) {
        spriteFrame = Math.min(spec.frames - 1, spriteFrame + 1);
      } else {
        spriteFrame = (spriteFrame + 1) % spec.frames;
      }
    };

    const scheduleSpriteTick = () => {
      stopSpriteLoop();
      if (destroyed || paused) return;
      const actionKey = getCurrentActionKey();
      if (!actionKey) return;
      const spec = SPRITE_MANIFEST[actionKey];
      if (!spec || !activeSheet || activeSheet.key !== actionKey || !activeSheet.loaded) return;
      const intervalMs = Math.max(16, Math.round(1000 / spec.fps));
      spriteTimer = setTimeout(() => {
        spriteTimer = 0;
        if (destroyed || paused) return;
        const curKey = getCurrentActionKey();
        if (!curKey || !activeSheet || activeSheet.key !== curKey || !activeSheet.loaded) return;
        advanceSpriteFrame();
        drawSpriteFrame(activeSheet.img, spec, spriteFrame);
        scheduleSpriteTick();
      }, intervalMs);
    };

    const ensureWebpSheet = (actionKey) => {
      const spec = SPRITE_MANIFEST[actionKey];
      if (!spec) return;
      const url = resolveAssetUrl(spec.file);
      if (!url) return;

      cancelPurgeTimer();

      if (activeSheet && activeSheet.key === actionKey && activeSheet.url === url) {
        if (activeSheet.loaded && isImageReady(activeSheet.img)) {
          drawSpriteFrame(activeSheet.img, spec, spriteFrame);
          scheduleSpriteTick();
        }
        return;
      }

      if (MAX_LRU_SHEETS <= 1) {
        purgeWebpSheet();
      }

      spriteFrame = 0;
      const ImageCtor = getImageCtor();
      if (!ImageCtor) return;

      const img = new ImageCtor();
      img.decoding = 'async';
      img.crossOrigin = 'anonymous';
      const entry = { key: actionKey, url, img, loaded: false, failed: false };
      activeSheet = entry;

      const finalize = () => {
        if (destroyed || activeSheet !== entry) return;
        entry.loaded = true;
        if (getCurrentActionKey() === actionKey) {
          drawSpriteFrame(img, spec, spriteFrame);
          scheduleSpriteTick();
        }
      };

      img.onload = () => {
        if (destroyed || activeSheet !== entry) return;
        if (typeof img.decode === 'function') {
          img.decode().then(finalize, finalize);
        } else {
          finalize();
        }
      };
      img.onerror = () => {
        if (destroyed || activeSheet !== entry) return;
        entry.failed = true;
        if (!getCurrentActionKey()) return;
        ensureStaticImage('rest', (restImg) => {
          if (getCurrentActionKey() === actionKey && activeSheet === entry && entry.failed) {
            drawStaticImage(restImg);
          }
        });
      };
      img.src = url;
    };

    const renderVisualState = () => {
      if (destroyed) return;
      const actionKey = getCurrentActionKey();
      if (actionKey) {
        stopBlinkLoop();
        cancelPurgeTimer();
        if (!activeSheet || activeSheet.key !== actionKey) {
          spriteFrame = 0;
        }
        ensureWebpSheet(actionKey);
        return;
      }

      stopSpriteLoop();
      if (state === 'doze') {
        stopBlinkLoop();
        drawDesiredStatic();
        schedulePurgeTimer();
        return;
      }

      drawDesiredStatic();
      schedulePurgeTimer();
      scheduleBlinkLoop();
    };

    const clearOpenTimer = () => {
      if (openCloseTimer) {
        clearTimeout(openCloseTimer);
        openCloseTimer = 0;
      }
    };

    const setOpen = (open) => {
      if (destroyed) return;
      clearOpenTimer();
      if (open && !dragging && yieldMode !== 'peek') {
        rootEl.classList.add('is-open');
      } else {
        rootEl.classList.remove('is-open');
      }
    };

    const scheduleCloseOpen = () => {
      clearOpenTimer();
      if (destroyed) return;
      openCloseTimer = setTimeout(() => {
        openCloseTimer = 0;
        if (!destroyed) rootEl.classList.remove('is-open');
      }, OPEN_CLOSE_DELAY_MS);
    };

    const applyYield = () => {
      if (yieldMode === 'peek') {
        hostEl.setAttribute('data-ag-mascot-peek', '1');
        setOpen(false);
      } else {
        hostEl.removeAttribute('data-ag-mascot-peek');
      }
    };

    const defaultRightX = () => {
      const w = hostEl.clientWidth > 0 ? hostEl.clientWidth : 320;
      return Math.max(12, w - PET_W - 14);
    };

    const applyPos = (x) => {
      const w = hostEl.clientWidth > 0 ? hostEl.clientWidth : 320;
      posX = Math.max(0, Math.min(Math.max(0, w - PET_W), Math.round(x)));
      const px = `${posX}px`;
      if (typeof rootEl.style.setProperty === 'function') rootEl.style.setProperty('--gemini-x', px);
      else rootEl.style['--gemini-x'] = px;
    };

    applyPos(defaultRightX());
    applyYield();

    const clearMotionTimers = () => {
      if (dozeTimer) { clearTimeout(dozeTimer); dozeTimer = 0; }
      if (transTimer) { clearTimeout(transTimer); transTimer = 0; }
      if (boopTimer) { clearTimeout(boopTimer); boopTimer = 0; }
      stopSpriteLoop();
      stopBlinkLoop();
      if (dragRaf && win?.cancelAnimationFrame) { win.cancelAnimationFrame(dragRaf); dragRaf = 0; }
    };

    const effRm = () => {
      const h = doc.documentElement;
      if (h?.getAttribute('data-ag-cs-motion') === 'off') return true;
      if (h?.getAttribute('data-ag-cs-ignore-rm') === '1') return false;
      return Boolean(explicitRm || sysRm);
    };

    const calcPaused = () => Boolean(
      destroyed ||
      doc.hidden ||
      winBlurred ||
      doc.documentElement?.getAttribute('data-ag-cs-win-blur') === '1' ||
      hole ||
      effRm(),
    );

    const schedDoze = () => {
      if (dozeTimer) { clearTimeout(dozeTimer); dozeTimer = 0; }
      if (!destroyed && !paused && state === 'idle') {
        dozeTimer = setTimeout(() => {
          dozeTimer = 0;
          if (!destroyed && !paused && state === 'idle') setRawState('doze');
        }, DOZE_MS);
      }
    };

    const stopBoop = () => {
      if (boopTimer) { clearTimeout(boopTimer); boopTimer = 0; }
      boopActive = false;
      rootEl.classList.remove('is-boop');
    };

    const syncPaused = () => {
      const next = calcPaused();
      if (next === paused && rootEl.classList.contains('is-paused') === next) return;
      paused = next;
      if (paused) {
        rootEl.classList.add('is-paused');
        clearMotionTimers();
        stopBoop();
        if (!getCurrentActionKey()) {
          drawDesiredStatic();
        }
      } else {
        rootEl.classList.remove('is-paused');
        if (state === 'idle') schedDoze();
        renderVisualState();
      }
    };

    const setRawState = (s) => {
      if (!STATES.has(s)) return;
      const changed = state !== s;
      state = s;
      rootEl.setAttribute('data-state', s);
      if (s === 'idle') schedDoze();
      else if (dozeTimer) { clearTimeout(dozeTimer); dozeTimer = 0; }
      if (changed || !getCurrentActionKey()) {
        renderVisualState();
      }
    };

    const setTrans = (s, ms) => {
      if (destroyed || !STATES.has(s)) return;
      if (transTimer) { clearTimeout(transTimer); transTimer = 0; }
      transState = s;
      setRawState(s);
      if (!paused && ms > 0) {
        transTimer = setTimeout(() => {
          transTimer = 0;
          if (!destroyed && transState === s) {
            transState = null;
            if (state === s) setRawState('idle');
          }
        }, ms);
      }
    };

    const clearTrans = () => {
      if (transTimer) { clearTimeout(transTimer); transTimer = 0; }
      transState = null;
    };

    const wake = () => {
      if (destroyed) return;
      if (state === 'doze') setRawState('idle');
      else if (state === 'idle') schedDoze();
    };

    const boop = () => {
      if (destroyed || paused) return;
      wake();
      stopBoop();
      boopActive = true;
      spriteFrame = 0;
      rootEl.classList.add('is-boop');
      renderVisualState();
      boopTimer = setTimeout(() => {
        boopTimer = 0;
        if (destroyed) return;
        boopActive = false;
        rootEl.classList.remove('is-boop');
        renderVisualState();
      }, BOOP_MS);
    };

    const onOrbClick = (ev) => {
      const btn = ev?.target?.closest?.('.ag-gemini-orb');
      if (!btn) return;
      ev.stopPropagation();
      ev.preventDefault();
      const act = btn.getAttribute('data-action');
      const guise = win?.__agyGuise || null;
      const cfg = getConfig() || {};
      if (act === 'blur') {
        guise?.applyPatch?.({ surfaceBlur: BLURS[(BLURS.indexOf(cfg.surfaceBlur || 'standard') + 1) % BLURS.length] });
      } else if (act === 'aura') {
        const cur = Number.isFinite(Number(cfg.auraBrightness)) ? Number(cfg.auraBrightness) : 65;
        guise?.applyPatch?.({ auraBrightness: AURAS.find((v) => v > cur) ?? AURAS[0] });
      } else if (act === 'bg') {
        guise?.applyPatch?.({ bgMode: cfg.bgMode === 'shader' ? 'none' : 'shader' });
      } else if (act === 'settings') {
        if (typeof guise?.openSettings === 'function') guise.openSettings();
        else guise?.toggleDrawer?.();
      }
      wake();
    };

    const onCatClick = (ev) => {
      if (destroyed) return;
      if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
      if (Date.now() - lastPointerBoopAt < 350) return;
      boop();
    };

    const onBridgeEnter = () => { setOpen(true); };
    const onBridgeLeave = (ev) => {
      const rel = ev && ev.relatedTarget;
      if (rel && typeof rootEl.contains === 'function' && rootEl.contains(rel)) return;
      scheduleCloseOpen();
    };
    const onRootEnter = () => { setOpen(true); };
    const onRootLeave = () => { scheduleCloseOpen(); };
    const onRootFocusIn = () => { setOpen(true); };
    const onRootFocusOut = (ev) => {
      const rel = ev && ev.relatedTarget;
      if (rel && typeof rootEl.contains === 'function' && rootEl.contains(rel)) return;
      scheduleCloseOpen();
    };

    const onDown = (ev) => {
      if (destroyed || (ev.button !== undefined && ev.button !== 0)) return;
      if (ev.target?.closest?.('.ag-gemini-orb')) {
        ev.stopPropagation();
        return;
      }
      dragging = true;
      dragMoved = false;
      dragPid = ev.pointerId;
      dragX0 = ev.clientX || 0;
      dragPos0 = posX;
      wake();
      try { if (dragPid !== undefined) rootEl.setPointerCapture?.(dragPid); } catch {}
    };

    const onMove = (ev) => {
      if (destroyed || !dragging || (dragPid !== null && ev.pointerId !== undefined && ev.pointerId !== dragPid)) return;
      const dx = (ev.clientX || 0) - dragX0;
      if (!dragMoved && Math.abs(dx) <= 4) return;
      if (!dragMoved) {
        dragMoved = true;
        userDragged = true;
        setOpen(false);
        rootEl.classList.add('is-dragging');
        doc.documentElement?.setAttribute('data-ag-cs-mascot-drag', '1');
      }
      pendX = dragPos0 + dx;
      if (win?.requestAnimationFrame) {
        if (!dragRaf) {
          dragRaf = win.requestAnimationFrame(() => {
            dragRaf = 0;
            if (!destroyed && pendX !== null) {
              applyPos(pendX);
              pendX = null;
            }
          });
        }
      } else {
        applyPos(pendX);
        pendX = null;
      }
    };

    const onUp = (ev) => {
      if (!dragging || (dragPid !== null && ev && ev.pointerId !== undefined && ev.pointerId !== dragPid)) return;
      const moved = dragMoved;
      dragging = false;
      dragMoved = false;
      if (pendX !== null) {
        applyPos(pendX);
        pendX = null;
      }
      rootEl.classList.remove('is-dragging');
      doc.documentElement?.removeAttribute('data-ag-cs-mascot-drag');
      try { if (dragPid !== null) rootEl.releasePointerCapture?.(dragPid); } catch {}
      dragPid = null;
      if (!moved && ev?.type === 'pointerup') {
        lastPointerBoopAt = Date.now();
        boop();
      }
    };

    const onVis = () => syncPaused();
    const onBlur = () => { winBlurred = true; syncPaused(); };
    const onFocus = () => { winBlurred = false; syncPaused(); };
    const onResize = () => { if (!destroyed) applyPos(userDragged ? posX : defaultRightX()); };

    bridgeEl.addEventListener('mouseenter', onBridgeEnter);
    bridgeEl.addEventListener('mouseleave', onBridgeLeave);
    orbsEl.addEventListener('mouseenter', onBridgeEnter);
    catBtn.addEventListener('mouseenter', onBridgeEnter);
    rootEl.addEventListener('mouseenter', onRootEnter);
    rootEl.addEventListener('mouseleave', onRootLeave);
    rootEl.addEventListener('focusin', onRootFocusIn);
    rootEl.addEventListener('focusout', onRootFocusOut);
    orbsEl.addEventListener('click', onOrbClick);
    catBtn.addEventListener('click', onCatClick);
    rootEl.addEventListener('pointerdown', onDown);
    if (win) {
      win.addEventListener('pointermove', onMove, true);
      win.addEventListener('pointerup', onUp, true);
      win.addEventListener('pointercancel', onUp, true);
      win.addEventListener('blur', onBlur);
      win.addEventListener('focus', onFocus);
      win.addEventListener('resize', onResize);
    }
    doc.addEventListener('visibilitychange', onVis);

    let rmMq = null;
    const onRmMq = (e) => {
      sysRm = Boolean((e || rmMq)?.matches);
      syncPaused();
    };
    try {
      rmMq = win?.matchMedia?.('(prefers-reduced-motion: reduce)') || null;
      sysRm = Boolean(rmMq?.matches);
      rmMq?.addEventListener?.('change', onRmMq) ?? rmMq?.addListener?.(onRmMq);
    } catch {}

    const syncHole = () => {
      hole = doc.body?.getAttribute('data-has-browser-hole') === 'true';
      syncPaused();
    };
    syncHole();

    let bodyObs = null;
    let htmlObs = null;
    let resObs = null;
    if (typeof MutationObserver === 'function') {
      if (doc.body) {
        bodyObs = new MutationObserver(syncHole);
        bodyObs.observe(doc.body, { attributes: true, attributeFilter: ['data-has-browser-hole'] });
      }
      if (doc.documentElement) {
        htmlObs = new MutationObserver(syncPaused);
        htmlObs.observe(doc.documentElement, {
          attributes: true,
          attributeFilter: ['data-ag-cs-win-blur', 'data-ag-cs-motion', 'data-ag-cs-ignore-rm'],
        });
      }
    }
    if (typeof ResizeObserver === 'function') {
      try {
        resObs = new ResizeObserver(onResize);
        resObs.observe(hostEl);
      } catch {}
    }

    syncPaused();
    if (!paused) schedDoze();
    renderVisualState();

    const inst = {
      setState(next, meta) {
        if (destroyed) return;
        let st = next;
        let info = meta && typeof meta === 'object' ? meta : null;
        if (typeof next === 'object' && next !== null) {
          info = next;
          st = typeof next.state === 'string'
            ? next.state
            : next.hasError
              ? 'error'
              : next.streaming
                ? (next.thinking ? 'thinking' : 'streaming')
                : 'idle';
        }
        if (info) {
          if (typeof info.effort === 'string' && EFFORTS.has(info.effort.toLowerCase())) {
            effort = info.effort.toLowerCase();
            rootEl.setAttribute('data-effort', effort);
          }
          if (info.yieldMode !== undefined) inst.setYield(info.yieldMode);
          if (info.camp !== undefined) inst.setCamp(info.camp);
          if (info.reducedMotion !== undefined) inst.setReducedMotion(info.reducedMotion);
        }
        if (typeof st === 'string' && STATES.has(st)) {
          if (st === 'error' || st === 'thinking' || st === 'streaming') {
            clearTrans();
            stopBoop();
            setRawState(st);
          } else if (st === 'idle') {
            if (state !== 'doze' && !transState) setRawState('idle');
          } else {
            setRawState(st);
          }
        }
      },
      notify(ev, payload) {
        if (destroyed) return;
        const p = payload && typeof payload === 'object' ? payload : {};
        if (ev === 'send' || ev === 'slash-cmd') {
          setTrans('awaiting', WAIT_MS);
        } else if (ev === 'streamDone') {
          stopBoop();
          setTrans(p.error ? 'error' : 'celebrate', CEL_MS);
        } else if (ev === 'campSwitch') {
          if (p.camp) inst.setCamp(p.camp);
          wake();
        } else if (ev === 'effort-tier' && p.tier && EFFORTS.has(String(p.tier).toLowerCase())) {
          effort = String(p.tier).toLowerCase();
          rootEl.setAttribute('data-effort', effort);
          wake();
        } else if (ev === 'doze') {
          clearTrans();
          stopBoop();
          setRawState('doze');
        } else if (ev === 'wake') {
          clearTrans();
          setRawState('idle');
        } else if (ev === 'celebrate' || ev === 'error') {
          stopBoop();
          setTrans(ev, CEL_MS);
        }
      },
      onUserType() {
        if (!destroyed) setTrans('typing', TYPE_MS);
      },
      setYield(mode) {
        if (!destroyed) {
          yieldMode = mode === 'peek' ? 'peek' : 'none';
          rootEl.setAttribute('data-yield', yieldMode);
          applyYield();
        }
      },
      setReducedMotion(flag) {
        if (!destroyed) {
          explicitRm = Boolean(flag);
          syncPaused();
        }
      },
      setCamp(nextCamp) {
        if (!destroyed && typeof nextCamp === 'string' && nextCamp.trim()) {
          camp = nextCamp.trim().toLowerCase();
          rootEl.setAttribute('data-camp', camp);
        }
      },
      setHabitat() {},
      setHabitatPreview() { return 'off'; },
      triggerDemo(kind) {
        if (destroyed) return false;
        if (kind === 'poke') { boop(); return true; }
        if (kind === 'wake' || kind === 'doze') { inst.notify(kind); return true; }
        if (kind === 'streamDone') { inst.notify('streamDone', { error: false }); return true; }
        if (kind === 'effortHigh') { inst.notify('effort-tier', { tier: 'xhigh' }); return true; }
        if (STATES.has(kind)) {
          stopBoop();
          setTrans(kind, CEL_MS);
          return true;
        }
        boop();
        return true;
      },
      dispose() { inst.destroy(); },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        clearMotionTimers();
        clearOpenTimer();
        purgeWebpSheet();
        for (const key of Object.keys(staticCache)) {
          releaseImage(staticCache[key]?.img);
          delete staticCache[key];
        }
        bridgeEl.removeEventListener('mouseenter', onBridgeEnter);
        bridgeEl.removeEventListener('mouseleave', onBridgeLeave);
        orbsEl.removeEventListener('mouseenter', onBridgeEnter);
        catBtn.removeEventListener('mouseenter', onBridgeEnter);
        rootEl.removeEventListener('mouseenter', onRootEnter);
        rootEl.removeEventListener('mouseleave', onRootLeave);
        rootEl.removeEventListener('focusin', onRootFocusIn);
        rootEl.removeEventListener('focusout', onRootFocusOut);
        orbsEl.removeEventListener('click', onOrbClick);
        catBtn.removeEventListener('click', onCatClick);
        rootEl.removeEventListener('pointerdown', onDown);
        if (win) {
          win.removeEventListener('pointermove', onMove, true);
          win.removeEventListener('pointerup', onUp, true);
          win.removeEventListener('pointercancel', onUp, true);
          win.removeEventListener('blur', onBlur);
          win.removeEventListener('focus', onFocus);
          win.removeEventListener('resize', onResize);
        }
        doc.removeEventListener('visibilitychange', onVis);
        doc.documentElement?.removeAttribute('data-ag-cs-mascot-drag');
        try { rmMq?.removeEventListener?.('change', onRmMq) ?? rmMq?.removeListener?.(onRmMq); } catch {}
        bodyObs?.disconnect();
        htmlObs?.disconnect();
        resObs?.disconnect();
        hostEl.removeAttribute('data-ag-mascot-peek');
        rootEl.parentNode?.removeChild(rootEl);
      },
    };

    return inst;
  }

  return { mountGeminiPetStage };
});

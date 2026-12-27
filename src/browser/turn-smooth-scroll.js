(function(exports) {
  'use strict';

  const NAV_SELECTOR = '[data-testid="conversation-navigator"]';
  const HOVER_POPUP_SELECTOR = '[data-hover-card-popup]';
  const CONVERSATION_VIEW_SELECTOR = '[data-testid="conversation-view"]';
  const AUTOSCROLL_VIEWPORT_SELECTOR = '[data-testid="autoscroll-viewport"]';
  const EXCLUDED_CONTAINER_SELECTOR = [
    '[data-testid="subagent-tab-conversation"]',
    '[data-testid="side-question-tab-conversation"]',
    '[data-testid="side-question-tab-content"]',
  ].join(', ');

  const ARM_WINDOW_MS = 280;
  const JUMP_THRESHOLD_PX = 24;
  const MIN_DURATION_MS = 240;
  const MAX_DURATION_MS = 480;

  const INTERRUPT_KEYS = {
    ArrowUp: true,
    ArrowDown: true,
    PageUp: true,
    PageDown: true,
    Home: true,
    End: true,
    ' ': true,
    Spacebar: true,
  };

  function getNow() {
    if (typeof performance !== 'undefined' && performance && typeof performance.now === 'function') {
      return performance.now();
    }
    return Date.now();
  }

  function reqFrame(cb) {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      return window.requestAnimationFrame(cb);
    }
    if (typeof requestAnimationFrame === 'function') {
      return requestAnimationFrame(cb);
    }
    return setTimeout(function() {
      cb(getNow());
    }, 16);
  }

  function cancelFrame(id) {
    if (!id) return;
    if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(id);
      return;
    }
    if (typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(id);
      return;
    }
    clearTimeout(id);
  }

  function easeOutCubic(t) {
    const clamped = t < 0 ? 0 : t > 1 ? 1 : t;
    const inv = 1 - clamped;
    return 1 - inv * inv * inv;
  }

  function computeDuration(distance) {
    const abs = Math.abs(distance);
    const raw = MIN_DURATION_MS + Math.min(MAX_DURATION_MS - MIN_DURATION_MS, abs * 0.12);
    return Math.max(MIN_DURATION_MS, Math.min(MAX_DURATION_MS, Math.round(raw)));
  }

  function isReducedMotion(cfg) {
    const mode = cfg && typeof cfg.reducedMotion === 'string' ? cfg.reducedMotion : 'system';
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    try {
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        return Boolean(mq && mq.matches);
      }
    } catch (_) {}
    return false;
  }

  function isExcludedNode(el) {
    if (!el || typeof el.closest !== 'function') return false;
    try {
      return Boolean(el.closest(EXCLUDED_CONTAINER_SELECTOR));
    } catch (_) {
      return false;
    }
  }

  function isVisibleElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isConnected === false) return false;
    if (typeof el.hasAttribute === 'function' && el.hasAttribute('hidden')) return false;
    if (typeof el.getAttribute === 'function' && el.getAttribute('aria-hidden') === 'true') return false;
    try {
      if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        const cs = window.getComputedStyle(el);
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
      }
    } catch (_) {}
    return true;
  }

  function isScrollableY(el) {
    if (!el || el.nodeType !== 1 || isExcludedNode(el)) return false;
    const sh = Number(el.scrollHeight) || 0;
    const ch = Number(el.clientHeight) || 0;
    if (!(sh > ch)) return false;
    let overflowY = '';
    try {
      if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        const cs = window.getComputedStyle(el);
        if (cs && typeof cs.overflowY === 'string') overflowY = cs.overflowY;
      }
    } catch (_) {}
    if (!overflowY && el.style && typeof el.style.overflowY === 'string') {
      overflowY = el.style.overflowY;
    }
    return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
  }

  function getContainerAreaScore(el) {
    let area = 0;
    if (el && typeof el.getBoundingClientRect === 'function') {
      try {
        const rect = el.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
          area = rect.width * rect.height;
        }
      } catch (_) {}
    }
    if (area <= 0) {
      const ch = Number(el && el.clientHeight) || 0;
      const cw = Number(el && el.clientWidth) || 1;
      area = ch * cw;
    }
    return area > 0 ? area : (Number(el && el.scrollHeight) || 0);
  }

  function findLargestScrollableDescendant(container) {
    if (!container || typeof container.querySelectorAll !== 'function') return null;
    let best = null;
    let bestScore = -1;
    if (isScrollableY(container) && isVisibleElement(container)) {
      best = container;
      bestScore = getContainerAreaScore(container);
    }
    const nodes = container.querySelectorAll('*');
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (!isVisibleElement(node) || !isScrollableY(node)) continue;
      const score = getContainerAreaScore(node);
      if (score > bestScore) {
        bestScore = score;
        best = node;
      }
    }
    return best;
  }

  function findMainChatViewport(navEl) {
    if (typeof document === 'undefined') return null;
    const convViews = [];

    if (navEl && typeof navEl.closest === 'function') {
      try {
        const ownConv = navEl.closest(CONVERSATION_VIEW_SELECTOR);
        if (ownConv && !isExcludedNode(ownConv) && isVisibleElement(ownConv)) {
          convViews.push(ownConv);
        }
      } catch (_) {}
    }

    if (typeof document.querySelectorAll === 'function') {
      try {
        const allViews = document.querySelectorAll(CONVERSATION_VIEW_SELECTOR);
        for (let i = 0; i < allViews.length; i += 1) {
          const view = allViews[i];
          if (!view || convViews.indexOf(view) !== -1) continue;
          if (isExcludedNode(view) || !isVisibleElement(view)) continue;
          convViews.push(view);
        }
      } catch (_) {}
    }

    for (let i = 0; i < convViews.length; i += 1) {
      const view = convViews[i];
      if (typeof view.querySelectorAll !== 'function') continue;
      const viewports = view.querySelectorAll(AUTOSCROLL_VIEWPORT_SELECTOR);
      let fallbackViewport = null;
      for (let j = 0; j < viewports.length; j += 1) {
        const vp = viewports[j];
        if (!vp || isExcludedNode(vp) || !isVisibleElement(vp)) continue;
        if ((Number(vp.scrollHeight) || 0) > (Number(vp.clientHeight) || 0)) {
          return vp;
        }
        if (!fallbackViewport) fallbackViewport = vp;
      }
      if (fallbackViewport) return fallbackViewport;
    }

    for (let i = 0; i < convViews.length; i += 1) {
      const found = findLargestScrollableDescendant(convViews[i]);
      if (found) return found;
    }

    const root = document.body || document.documentElement;
    return findLargestScrollableDescendant(root);
  }

  function clampTargetScrollTop(viewport, targetTop) {
    const safeTarget = Number.isFinite(targetTop) ? targetTop : 0;
    const sh = Number(viewport && viewport.scrollHeight) || 0;
    const ch = Number(viewport && viewport.clientHeight) || 0;
    if (sh > 0 && ch > 0) {
      const maxScroll = Math.max(0, sh - ch);
      return Math.max(0, Math.min(maxScroll, safeTarget));
    }
    return Math.max(0, safeTarget);
  }

  function resolveScrollIntoViewTarget(targetEl, viewport, arg) {
    let block = 'start';
    if (arg === false) {
      block = 'end';
    } else if (arg && typeof arg === 'object' && typeof arg.block === 'string') {
      block = arg.block;
    }

    const currentScrollTop = Number(viewport.scrollTop) || 0;
    let elTopInContent = null;
    let elHeight = Number(targetEl.offsetHeight) || 0;
    let vpHeight = Number(viewport.clientHeight) || 0;

    if (
      typeof targetEl.getBoundingClientRect === 'function' &&
      typeof viewport.getBoundingClientRect === 'function'
    ) {
      try {
        const elRect = targetEl.getBoundingClientRect();
        const vpRect = viewport.getBoundingClientRect();
        if (
          elRect &&
          vpRect &&
          typeof elRect.top === 'number' &&
          Number.isFinite(elRect.top) &&
          typeof vpRect.top === 'number' &&
          Number.isFinite(vpRect.top)
        ) {
          elTopInContent = currentScrollTop + (elRect.top - vpRect.top);
          if (typeof elRect.height === 'number' && Number.isFinite(elRect.height)) {
            elHeight = elRect.height;
          }
          if (typeof vpRect.height === 'number' && Number.isFinite(vpRect.height) && vpRect.height > 0) {
            vpHeight = vpRect.height;
          }
        }
      } catch (_) {}
    }

    if (elTopInContent === null) {
      let offset = 0;
      let cur = targetEl;
      let reached = false;
      let guard = 0;
      while (cur && guard < 64) {
        guard += 1;
        if (cur === viewport) {
          reached = true;
          break;
        }
        if (typeof cur.offsetTop === 'number' && Number.isFinite(cur.offsetTop)) {
          offset += cur.offsetTop;
        }
        cur = cur.offsetParent || cur.parentElement;
      }
      if (reached) {
        elTopInContent = offset;
      }
    }

    if (elTopInContent === null || !Number.isFinite(elTopInContent)) {
      return null;
    }

    if (block === 'center') {
      return elTopInContent - (vpHeight - elHeight) / 2;
    }
    if (block === 'end') {
      return elTopInContent - (vpHeight - elHeight);
    }
    if (block === 'nearest') {
      if (elTopInContent < currentScrollTop) return elTopInContent;
      if (elTopInContent + elHeight > currentScrollTop + vpHeight) {
        return elTopInContent + elHeight - vpHeight;
      }
      return currentScrollTop;
    }
    return elTopInContent;
  }

  function resolveScrollToTarget(args) {
    if (!args || args.length === 0) return null;
    const first = args[0];
    if (first && typeof first === 'object') {
      if (first.top === undefined || first.top === null) return null;
      const top = Number(first.top);
      if (!Number.isFinite(top)) return null;
      const left = first.left !== undefined && first.left !== null ? Number(first.left) : null;
      return { top: top, left: left !== null && Number.isFinite(left) ? left : null };
    }
    if (args.length >= 2) {
      const left = Number(args[0]);
      const top = Number(args[1]);
      if (!Number.isFinite(top)) return null;
      return { top: top, left: Number.isFinite(left) ? left : null };
    }
    return null;
  }

  function resolveTargetElement(target) {
    if (!target) return null;
    if (target.nodeType === 1) return target;
    if (target.parentElement && target.parentElement.nodeType === 1) return target.parentElement;
    return null;
  }

  function findMatchedNavigator(target) {
    const el = resolveTargetElement(target);
    if (!el || typeof el.closest !== 'function') return null;
    try {
      const navEl = el.closest(NAV_SELECTOR);
      if (navEl) return navEl;
      if (el.closest(HOVER_POPUP_SELECTOR) && typeof document !== 'undefined' && typeof document.querySelector === 'function') {
        return document.querySelector(NAV_SELECTOR);
      }
    } catch (_) {}
    return null;
  }

  function extractConfig(input) {
    if (input && typeof input.getConfig === 'function') {
      try {
        const resolved = input.getConfig();
        return resolved && typeof resolved === 'object' ? Object.assign({}, resolved) : {};
      } catch (_) {
        return {};
      }
    }
    return input && typeof input === 'object' ? Object.assign({}, input) : {};
  }

  function createTurnSmoothScroll(initialInput) {
    const configGetter = initialInput && typeof initialInput.getConfig === 'function'
      ? initialInput.getConfig
      : null;
    let currentConfig = extractConfig(initialInput);
    let destroyed = false;
    let installed = false;

    let armedUntil = 0;
    let armedNav = null;
    let armedViewport = null;
    let interceptedInWindow = false;

    let trackedViewport = null;
    let lastKnownScrollTop = 0;

    let isInternalWrite = false;
    let activeAnimation = null;

    let wrappedProto = null;
    let origScrollIntoView = null;
    let origScrollTo = null;
    let wrappedScrollIntoView = null;
    let wrappedScrollTo = null;

    function isArmed() {
      return armedUntil > 0 && getNow() <= armedUntil;
    }

    function disarm() {
      armedUntil = 0;
      armedNav = null;
      armedViewport = null;
      interceptedInWindow = false;
    }

    function restoreScrollBehavior(anim) {
      if (!anim || !anim.viewport || !anim.hasPrevScrollBehavior) return;
      try {
        if (anim.viewport.style) {
          anim.viewport.style.scrollBehavior = anim.prevScrollBehavior;
        }
      } catch (_) {}
      anim.hasPrevScrollBehavior = false;
    }

    function cancelAnimation() {
      if (!activeAnimation) return;
      const anim = activeAnimation;
      const rafId = anim.rafId;
      anim.cancelled = true;
      activeAnimation = null;
      if (rafId) cancelFrame(rafId);
      restoreScrollBehavior(anim);
    }

    function writeScrollTop(viewport, value) {
      isInternalWrite = true;
      try {
        viewport.scrollTop = value;
        if (viewport === trackedViewport || viewport === armedViewport) {
          lastKnownScrollTop = value;
        }
      } finally {
        isInternalWrite = false;
      }
    }

    function attachViewportListeners(viewport) {
      if (trackedViewport === viewport) return;
      detachViewportListeners();
      if (!viewport || typeof viewport.addEventListener !== 'function') return;
      trackedViewport = viewport;
      lastKnownScrollTop = Number(viewport.scrollTop) || 0;
      try {
        viewport.addEventListener('scroll', onViewportScroll, { passive: true });
        viewport.addEventListener('wheel', onUserInterrupt, { passive: true });
        viewport.addEventListener('touchstart', onUserInterrupt, { passive: true });
      } catch (_) {}
    }

    function detachViewportListeners() {
      if (!trackedViewport) return;
      if (typeof trackedViewport.removeEventListener === 'function') {
        try {
          trackedViewport.removeEventListener('scroll', onViewportScroll);
          trackedViewport.removeEventListener('wheel', onUserInterrupt);
          trackedViewport.removeEventListener('touchstart', onUserInterrupt);
        } catch (_) {}
      }
      trackedViewport = null;
    }

    function animateScrollTo(viewport, rawTargetTop, startTopOverride) {
      if (destroyed || !viewport) return;
      cancelAnimation();

      const startTop = typeof startTopOverride === 'number' && Number.isFinite(startTopOverride)
        ? startTopOverride
        : (Number(viewport.scrollTop) || 0);
      const targetTop = clampTargetScrollTop(viewport, rawTargetTop);
      const delta = targetTop - startTop;

      attachViewportListeners(viewport);

      if (Math.abs(delta) < 1) {
        writeScrollTop(viewport, targetTop);
        return;
      }

      const duration = computeDuration(delta);
      let startTime = getNow();
      let rebased = false;

      const anim = {
        viewport: viewport,
        rafId: 0,
        cancelled: false,
        hasPrevScrollBehavior: false,
        prevScrollBehavior: '',
      };
      if (viewport.style) {
        try {
          anim.prevScrollBehavior = typeof viewport.style.scrollBehavior === 'string'
            ? viewport.style.scrollBehavior
            : '';
          anim.hasPrevScrollBehavior = true;
          viewport.style.scrollBehavior = 'auto';
        } catch (_) {
          anim.hasPrevScrollBehavior = false;
        }
      }
      activeAnimation = anim;

      function step(ts) {
        if (destroyed || anim.cancelled || activeAnimation !== anim) return;
        const currentTime = typeof ts === 'number' && Number.isFinite(ts) ? ts : getNow();
        if (!rebased && (currentTime < startTime || currentTime - startTime > 60000)) {
          startTime = currentTime;
          rebased = true;
        }
        const elapsed = Math.max(0, currentTime - startTime);
        const progress = Math.min(1, elapsed / duration);
        const eased = easeOutCubic(progress);
        const nextTop = progress >= 1 ? targetTop : startTop + delta * eased;

        writeScrollTop(viewport, nextTop);

        if (progress < 1) {
          anim.rafId = reqFrame(step);
        } else {
          activeAnimation = null;
          restoreScrollBehavior(anim);
        }
      }

      anim.rafId = reqFrame(step);
    }

    function arm(navEl) {
      if (destroyed || isReducedMotion(currentConfig)) return;
      const viewport = findMainChatViewport(navEl);
      armedNav = navEl || null;
      armedViewport = viewport || null;
      armedUntil = getNow() + ARM_WINDOW_MS;
      interceptedInWindow = false;
      if (viewport) {
        attachViewportListeners(viewport);
        if (!activeAnimation) {
          lastKnownScrollTop = Number(viewport.scrollTop) || 0;
        }
      }
    }

    function resolveActiveViewport() {
      if (armedViewport && armedViewport.isConnected !== false) {
        return armedViewport;
      }
      const found = findMainChatViewport(armedNav);
      if (found) {
        armedViewport = found;
        attachViewportListeners(found);
      }
      return found;
    }

    function onDocumentPointerDown(event) {
      if (destroyed) return;
      const matchedNav = findMatchedNavigator(event && event.target);
      if (matchedNav) {
        arm(matchedNav);
        return;
      }
      if (activeAnimation) {
        cancelAnimation();
      }
      disarm();
    }

    function onDocumentClick(event) {
      if (destroyed) return;
      const matchedNav = findMatchedNavigator(event && event.target);
      if (matchedNav) {
        arm(matchedNav);
      }
    }

    function onUserInterrupt() {
      if (destroyed) return;
      if (activeAnimation) {
        cancelAnimation();
      }
      disarm();
    }

    function onDocumentKeyDown(event) {
      if (destroyed || !event) return;
      if (INTERRUPT_KEYS[event.key]) {
        onUserInterrupt();
      }
    }

    function handlePotentialJump(viewport) {
      if (destroyed || isInternalWrite || !viewport) return;
      const currentTop = Number(viewport.scrollTop) || 0;

      if (activeAnimation) {
        return;
      }

      if (
        !isReducedMotion(currentConfig) &&
        isArmed() &&
        !interceptedInWindow
      ) {
        const targetViewport = resolveActiveViewport();
        if (viewport === targetViewport) {
          const prevTop = lastKnownScrollTop;
          const jump = Math.abs(currentTop - prevTop);
          if (jump > JUMP_THRESHOLD_PX) {
            interceptedInWindow = true;
            writeScrollTop(viewport, prevTop);
            animateScrollTo(viewport, currentTop, prevTop);
            return;
          }
        }
      }

      if (viewport === trackedViewport || viewport === armedViewport) {
        lastKnownScrollTop = currentTop;
      }
    }

    function onViewportScroll(event) {
      const target = event && event.target ? event.target : trackedViewport;
      handlePotentialJump(target);
    }

    function onDocumentScrollCapture(event) {
      const target = event && event.target;
      if (!target || target === document) return;
      if (target === trackedViewport || target === armedViewport) {
        handlePotentialJump(target);
      }
    }

    function installPrototypeWrappers() {
      const elemCtor = typeof Element !== 'undefined'
        ? Element
        : (typeof window !== 'undefined' && window.Element ? window.Element : null);
      const proto = elemCtor && elemCtor.prototype ? elemCtor.prototype : null;
      if (!proto) return;

      wrappedProto = proto;

      if (typeof proto.scrollIntoView === 'function') {
        origScrollIntoView = proto.scrollIntoView;
        wrappedScrollIntoView = function agyGuiseTurnScrollIntoView(arg) {
          if (!destroyed && !isReducedMotion(currentConfig) && isArmed()) {
            const viewport = resolveActiveViewport();
            const inside = viewport && (
              this === viewport ||
              (typeof viewport.contains === 'function' && viewport.contains(this))
            );
            if (inside) {
              const targetTop = resolveScrollIntoViewTarget(this, viewport, arg);
              if (targetTop !== null) {
                interceptedInWindow = true;
                animateScrollTo(viewport, targetTop);
                return;
              }
            }
          }
          return origScrollIntoView.apply(this, arguments);
        };
        try {
          proto.scrollIntoView = wrappedScrollIntoView;
        } catch (_) {
          wrappedScrollIntoView = null;
        }
      }

      if (typeof proto.scrollTo === 'function') {
        origScrollTo = proto.scrollTo;
        wrappedScrollTo = function agyGuiseTurnScrollTo() {
          if (!destroyed && !isReducedMotion(currentConfig) && isArmed()) {
            const viewport = resolveActiveViewport();
            if (viewport && this === viewport) {
              const parsed = resolveScrollToTarget(arguments);
              if (parsed !== null) {
                if (parsed.left !== null && 'scrollLeft' in viewport) {
                  try {
                    viewport.scrollLeft = parsed.left;
                  } catch (_) {}
                }
                interceptedInWindow = true;
                animateScrollTo(viewport, parsed.top);
                return;
              }
            }
          }
          return origScrollTo.apply(this, arguments);
        };
        try {
          proto.scrollTo = wrappedScrollTo;
        } catch (_) {
          wrappedScrollTo = null;
        }
      }
    }

    function restorePrototypeWrappers() {
      if (!wrappedProto) return;
      try {
        if (wrappedScrollIntoView && wrappedProto.scrollIntoView === wrappedScrollIntoView) {
          wrappedProto.scrollIntoView = origScrollIntoView;
        }
      } catch (_) {}
      try {
        if (wrappedScrollTo && wrappedProto.scrollTo === wrappedScrollTo) {
          wrappedProto.scrollTo = origScrollTo;
        }
      } catch (_) {}
      wrappedProto = null;
      origScrollIntoView = null;
      origScrollTo = null;
      wrappedScrollIntoView = null;
      wrappedScrollTo = null;
    }

    function install() {
      if (installed || destroyed) return;
      installed = true;

      installPrototypeWrappers();

      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('pointerdown', onDocumentPointerDown, true);
        document.addEventListener('click', onDocumentClick, true);
        document.addEventListener('scroll', onDocumentScrollCapture, true);
        document.addEventListener('wheel', onUserInterrupt, { passive: true, capture: true });
        document.addEventListener('touchstart', onUserInterrupt, { passive: true, capture: true });
        document.addEventListener('keydown', onDocumentKeyDown, true);
      }

      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('wheel', onUserInterrupt, { passive: true, capture: true });
        window.addEventListener('touchstart', onUserInterrupt, { passive: true, capture: true });
        window.addEventListener('keydown', onDocumentKeyDown, true);
      }
    }

    function updateConfig(nextConfig) {
      if (destroyed) return;
      if (nextConfig && typeof nextConfig === 'object') {
        currentConfig = Object.assign({}, currentConfig, nextConfig);
      } else if (configGetter) {
        currentConfig = extractConfig({ getConfig: configGetter });
      }
      if (isReducedMotion(currentConfig)) {
        cancelAnimation();
        disarm();
      }
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimation();
      disarm();
      detachViewportListeners();

      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('pointerdown', onDocumentPointerDown, true);
        document.removeEventListener('click', onDocumentClick, true);
        document.removeEventListener('scroll', onDocumentScrollCapture, true);
        document.removeEventListener('wheel', onUserInterrupt, true);
        document.removeEventListener('touchstart', onUserInterrupt, true);
        document.removeEventListener('keydown', onDocumentKeyDown, true);
      }

      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('wheel', onUserInterrupt, true);
        window.removeEventListener('touchstart', onUserInterrupt, true);
        window.removeEventListener('keydown', onDocumentKeyDown, true);
      }

      restorePrototypeWrappers();
      installed = false;
    }

    install();

    return {
      mount: updateConfig,
      update: updateConfig,
      updateConfig: updateConfig,
      destroy: destroy,
    };
  }

  exports.createTurnSmoothScroll = createTurnSmoothScroll;
  exports.findMainChatViewport = findMainChatViewport;
})(typeof __modules !== 'undefined' ? __modules : (typeof globalThis !== 'undefined' ? globalThis : {}));

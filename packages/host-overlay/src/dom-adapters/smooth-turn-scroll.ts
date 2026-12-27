export interface SmoothTurnScrollOptions {
  isEnabled: () => boolean;
  isMotionAllowed: () => boolean;
}

export interface SmoothTurnScrollController {
  dispose(): void;
}

const NAVIGATOR_SELECTOR = '[data-testid="conversation-navigator"]';
const HOVER_CARD_SELECTOR = '[data-hover-card-popup]';
const CONVERSATION_VIEW_SELECTOR = '[data-testid="conversation-view"]';
const AUTOSCROLL_VIEWPORT_SELECTOR = '[data-testid="autoscroll-viewport"]';
const CRT_MONITOR_SELECTOR = '[data-astra-module="crt-monitor"]';
const EXCLUDED_VIEW_SELECTOR =
  '[data-testid="subagent-tab-conversation"], [data-testid="side-question-tab-conversation"]';
const DISTANT_ATTR = 'data-astra-distant';
const HISTORY_HEIGHT_VAR = '--astra-history-height';

const ARM_WINDOW_MS = 280;
const TOP_BREATHING_PX = 16;
const JUMP_THRESHOLD_PX = 24;
const OWN_WRITE_EPSILON_PX = 2;
const DISTANT_MARGIN_PX = 900;

const MANUAL_SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
  'Spacebar',
]);

function getTargetElement(target: EventTarget | null): Element | null {
  if (target instanceof Element) return target;
  if (target instanceof Node) return target.parentElement;
  return null;
}

function isExcludedView(el: Element): boolean {
  return Boolean(el.closest(EXCLUDED_VIEW_SELECTOR));
}

function isScrollableContainer(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.scrollHeight <= el.clientHeight + 1) return false;
  const overflowY = window.getComputedStyle(el).overflowY;
  return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
}

function findAutoscrollViewport(scope: Element, allowExcluded: boolean): HTMLElement | null {
  const candidates = scope.querySelectorAll<HTMLElement>(AUTOSCROLL_VIEWPORT_SELECTOR);
  let fallback: HTMLElement | null = null;
  for (const vp of candidates) {
    if (!allowExcluded && isExcludedView(vp)) continue;
    if (vp.clientHeight > 0) return vp;
    if (!fallback) fallback = vp;
  }
  return fallback;
}

function findLargestScrollable(root: Element | null, allowExcluded: boolean): HTMLElement | null {
  if (!root) return null;
  let best: HTMLElement | null = null;
  let bestScore = -1;
  const elements: Element[] = [root, ...Array.from(root.querySelectorAll('*'))];
  for (const el of elements) {
    if (!allowExcluded && el !== root && isExcludedView(el)) continue;
    if (!isScrollableContainer(el)) continue;
    const rect = el.getBoundingClientRect();
    const area = rect.width * rect.height;
    if (area <= 0) continue;
    const score = area + el.scrollHeight * 0.01;
    if (score > bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

function findMainChatViewport(navEl: Element | null): HTMLElement | null {
  const navView = navEl?.closest(CONVERSATION_VIEW_SELECTOR) ?? null;
  if (navView) {
    const allowExcluded = isExcludedView(navView);
    const vp = findAutoscrollViewport(navView, allowExcluded);
    if (vp) return vp;
  }

  let mainConversationView: Element | null = null;
  const views = document.querySelectorAll(CONVERSATION_VIEW_SELECTOR);
  for (const view of views) {
    if (isExcludedView(view)) continue;
    if (!mainConversationView) mainConversationView = view;
    const vp = findAutoscrollViewport(view, false);
    if (vp) return vp;
  }

  const crtMonitor = document.querySelector(CRT_MONITOR_SELECTOR);
  const crtFallback = findLargestScrollable(crtMonitor, false);
  if (crtFallback) return crtFallback;

  const viewFallbackRoot = navView ?? mainConversationView;
  if (viewFallbackRoot) {
    return findLargestScrollable(viewFallbackRoot, isExcludedView(viewFallbackRoot));
  }

  return null;
}

function resolveNavigatorElement(targetEl: Element | null): Element | null {
  if (!targetEl) return null;
  const directNav = targetEl.closest(NAVIGATOR_SELECTOR);
  if (directNav) return directNav;
  if (targetEl.closest(HOVER_CARD_SELECTOR)) {
    return document.querySelector(NAVIGATOR_SELECTOR);
  }
  return null;
}

function clampScrollTop(vp: HTMLElement, targetTop: number): number {
  const maxScrollTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
  return Math.max(0, Math.min(maxScrollTop, targetTop));
}

function computeScrollIntoViewTargetTop(
  vp: HTMLElement,
  el: Element,
  arg?: boolean | ScrollIntoViewOptions
): number {
  let block: ScrollLogicalPosition = 'start';
  if (arg === false) {
    block = 'end';
  } else if (typeof arg === 'object' && arg !== null && arg.block) {
    block = arg.block;
  }

  const vpRect = vp.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  const currentTop = vp.scrollTop;
  const vpInnerTop = vpRect.top + vp.clientTop;
  const vpHeight = vp.clientHeight;
  const relativeTop = elRect.top - vpInnerTop;
  const relativeBottom = elRect.bottom - vpInnerTop;

  let rawTarget = currentTop;
  switch (block) {
    case 'start':
      rawTarget = currentTop + relativeTop - TOP_BREATHING_PX;
      break;
    case 'center':
      rawTarget = currentTop + relativeTop - (vpHeight - elRect.height) / 2;
      break;
    case 'end':
      rawTarget = currentTop + relativeBottom - vpHeight;
      break;
    case 'nearest':
      if (relativeTop >= 0 && relativeBottom <= vpHeight) {
        rawTarget = currentTop;
      } else if (relativeTop < 0 && relativeBottom > vpHeight) {
        rawTarget = currentTop;
      } else if (relativeTop < 0) {
        rawTarget = currentTop + relativeTop - TOP_BREATHING_PX;
      } else {
        rawTarget = currentTop + relativeBottom - vpHeight;
      }
      break;
  }

  return clampScrollTop(vp, rawTarget);
}

export function createSmoothTurnScroll(
  options: SmoothTurnScrollOptions
): SmoothTurnScrollController {
  let disposed = false;

  let armedUntil = 0;
  let armedViewport: HTMLElement | null = null;
  let armedStartTop = 0;
  let intercepted = false;

  let rafId = 0;
  let animatingViewport: HTMLElement | null = null;
  let prevScrollBehavior: string | null = null;
  let isAnimatingWrite = false;
  let lastWrittenTop: number | null = null;

  let listeningViewport: HTMLElement | null = null;
  let interruptListenersAttached = false;
  let armCleanupTimer = 0;

  const releasedDistant = new Set<HTMLElement>();

  const canSmoothScroll = (): boolean => {
    if (disposed) return false;
    if (!options.isEnabled() || !options.isMotionAllowed()) return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return false;
    return true;
  };

  const isArmedFor = (vp: HTMLElement | null): vp is HTMLElement => {
    return (
      !disposed &&
      vp !== null &&
      vp.isConnected &&
      performance.now() <= armedUntil &&
      canSmoothScroll()
    );
  };

  const clearArmCleanupTimer = (): void => {
    if (armCleanupTimer) {
      window.clearTimeout(armCleanupTimer);
      armCleanupTimer = 0;
    }
  };

  const releaseDistantNodes = (vp: HTMLElement): void => {
    const nodes = vp.querySelectorAll<HTMLElement>(`[${DISTANT_ATTR}="1"]`);
    for (const el of nodes) {
      el.removeAttribute(DISTANT_ATTR);
      releasedDistant.add(el);
    }
  };

  const restoreDistantNodes = (vp: HTMLElement | null): void => {
    if (releasedDistant.size === 0) return;
    if (!vp || !vp.isConnected) {
      releasedDistant.clear();
      return;
    }

    const vpRect = vp.getBoundingClientRect();
    if (vpRect.height <= 0) {
      releasedDistant.clear();
      return;
    }

    const minTop = vpRect.top - DISTANT_MARGIN_PX;
    const maxBottom = vpRect.bottom + DISTANT_MARGIN_PX;
    const toRestore: HTMLElement[] = [];

    for (const el of releasedDistant) {
      if (!el.isConnected) continue;
      if (!el.style.getPropertyValue(HISTORY_HEIGHT_VAR)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < minTop || rect.top > maxBottom) {
        toRestore.push(el);
      }
    }

    for (const el of toRestore) {
      el.setAttribute(DISTANT_ATTR, '1');
    }
    releasedDistant.clear();
  };

  const restoreScrollBehavior = (): void => {
    if (animatingViewport && prevScrollBehavior !== null) {
      animatingViewport.style.scrollBehavior = prevScrollBehavior;
    }
    animatingViewport = null;
    prevScrollBehavior = null;
  };

  const detachViewportScrollListener = (): void => {
    if (listeningViewport) {
      listeningViewport.removeEventListener('scroll', onViewportScroll, true);
      listeningViewport = null;
    }
  };

  const attachViewportScrollListener = (vp: HTMLElement): void => {
    if (listeningViewport === vp) return;
    detachViewportScrollListener();
    vp.addEventListener('scroll', onViewportScroll, { capture: true, passive: true });
    listeningViewport = vp;
  };

  const onManualWheel = (): void => {
    cancelAnimation();
  };

  const onManualTouchStart = (): void => {
    cancelAnimation();
  };

  const onManualKeyDown = (e: KeyboardEvent): void => {
    if (MANUAL_SCROLL_KEYS.has(e.key) || e.code === 'Space') {
      cancelAnimation();
    }
  };

  const attachInterruptListeners = (): void => {
    if (interruptListenersAttached) return;
    interruptListenersAttached = true;
    window.addEventListener('wheel', onManualWheel, { capture: true, passive: true });
    window.addEventListener('touchstart', onManualTouchStart, { capture: true, passive: true });
    window.addEventListener('keydown', onManualKeyDown, { capture: true });
  };

  const detachInterruptListeners = (): void => {
    if (!interruptListenersAttached) return;
    interruptListenersAttached = false;
    window.removeEventListener('wheel', onManualWheel, true);
    window.removeEventListener('touchstart', onManualTouchStart, true);
    window.removeEventListener('keydown', onManualKeyDown, true);
  };

  const scheduleArmCleanup = (): void => {
    clearArmCleanupTimer();
    const remaining = Math.max(0, armedUntil - performance.now()) + 40;
    armCleanupTimer = window.setTimeout(() => {
      armCleanupTimer = 0;
      if (rafId === 0 && performance.now() > armedUntil) {
        const prevVp = armedViewport;
        armedViewport = null;
        lastWrittenTop = null;
        detachViewportScrollListener();
        restoreDistantNodes(prevVp);
      }
    }, remaining);
  };

  const cleanupIdleState = (vp: HTMLElement | null): void => {
    clearArmCleanupTimer();
    restoreScrollBehavior();
    detachInterruptListeners();
    if (performance.now() > armedUntil) {
      restoreDistantNodes(vp);
      detachViewportScrollListener();
      armedViewport = null;
      lastWrittenTop = null;
    } else {
      scheduleArmCleanup();
    }
  };

  const cancelAnimation = (): void => {
    const vp = animatingViewport ?? armedViewport;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    armedUntil = 0;
    intercepted = false;
    cleanupIdleState(vp);
  };

  const writeScrollTop = (vp: HTMLElement, value: number): void => {
    isAnimatingWrite = true;
    try {
      vp.scrollTop = value;
      lastWrittenTop = vp.scrollTop;
    } finally {
      isAnimatingWrite = false;
    }
  };

  const animateScrollTo = (vp: HTMLElement, targetTop: number): void => {
    if (disposed || !vp.isConnected) return;

    clearArmCleanupTimer();
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (animatingViewport && animatingViewport !== vp) {
      restoreScrollBehavior();
    }

    const startTop = vp.scrollTop;
    const clampedTarget = clampScrollTop(vp, targetTop);
    const delta = clampedTarget - startTop;

    if (Math.abs(delta) < 1) {
      writeScrollTop(vp, clampedTarget);
      cleanupIdleState(vp);
      return;
    }

    if (animatingViewport !== vp) {
      prevScrollBehavior = vp.style.scrollBehavior;
      animatingViewport = vp;
      vp.style.scrollBehavior = 'auto';
    }

    attachInterruptListeners();

    const duration = Math.max(240, Math.min(480, 180 + Math.sqrt(Math.abs(delta)) * 6.5));
    const startTime = performance.now();

    const step = (now: number): void => {
      rafId = 0;
      if (disposed || !vp.isConnected) {
        cancelAnimation();
        return;
      }

      const elapsed = Math.max(0, now - startTime);
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const nextTop = startTop + delta * eased;

      writeScrollTop(vp, nextTop);

      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        cleanupIdleState(vp);
      }
    };

    rafId = window.requestAnimationFrame(step);
  };

  function onViewportScroll(this: HTMLElement): void {
    const vp = this;
    if (!isArmedFor(armedViewport) || armedViewport !== vp) return;
    if (intercepted || isAnimatingWrite) return;

    const currentTop = vp.scrollTop;
    if (lastWrittenTop !== null && Math.abs(currentTop - lastWrittenTop) <= OWN_WRITE_EPSILON_PX) {
      return;
    }

    const baseTop = rafId !== 0 && lastWrittenTop !== null ? lastWrittenTop : armedStartTop;
    if (Math.abs(currentTop - baseTop) <= JUMP_THRESHOLD_PX) return;

    intercepted = true;
    const targetTop = currentTop;
    writeScrollTop(vp, baseTop);
    animateScrollTo(vp, targetTop);
  }

  const armFromNavigator = (navEl: Element): void => {
    const vp = findMainChatViewport(navEl);
    if (!vp) return;

    releaseDistantNodes(vp);

    armedViewport = vp;
    armedUntil = performance.now() + ARM_WINDOW_MS;
    armedStartTop = vp.scrollTop;
    intercepted = false;
    if (rafId === 0) {
      lastWrittenTop = null;
    }

    attachViewportScrollListener(vp);
    scheduleArmCleanup();
  };

  const onDocumentPointerDown = (e: PointerEvent): void => {
    if (disposed) return;
    const targetEl = getTargetElement(e.target);
    const navEl = resolveNavigatorElement(targetEl);

    if (!navEl) {
      if (rafId !== 0 || performance.now() <= armedUntil) {
        cancelAnimation();
      }
      return;
    }

    if (e.button !== 0 || !canSmoothScroll()) return;
    armFromNavigator(navEl);
  };

  const onDocumentClick = (e: MouseEvent): void => {
    if (disposed || !canSmoothScroll()) return;
    const targetEl = getTargetElement(e.target);
    const navEl = resolveNavigatorElement(targetEl);
    if (!navEl) return;
    armFromNavigator(navEl);
  };

  const origScrollIntoView = Element.prototype.scrollIntoView;
  const origScrollTo = Element.prototype.scrollTo;

  const wrappedScrollIntoView: typeof Element.prototype.scrollIntoView = function (
    this: Element,
    arg?: boolean | ScrollIntoViewOptions
  ): void {
    if (
      isArmedFor(armedViewport) &&
      this instanceof Element &&
      this !== armedViewport &&
      armedViewport.contains(this)
    ) {
      const targetTop = computeScrollIntoViewTargetTop(armedViewport, this, arg);
      intercepted = true;
      animateScrollTo(armedViewport, targetTop);
      return;
    }
    return origScrollIntoView.call(this, arg);
  };

  const wrappedScrollTo = function (
    this: Element,
    ...args: [ScrollToOptions?] | [number, number]
  ): void {
    if (isArmedFor(armedViewport) && this === armedViewport) {
      let rawTop: number | undefined;
      let rawLeft: number | undefined;
      const [arg1, arg2] = args;

      if (typeof arg1 === 'object' && arg1 !== null) {
        if (typeof arg1.top === 'number' && Number.isFinite(arg1.top)) {
          rawTop = arg1.top;
        }
        if (typeof arg1.left === 'number' && Number.isFinite(arg1.left)) {
          rawLeft = arg1.left;
        }
      } else if (typeof arg2 === 'number' && Number.isFinite(arg2)) {
        rawTop = arg2;
        if (typeof arg1 === 'number' && Number.isFinite(arg1)) {
          rawLeft = arg1;
        }
      }

      if (rawTop !== undefined) {
        if (rawLeft !== undefined && rawLeft !== armedViewport.scrollLeft) {
          armedViewport.scrollLeft = rawLeft;
        }
        intercepted = true;
        animateScrollTo(armedViewport, rawTop);
        return;
      }
    }
    return Reflect.apply(origScrollTo, this, args);
  } as typeof Element.prototype.scrollTo;

  Element.prototype.scrollIntoView = wrappedScrollIntoView;
  Element.prototype.scrollTo = wrappedScrollTo;

  document.addEventListener('pointerdown', onDocumentPointerDown, {
    capture: true,
    passive: true,
  });
  document.addEventListener('click', onDocumentClick, {
    capture: true,
    passive: true,
  });

  return {
    dispose(): void {
      if (disposed) return;
      disposed = true;

      cancelAnimation();
      clearArmCleanupTimer();
      detachViewportScrollListener();
      detachInterruptListeners();

      document.removeEventListener('pointerdown', onDocumentPointerDown, true);
      document.removeEventListener('click', onDocumentClick, true);

      if (Element.prototype.scrollIntoView === wrappedScrollIntoView) {
        Element.prototype.scrollIntoView = origScrollIntoView;
      }
      if (Element.prototype.scrollTo === wrappedScrollTo) {
        Element.prototype.scrollTo = origScrollTo;
      }
    },
  };
}

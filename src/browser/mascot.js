(function(exports) {
  'use strict';

  const STYLE_ID = 'agy-guise-mascot-style';
  const STAGE_CLASS = 'ag-cs-crab ag-cs-dual-stage';
  const EXCLUDED_SELECTOR = '[data-testid="subagent-tab-conversation"], [data-testid="side-question-tab-conversation"]';
  const INPUT_BOX_SELECTOR = '[data-testid="agent-input-box"], #antigravity\\.agentSidePanelInputBox';
  const STREAMING_SELECTOR = '[data-testid="input-cancel-button"], [data-testid="stop-button"], [data-testid="cancel-button"], [data-testid="agent-loading"]';
  const THINKING_SELECTOR = '[data-testid="thinking-collapsible-trigger"][data-op-thought-state="streaming"]';
  const ERROR_SELECTOR = '[data-testid="agent-error"], [role="alert"][data-error="true"]';
  const OVERLAY_SELECTOR = '[data-testid="slash-command-menu"], [data-testid="model-selector-panel"], [data-testid="permissions-menu"], [data-testid="interaction-takeover-card"], [data-testid="side-question-panel"]';
  const MODEL_TRIGGER_SELECTOR = '[data-testid="model-selector-trigger"]';
  const SEND_BTN_SELECTOR = '[data-testid="send-button"], [data-testid="input-send-button"], button[type="submit"], [aria-label*="Send" i], [aria-label*="发送"]';
  const IGNORED_ATTRS = new Set(['data-agy-guise-mascot-anchor', 'data-ag-cs-crab-anchor', 'data-guise-mascot-active', 'data-ag-cs-mascot-drag']);

  const OVERFLOW_PROPS = ['overflow', 'overflow-x', 'overflow-y'];

  const COMPLETE_DEBOUNCE_MS = 350;
  const TYPE_THROTTLE_MS = 60;
  const DOM_SYNC_DEBOUNCE_MS = 60;

  function getRigApi() {
    return (typeof __modules !== 'undefined' && __modules && __modules.DualMascotRig) || (typeof window !== 'undefined' && window.__agDualMascotRig) || null;
  }

  function getGeminiRigApi() {
    return (typeof __modules !== 'undefined' && __modules && __modules.GeminiPetRig) || (typeof window !== 'undefined' && window.__agGeminiPetRig) || null;
  }

  function isExcluded(el) {
    return Boolean(el && typeof el.closest === 'function' && el.closest(EXCLUDED_SELECTOR));
  }

  function isElementVisible(el) {
    if (!el || el.isConnected === false || isExcluded(el)) return false;
    try {
      if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        const s = window.getComputedStyle(el);
        if (s && (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0')) return false;
      }
      if (typeof el.getBoundingClientRect === 'function') {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }
      return true;
    } catch {
      return false;
    }
  }

  function hasVisibleMatch(selector) {
    if (typeof document === 'undefined') return false;
    const nodes = document.querySelectorAll(selector);
    for (let i = 0; i < nodes.length; i += 1) {
      if (isElementVisible(nodes[i])) return true;
    }
    return false;
  }

  function readModelTriggerState() {
    if (typeof document === 'undefined') return { camp: 'gemini', orchestrator: false, effort: 'medium' };
    const nodes = document.querySelectorAll(MODEL_TRIGGER_SELECTOR);
    let target = null;
    for (let i = 0; i < nodes.length; i += 1) {
      if (isExcluded(nodes[i])) continue;
      if (!target) target = nodes[i];
      if (isElementVisible(nodes[i])) { target = nodes[i]; break; }
    }
    const text = target && typeof target.textContent === 'string' ? target.textContent.trim() : '';
    let camp = 'gemini';
    if (/claude|opus|sonnet|haiku/i.test(text)) camp = 'claude';
    else if (/gpt|o1|o3|o4|codex/i.test(text)) camp = 'gpt';
    else if (/deepseek/i.test(text)) camp = 'deepseek';
    const effortMatch = /\b(xhigh|high|medium|low)\b/i.exec(text) || /(xhigh|high|medium|low)/i.exec(text);
    const effort = effortMatch ? effortMatch[1].toLowerCase() : 'medium';
    return { camp, orchestrator: /orchestrator/i.test(text), effort };
  }

  function findBestAnchor() {
    if (typeof document === 'undefined') return null;
    const queued = document.querySelectorAll('[data-testid="queued-messages-card"]');
    for (let i = 0; i < queued.length; i += 1) {
      const card = queued[i];
      if (!isElementVisible(card)) continue;
      const r = typeof card.getBoundingClientRect === 'function' ? card.getBoundingClientRect() : null;
      if (!r || (r.width > 120 && r.height > 0)) return { el: card, kind: 'queued' };
    }
    const composers = document.querySelectorAll('.surface-composer-card');
    for (let i = 0; i < composers.length; i += 1) {
      const card = composers[i];
      if (!isElementVisible(card)) continue;
      const inMain = typeof card.closest !== 'function' || Boolean(card.closest(`${INPUT_BOX_SELECTOR}, [data-testid="conversation-view"]`));
      if (!inMain) continue;
      const r = typeof card.getBoundingClientRect === 'function' ? card.getBoundingClientRect() : null;
      if (!r || (r.width > 120 && r.height > 0)) return { el: card, kind: 'composer' };
    }
    return null;
  }

  function ensureStyles() {
    removeStyles();
  }

  function removeStyles() {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(STYLE_ID);
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function normalizeMascot(rigApi, cfg) {
    const raw = cfg && typeof cfg === 'object' ? cfg.mascot : undefined;
    if (typeof raw === 'string' && raw.trim().toLowerCase() === 'gemini') return 'gemini';
    return rigApi && typeof rigApi.normalizeMascotValue === 'function' ? rigApi.normalizeMascotValue(raw, 'off') : 'off';
  }

  function isReducedMotionActive(cfg) {
    const mode = cfg && typeof cfg.reducedMotion === 'string' ? cfg.reducedMotion.trim().toLowerCase() : 'system';
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    if (typeof document !== 'undefined' && document.documentElement) {
      const r = document.documentElement;
      if (r.getAttribute('data-ag-cs-motion') === 'off') return true;
      if (r.getAttribute('data-ag-cs-ignore-rm') === '1') return false;
    }
    try {
      return Boolean(typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function normalizeHabitat(cfg) {
    const raw = cfg && typeof cfg === 'object' ? cfg.mascotHabitat : undefined;
    if (typeof raw !== 'string') return 'auto';
    const trimmed = raw.trim().toLowerCase();
    return trimmed || 'auto';
  }

  function deriveRigFlags(rigApi, mascotSpec) {
    const parsed = rigApi && typeof rigApi.parseMascotSpec === 'function' ? rigApi.parseMascotSpec(mascotSpec) : null;
    return {
      quadEnabled: Boolean(parsed && (parsed.d > 0 || parsed.w > 0)),
      miniPileEnabled: Boolean(parsed && parsed.minis),
    };
  }

  exports.createMascot = function(options) {
    const getConfig = options && typeof options.getConfig === 'function' ? options.getConfig : () => ({});
    const getAssetOrigin = options && typeof options.getAssetOrigin === 'function' ? options.getAssetOrigin : () => '';

    let mounted = false;
    let mascotSpec = 'off';
    let mascotHabitat = 'auto';
    let rigInst = null;
    let rigKind = null;
    let syncedRigInst = null;
    let syncedHabitat = null;
    let stageEl = null;
    let anchorEl = null;
    let anchorKind = null;
    let savedAnchorRecords = [];
    let domObserver = null;
    let syncTimer = null;
    let completeTimer = null;
    let typeTimer = null;
    let lastTypeAt = 0;
    let pendingTypeText = '';
    let prevStreaming = false;
    let lastNotifiedCamp = null;
    let suppressAnchorStyleUntil = 0;

    function patchAnchorElement(el, crabKind, ensurePositioned) {
      if (!el || !el.style) return;
      const savedOverflow = OVERFLOW_PROPS.map((prop) => [prop, el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)]);
      const rec = {
        el,
        hadAnchorAttr: el.hasAttribute('data-agy-guise-mascot-anchor'),
        anchorAttrVal: el.getAttribute('data-agy-guise-mascot-anchor'),
        hadCrabAttr: Boolean(crabKind) && el.hasAttribute('data-ag-cs-crab-anchor'),
        crabAttrVal: crabKind ? el.getAttribute('data-ag-cs-crab-anchor') : null,
        crabKind,
        savedOverflow,
        position: el.style.getPropertyValue('position'),
        positionPriority: el.style.getPropertyPriority('position'),
        touchedPosition: false,
      };
      suppressAnchorStyleUntil = Date.now() + 40;
      el.setAttribute('data-agy-guise-mascot-anchor', '1');
      if (crabKind) el.setAttribute('data-ag-cs-crab-anchor', crabKind);
      for (let i = 0; i < OVERFLOW_PROPS.length; i += 1) el.style.setProperty(OVERFLOW_PROPS[i], 'visible', 'important');
      if (ensurePositioned && typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        try {
          if (window.getComputedStyle(el).position === 'static') {
            el.style.setProperty('position', 'relative');
            rec.touchedPosition = true;
          }
        } catch {}
      }
      savedAnchorRecords.push(rec);
    }

    function restoreAnchorRecords() {
      suppressAnchorStyleUntil = Date.now() + 40;
      for (let i = savedAnchorRecords.length - 1; i >= 0; i -= 1) {
        const rec = savedAnchorRecords[i];
        const el = rec.el;
        if (!el || !el.style) continue;
        for (let j = 0; j < rec.savedOverflow.length; j += 1) {
          const [prop, val, prio] = rec.savedOverflow[j];
          if (val) el.style.setProperty(prop, val, prio);
          else el.style.removeProperty(prop);
        }
        if (rec.touchedPosition) {
          if (rec.position) el.style.setProperty('position', rec.position, rec.positionPriority);
          else el.style.removeProperty('position');
        }
        if (rec.hadAnchorAttr && rec.anchorAttrVal !== null) el.setAttribute('data-agy-guise-mascot-anchor', rec.anchorAttrVal);
        else el.removeAttribute('data-agy-guise-mascot-anchor');
        if (rec.crabKind) {
          if (rec.hadCrabAttr && rec.crabAttrVal !== null) el.setAttribute('data-ag-cs-crab-anchor', rec.crabAttrVal);
          else el.removeAttribute('data-ag-cs-crab-anchor');
        }
      }
      savedAnchorRecords = [];
    }

    function clearStage() {
      if (rigInst) {
        try {
          if (typeof rigInst.dispose === 'function') rigInst.dispose();
          else if (typeof rigInst.destroy === 'function') rigInst.destroy();
        } catch {}
        rigInst = null;
      }
      rigKind = null;
      syncedRigInst = null;
      syncedHabitat = null;
      if (stageEl && stageEl.parentNode) stageEl.parentNode.removeChild(stageEl);
      stageEl = null;
      anchorEl = null;
      anchorKind = null;
      restoreAnchorRecords();
    }

    function probeDomState() {
      const streaming = hasVisibleMatch(STREAMING_SELECTOR);
      const thinking = streaming && hasVisibleMatch(THINKING_SELECTOR);
      const hasError = hasVisibleMatch(ERROR_SELECTOR);
      const yieldMode = hasVisibleMatch(OVERLAY_SELECTOR) ? 'peek' : 'none';
      const { camp, orchestrator, effort } = readModelTriggerState();
      return { streaming, thinking, hasError, yieldMode, camp, orchestrator, effort };
    }

    function syncHabitatToRig(force = false) {
      if (rigKind === 'gemini' || !rigInst || typeof rigInst.setHabitatPreview !== 'function') {
        syncedRigInst = null;
        syncedHabitat = null;
        return;
      }
      if (!force && syncedRigInst === rigInst && syncedHabitat === mascotHabitat) return;
      syncedRigInst = rigInst;
      syncedHabitat = mascotHabitat;
      rigInst.setHabitatPreview(mascotHabitat);
    }

    function syncStateToRig() {
      if (!mounted || mascotSpec === 'off' || !rigInst) return;
      const domState = probeDomState();
      if (rigKind === 'gemini') {
        const nextPetState = domState.hasError
          ? 'error'
          : domState.streaming
            ? (domState.thinking ? 'thinking' : 'streaming')
            : 'idle';
        rigInst.setState(nextPetState, {
          effort: domState.effort,
          yieldMode: domState.yieldMode,
          camp: domState.camp,
          orchestrator: domState.orchestrator,
          streaming: domState.streaming,
          thinking: domState.thinking,
          hasError: domState.hasError,
          reducedMotion: isReducedMotionActive(getConfig()),
        });
      } else {
        const flags = deriveRigFlags(getRigApi(), mascotSpec);
        rigInst.setState({
          mascot: mascotSpec,
          camp: domState.camp,
          streaming: domState.streaming,
          hasError: domState.hasError,
          yieldMode: domState.yieldMode,
          orchestrator: domState.orchestrator,
          effort: domState.effort,
          quadEnabled: flags.quadEnabled,
          miniPileEnabled: flags.miniPileEnabled,
        });
        syncHabitatToRig();
      }

      if (lastNotifiedCamp !== null && domState.camp !== lastNotifiedCamp) {
        lastNotifiedCamp = domState.camp;
        rigInst.notify('campSwitch', { camp: domState.camp });
      } else if (lastNotifiedCamp === null) {
        lastNotifiedCamp = domState.camp;
      }

      if (domState.streaming) {
        prevStreaming = true;
        if (completeTimer) { clearTimeout(completeTimer); completeTimer = null; }
      } else if (prevStreaming && !completeTimer) {
        completeTimer = setTimeout(() => {
          completeTimer = null;
          if (!mounted || mascotSpec === 'off' || !rigInst) return;
          const recheck = probeDomState();
          prevStreaming = false;
          if (!recheck.streaming) rigInst.notify('streamDone', { error: recheck.hasError });
        }, COMPLETE_DEBOUNCE_MS);
      }
    }

    function rebindAnchor() {
      if (!mounted || mascotSpec === 'off') return;
      const nextKind = mascotSpec === 'gemini' ? 'gemini' : 'dual';
      const geminiRigApi = nextKind === 'gemini' ? getGeminiRigApi() : null;
      const rigApi = nextKind === 'dual' ? getRigApi() : null;
      if (nextKind === 'gemini') {
        if (!geminiRigApi || typeof geminiRigApi.mountGeminiPetStage !== 'function') return;
      } else {
        if (!rigApi || typeof rigApi.mountDualMascotStage !== 'function') return;
      }

      const best = findBestAnchor();
      if (best && best.el === anchorEl && best.kind === anchorKind && stageEl && stageEl.parentNode === anchorEl && rigInst && rigKind === nextKind) {
        syncStateToRig();
        return;
      }

      clearStage();
      if (!best) return;

      anchorEl = best.el;
      anchorKind = best.kind;
      patchAnchorElement(anchorEl, anchorKind, true);
      const inputBox = typeof anchorEl.closest === 'function' ? anchorEl.closest('[data-testid="agent-input-box"]') : null;
      if (inputBox && inputBox !== anchorEl) patchAnchorElement(inputBox, null, false);
      const sidePanelBox = typeof anchorEl.closest === 'function' ? anchorEl.closest('#antigravity\\.agentSidePanelInputBox') : null;
      if (sidePanelBox && sidePanelBox !== anchorEl && sidePanelBox !== inputBox) patchAnchorElement(sidePanelBox, null, false);

      stageEl = document.createElement('div');
      stageEl.className = STAGE_CLASS;
      stageEl.setAttribute('data-agy-guise-own', '1');
      stageEl.setAttribute('data-ag-owned', '1');
      anchorEl.appendChild(stageEl);

      const domState = probeDomState();
      lastNotifiedCamp = domState.camp;
      prevStreaming = domState.streaming;
      if (nextKind === 'gemini') {
        rigKind = 'gemini';
        rigInst = geminiRigApi.mountGeminiPetStage(stageEl, {
          getConfig,
          getAssetOrigin,
          reducedMotion: isReducedMotionActive(getConfig()),
        });
      } else {
        rigKind = 'dual';
        const flags = deriveRigFlags(rigApi, mascotSpec);
        rigInst = rigApi.mountDualMascotStage(stageEl, {
          mascot: mascotSpec,
          camp: domState.camp,
          streaming: domState.streaming,
          hasError: domState.hasError,
          yieldMode: domState.yieldMode,
          orchestrator: domState.orchestrator,
          effort: domState.effort,
          quadEnabled: flags.quadEnabled,
          miniPileEnabled: flags.miniPileEnabled,
        });
      }
      if (rigInst) {
        if (rigKind === 'dual') syncHabitatToRig(true);
        syncStateToRig();
      }
    }

    function scheduleDomSync() {
      if (syncTimer || !mounted || mascotSpec === 'off') return;
      syncTimer = setTimeout(() => {
        syncTimer = null;
        if (mounted && mascotSpec !== 'off') rebindAnchor();
      }, DOM_SYNC_DEBOUNCE_MS);
    }

    function isOwnNode(node) {
      if (!node) return false;
      if (stageEl && (node === stageEl || (typeof stageEl.contains === 'function' && stageEl.contains(node)))) return true;
      return Boolean(node.nodeType === 1 && typeof node.closest === 'function' && node.closest('[data-ag-owned="1"], [data-agy-guise-own="1"]'));
    }

    function isNodeListAllOwned(list) {
      if (!list || !list.length) return true;
      for (let i = 0; i < list.length; i += 1) {
        if (!isOwnNode(list[i])) return false;
      }
      return true;
    }

    function onDocumentInput(ev) {
      if (!mounted || !rigInst || mascotSpec === 'off') return;
      const target = ev && ev.target;
      if (!target || target.nodeType !== 1 || isExcluded(target)) return;
      const inComposer = (typeof target.closest === 'function' && Boolean(target.closest(INPUT_BOX_SELECTOR))) ||
        (anchorEl && typeof anchorEl.contains === 'function' && anchorEl.contains(target));
      if (!inComposer) return;
      const text = typeof target.value === 'string' ? target.value : target.textContent || '';
      const now = Date.now();
      const elapsed = now - lastTypeAt;
      if (elapsed >= TYPE_THROTTLE_MS) {
        lastTypeAt = now;
        if (typeTimer) { clearTimeout(typeTimer); typeTimer = null; }
        rigInst.onUserType(text);
      } else {
        pendingTypeText = text;
        if (!typeTimer) {
          typeTimer = setTimeout(() => {
            typeTimer = null;
            if (!mounted || !rigInst || mascotSpec === 'off') return;
            lastTypeAt = Date.now();
            rigInst.onUserType(pendingTypeText);
          }, TYPE_THROTTLE_MS - elapsed);
        }
      }
    }

    function onDocumentClick(ev) {
      if (!mounted || !rigInst || mascotSpec === 'off') return;
      const target = ev && ev.target;
      if (!target || target.nodeType !== 1 || isExcluded(target)) return;
      const btn = typeof target.closest === 'function' ? target.closest(SEND_BTN_SELECTOR) : null;
      if (!btn || isExcluded(btn)) return;
      const inComposer = (typeof btn.closest === 'function' && Boolean(btn.closest(`${INPUT_BOX_SELECTOR}, .surface-composer-card`))) ||
        (anchorEl && typeof anchorEl.contains === 'function' && anchorEl.contains(btn)) ||
        (typeof btn.matches === 'function' && btn.matches('[data-testid="send-button"], [data-testid="input-send-button"]'));
      if (inComposer) rigInst.notify('send');
    }

    function activate() {
      if (typeof document === 'undefined') return;
      ensureStyles();
      document.documentElement.setAttribute('data-guise-mascot-active', '1');
      if (!domObserver && typeof MutationObserver === 'function') {
        domObserver = new MutationObserver((mutations) => {
          const now = Date.now();
          for (let i = 0; i < mutations.length; i += 1) {
            const m = mutations[i];
            if (isOwnNode(m.target)) continue;
            if (m.type === 'attributes') {
              if (IGNORED_ATTRS.has(m.attributeName)) continue;
              if (m.attributeName === 'style' && now < suppressAnchorStyleUntil && m.target && m.target.hasAttribute && m.target.hasAttribute('data-agy-guise-mascot-anchor')) continue;
            }
            if (m.type === 'childList' && isNodeListAllOwned(m.addedNodes) && isNodeListAllOwned(m.removedNodes)) continue;
            scheduleDomSync();
            return;
          }
        });
        domObserver.observe(document.body || document.documentElement, {
          childList: true, subtree: true, attributes: true, characterData: true, attributeFilter: ['style', 'class', 'hidden', 'data-error', 'data-op-thought-state'],
        });
        document.addEventListener('input', onDocumentInput, true);
        document.addEventListener('click', onDocumentClick, true);
      }
      rebindAnchor();
    }

    function deactivate(isDestroy) {
      if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
      if (completeTimer) { clearTimeout(completeTimer); completeTimer = null; }
      if (typeTimer) { clearTimeout(typeTimer); typeTimer = null; }
      if (domObserver) { domObserver.disconnect(); domObserver = null; }
      if (typeof document !== 'undefined') {
        document.removeEventListener('input', onDocumentInput, true);
        document.removeEventListener('click', onDocumentClick, true);
        document.documentElement.removeAttribute('data-guise-mascot-active');
        document.documentElement.removeAttribute('data-ag-cs-mascot-drag');
      }
      clearStage();
      removeStyles();
      prevStreaming = false;
      lastNotifiedCamp = null;
      lastTypeAt = 0;
      pendingTypeText = '';
      if (isDestroy) {
        const rigApi = getRigApi();
        if (rigApi && typeof rigApi.dispose === 'function' && typeof document !== 'undefined') {
          try { rigApi.dispose(document); } catch {}
        }
        if (typeof window !== 'undefined') {
          try { delete window.__agDualMascotRig; } catch { window.__agDualMascotRig = undefined; }
          try { delete window.__agGeminiPetRig; } catch { window.__agGeminiPetRig = undefined; }
          try { delete window.__agPrismMascotArt; } catch { window.__agPrismMascotArt = undefined; }
        }
      }
    }

    function applyConfig(cfg) {
      const nextSpec = normalizeMascot(getRigApi(), cfg);
      const nextHabitat = normalizeHabitat(cfg);
      const changed = nextSpec !== mascotSpec;
      const habitatChanged = nextHabitat !== mascotHabitat;
      mascotSpec = nextSpec;
      mascotHabitat = nextHabitat;
      if (!mounted) return;
      if (mascotSpec === 'off') { deactivate(false); return; }
      if (!domObserver) activate();
      else if (!stageEl || !rigInst || changed) {
        rebindAnchor();
        if (rigInst) syncStateToRig();
      } else {
        if (typeof rigInst.setReducedMotion === 'function') {
          rigInst.setReducedMotion(isReducedMotionActive(cfg));
        }
        if (habitatChanged) syncHabitatToRig(true);
      }
    }

    return {
      mount() { if (mounted) return; mounted = true; applyConfig(getConfig()); },
      update(config) { applyConfig(config !== undefined ? config : getConfig()); },
      triggerDemo(kind) {
        if (!mounted || mascotSpec === 'off' || !rigInst || typeof rigInst.triggerDemo !== 'function') {
          return false;
        }
        return rigInst.triggerDemo(kind);
      },
      destroy() { if (!mounted && !stageEl && !rigInst) return; mounted = false; mascotSpec = 'off'; deactivate(true); },
    };
  };
})(typeof __modules !== 'undefined' ? __modules : typeof module === 'object' && module.exports ? module.exports : {});

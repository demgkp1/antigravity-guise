(function(exports) {
  'use strict';

  const BUCKET_NAMES = [
    'guise-stream-f0',
    'guise-stream-f1',
    'guise-stream-f2',
    'guise-stream-f3',
    'guise-stream-f4',
  ];

  const STEP_MS = 60;
  const LIFETIME_MS = 300;
  const MAX_RANGES = 48;
  const STATE_THROTTLE_MS = 160;

  const CONVERSATION_VIEW_SELECTOR = '[data-testid="conversation-view"]';
  const EXCLUDED_CONTAINER_SELECTOR = [
    '[data-testid="subagent-tab-conversation"]',
    '[data-testid="side-question-tab-conversation"]',
    '[data-testid="side-question-tab-content"]',
  ].join(', ');

  const STREAMING_SELECTOR = [
    '[data-testid="input-cancel-button"]',
    '[data-testid="stop-button"]',
    '[data-testid="agent-loading"]',
  ].join(', ');

  const EXCLUDED_TEXT_SELECTOR = [
    '[data-testid="user-message-bubble"]',
    '.agy-user-bubble',
    'pre',
    '.monaco-editor',
    '[data-testid="code-block"]',
    '[data-testid="agent-input-box"]',
    '.surface-composer-card',
    '[data-testid="queued-messages-card"]',
    '[contenteditable="true"]',
    'textarea',
    'input',
    '[data-agy-guise-own="1"]',
    '[data-testid="subagent-tab-conversation"]',
    '[data-testid="side-question-tab-conversation"]',
    '[data-testid="side-question-tab-content"]',
  ].join(', ');

  function isSupported() {
    return (
      typeof document !== 'undefined' &&
      typeof CSS !== 'undefined' &&
      !!CSS.highlights &&
      typeof Highlight !== 'undefined' &&
      typeof Range !== 'undefined'
    );
  }

  function isElementVisible(el) {
    if (!el || el.nodeType !== 1 || !el.isConnected) return false;
    if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return false;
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

  function findMainConversationView() {
    if (typeof document === 'undefined') return null;
    const nodes = document.querySelectorAll(CONVERSATION_VIEW_SELECTOR);
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (typeof node.closest === 'function' && node.closest(EXCLUDED_CONTAINER_SELECTOR)) {
        continue;
      }
      if (isElementVisible(node)) return node;
    }
    return null;
  }

  function hasVisibleStreaming() {
    if (typeof document === 'undefined') return false;
    const nodes = document.querySelectorAll(STREAMING_SELECTOR);
    for (let i = 0; i < nodes.length; i += 1) {
      if (isElementVisible(nodes[i])) return true;
    }
    return false;
  }

  function isExcludedTextNode(node) {
    if (!node || !node.isConnected) return true;
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || !el.isConnected) return true;
    if (typeof el.closest === 'function' && el.closest(EXCLUDED_TEXT_SELECTOR)) {
      return true;
    }
    return false;
  }

  exports.createStreamFeather = function(options) {
    const getConfig = options && typeof options.getConfig === 'function' ? options.getConfig : () => ({});

    if (!isSupported()) {
      return {
        mount() {},
        update() {},
        destroy() {},
      };
    }

    let mounted = false;
    let enabled = false;
    let streaming = false;

    let observedConvEl = null;
    let convObserver = null;
    let stateObserver = null;
    let stateCheckTimer = null;
    let tickTimer = null;
    let tickCount = 0;

    let activeEntries = [];
    let textLenMap = new WeakMap();
    const buckets = BUCKET_NAMES.map(() => new Highlight());

    function clearAllHighlights() {
      for (let i = 0; i < BUCKET_NAMES.length; i += 1) {
        try { buckets[i].clear(); } catch {}
        try { CSS.highlights.delete(BUCKET_NAMES[i]); } catch {}
      }
      activeEntries.length = 0;
    }

    function stopTick() {
      if (tickTimer !== null) {
        clearInterval(tickTimer);
        tickTimer = null;
      }
      tickCount = 0;
    }

    function clearStateTimer() {
      if (stateCheckTimer !== null) {
        clearTimeout(stateCheckTimer);
        stateCheckTimer = null;
      }
    }

    function detachConvObserver() {
      if (convObserver) {
        convObserver.disconnect();
        convObserver = null;
      }
      observedConvEl = null;
    }

    function detachStateObserver() {
      clearStateTimer();
      if (stateObserver) {
        stateObserver.disconnect();
        stateObserver = null;
      }
    }

    function refreshHighlights(now) {
      for (let i = 0; i < buckets.length; i += 1) {
        buckets[i].clear();
      }

      const kept = [];
      for (let i = 0; i < activeEntries.length; i += 1) {
        const entry = activeEntries[i];
        const age = now - entry.birth;
        const stage = Math.floor(age / STEP_MS);
        if (
          age >= LIFETIME_MS ||
          stage < 0 ||
          stage >= BUCKET_NAMES.length ||
          !entry.range ||
          !entry.range.startContainer ||
          !entry.range.startContainer.isConnected ||
          entry.range.collapsed
        ) {
          continue;
        }
        buckets[stage].add(entry.range);
        kept.push(entry);
      }
      activeEntries = kept;

      for (let i = 0; i < BUCKET_NAMES.length; i += 1) {
        if (buckets[i].size > 0) {
          CSS.highlights.set(BUCKET_NAMES[i], buckets[i]);
        } else {
          CSS.highlights.delete(BUCKET_NAMES[i]);
        }
      }

      if (activeEntries.length === 0) {
        stopTick();
        if (!streaming) {
          detachConvObserver();
          clearAllHighlights();
        }
      }
    }

    function startTick() {
      if (tickTimer !== null) return;
      tickCount = 0;
      tickTimer = setInterval(() => {
        tickCount += 1;
        if (tickCount % 4 === 0) {
          syncStreamingState();
        }
        refreshHighlights(performance.now());
      }, STEP_MS);
    }

    function pushTextRange(textNode, start, end, now) {
      if (!textNode || textNode.nodeType !== 3 || !textNode.isConnected) return false;
      const len = textNode.length;
      if (start < 0 || end <= start || end > len) return false;
      if (!/\S/.test(textNode.data.slice(start, end))) return false;
      try {
        const range = document.createRange();
        range.setStart(textNode, start);
        range.setEnd(textNode, end);
        if (range.collapsed) return false;
        if (activeEntries.length >= MAX_RANGES) {
          activeEntries.shift();
        }
        activeEntries.push({ range, birth: now });
        return true;
      } catch {
        return false;
      }
    }

    function handleConvMutations(mutations) {
      if (!enabled || !streaming) return;
      const now = performance.now();
      const seenText = new Set();
      let addedAny = false;

      for (let i = 0; i < mutations.length; i += 1) {
        const m = mutations[i];
        if (m.type === 'characterData') {
          const txt = m.target;
          if (!txt || txt.nodeType !== 3 || seenText.has(txt) || isExcludedTextNode(txt)) continue;
          seenText.add(txt);
          const prevLen = textLenMap.has(txt)
            ? textLenMap.get(txt)
            : (typeof m.oldValue === 'string' ? m.oldValue.length : txt.length);
          const curLen = txt.length;
          textLenMap.set(txt, curLen);
          if (curLen > prevLen && pushTextRange(txt, prevLen, curLen, now)) {
            addedAny = true;
          }
        } else if (m.type === 'childList' && m.addedNodes && m.addedNodes.length) {
          for (let j = 0; j < m.addedNodes.length; j += 1) {
            const added = m.addedNodes[j];
            if (!added || !added.isConnected) continue;
            if (added.nodeType === 3) {
              if (seenText.has(added) || isExcludedTextNode(added)) continue;
              seenText.add(added);
              const curLen = added.length;
              textLenMap.set(added, curLen);
              if (curLen > 0 && pushTextRange(added, 0, curLen, now)) {
                addedAny = true;
              }
            } else if (added.nodeType === 1) {
              if (isExcludedTextNode(added)) continue;
              const walker = document.createTreeWalker(added, NodeFilter.SHOW_TEXT);
              let txt = walker.nextNode();
              while (txt) {
                if (!seenText.has(txt) && !isExcludedTextNode(txt)) {
                  seenText.add(txt);
                  const curLen = txt.length;
                  textLenMap.set(txt, curLen);
                  if (curLen > 0 && pushTextRange(txt, 0, curLen, now)) {
                    addedAny = true;
                  }
                }
                txt = walker.nextNode();
              }
            }
          }
        }
      }

      if (addedAny) {
        refreshHighlights(now);
        if (activeEntries.length > 0) {
          startTick();
        }
      }
    }

    function attachConvObserver(convEl) {
      if (!convEl || (convObserver && observedConvEl === convEl)) return;
      detachConvObserver();
      observedConvEl = convEl;
      textLenMap = new WeakMap();
      convObserver = new MutationObserver(handleConvMutations);
      convObserver.observe(convEl, {
        childList: true,
        characterData: true,
        characterDataOldValue: true,
        subtree: true,
      });
    }

    function syncStreamingState() {
      if (!mounted || !enabled) return;
      const nextStreaming = hasVisibleStreaming();
      if (nextStreaming) {
        streaming = true;
        const convEl = findMainConversationView();
        if (convEl) {
          attachConvObserver(convEl);
        } else {
          detachConvObserver();
        }
      } else {
        streaming = false;
        detachConvObserver();
        if (activeEntries.length === 0) {
          stopTick();
          clearAllHighlights();
        }
      }
    }

    function queueStateCheck() {
      if (!mounted || !enabled) return;
      if (stateCheckTimer !== null) return;
      stateCheckTimer = setTimeout(() => {
        stateCheckTimer = null;
        syncStreamingState();
      }, STATE_THROTTLE_MS);
    }

    function attachStateObserver() {
      if (stateObserver || typeof MutationObserver === 'undefined') return;
      const root = document.body || document.documentElement;
      if (!root) return;
      stateObserver = new MutationObserver(() => {
        queueStateCheck();
      });
      stateObserver.observe(root, {
        childList: true,
        subtree: true,
      });
    }

    function activate() {
      attachStateObserver();
      syncStreamingState();
    }

    function deactivate() {
      streaming = false;
      detachStateObserver();
      detachConvObserver();
      stopTick();
      clearAllHighlights();
      textLenMap = new WeakMap();
    }

    function readEnabled(cfg) {
      const safe = cfg && typeof cfg === 'object' ? cfg : getConfig();
      return !!(safe && safe.streamFeather === true);
    }

    return {
      mount(cfg) {
        mounted = true;
        enabled = readEnabled(cfg);
        if (enabled) {
          activate();
        } else {
          deactivate();
        }
      },

      update(cfg) {
        const nextEnabled = readEnabled(cfg);
        if (!mounted) {
          enabled = nextEnabled;
          return;
        }
        if (nextEnabled === enabled) {
          if (enabled) syncStreamingState();
          return;
        }
        enabled = nextEnabled;
        if (enabled) {
          activate();
        } else {
          deactivate();
        }
      },

      destroy() {
        mounted = false;
        enabled = false;
        deactivate();
      },
    };
  };
})(typeof __modules !== 'undefined' ? __modules : {});

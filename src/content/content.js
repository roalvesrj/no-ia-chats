import {
  api,
  DEFAULTS,
  getMessage,
  loadSettings,
  onRuntimeMessage,
  onSettingsChanged,
  sendRuntimeMessage,
} from '../shared/browser.js';
import { whatsapp } from './adapters/whatsapp.js';
import { createBlocker, ENABLED_ATTR } from './engine.js';

const SCAN_DELAY = 250;

function isInside(node, root) {
  if (!node || !root) return false;
  if (node.nodeType === 1) return root.contains(node);
  return Boolean(node.parentNode && root.contains(node.parentNode));
}

export async function initContent({
  doc = globalThis.document,
  win = doc?.defaultView ?? globalThis,
  browserApi = api,
  adapter = whatsapp,
  observe = true,
} = {}) {
  if (!doc?.documentElement) throw new Error('document unavailable');

  const settings = { ...DEFAULTS };
  const cleanups = [];
  let blocker;
  let observer = null;
  let scheduled = false;
  let scanTimer;
  let needsConversationLinks = true;
  let lastPublishedKey = '';

  const messages = {
    overlayTitle: getMessage('overlayTitle', 'AI conversation blocked', browserApi),
    overlayBody: getMessage(
      'overlayBody',
      'This Meta AI / Muse conversation was hidden by No AI Chats. Pick a chat from the list to continue.',
      browserApi,
    ),
    overlayAction: getMessage('overlayAction', 'Go to my chats', browserApi),
  };
  const language = browserApi?.i18n?.getUILanguage?.() || doc.documentElement.lang || 'en';

  function publish(current) {
    const key = `${current.total}|${current.aiChatOpen}`;
    if (key === lastPublishedKey) return;
    lastPublishedKey = key;

    sendRuntimeMessage(
      {
        type: 'NIAC_STATS',
        count: current.total,
        aiChatOpen: current.aiChatOpen,
      },
      browserApi,
    );
  }

  function publishForced(current) {
    lastPublishedKey = '';
    publish(current);
  }

  function scanNow(includeConversationLinks = needsConversationLinks) {
    if (scanTimer) {
      clearTimeout(scanTimer);
      scanTimer = undefined;
    }
    scheduled = false;
    needsConversationLinks = false;
    blocker?.scan({ includeConversationLinks });
  }

  function schedule({ conversationLinks = false } = {}) {
    if (!settings.enabled) return;
    if (conversationLinks) needsConversationLinks = true;
    if (scheduled) return;
    scheduled = true;
    scanTimer = setTimeout(() => scanNow(), SCAN_DELAY);
  }

  function mutationsTouchConversation(records) {
    const main = doc.querySelector(adapter.conversation);
    if (!main) return false;

    const composerSelector = adapter.composer;
    const inComposer = (node) => {
      if (!composerSelector) return false;
      const element = node?.nodeType === 1 ? node : node?.parentElement;
      return Boolean(element?.closest?.(composerSelector));
    };

    for (const record of records) {
      if (inComposer(record.target)) continue;
      if (isInside(record.target, main)) return true;

      for (const node of record.addedNodes) {
        if (inComposer(node)) continue;
        if (node === main || isInside(node, main)) return true;
      }
      for (const node of record.removedNodes) {
        if (node === main) return true;
      }
    }

    return false;
  }

  function connectObserver() {
    if (!observe || observer) return;
    const Observer = win.MutationObserver || globalThis.MutationObserver;
    if (!Observer) return;

    observer = new Observer((records) => {
      schedule({ conversationLinks: mutationsTouchConversation(records) });
    });

    observer.observe(doc.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-label', 'title', 'href', 'role', 'data-testid'],
    });
  }

  function disconnectObserver() {
    observer?.disconnect();
    observer = null;
  }

  function applySettings(next) {
    Object.assign(settings, next);

    if (!settings.enabled) {
      scanNow();
      disconnectObserver();
      return;
    }

    connectObserver();
    const before = blocker.stats();
    const after = blocker.scan({ includeConversationLinks: true });

    // The badge needs a refresh even when the hidden count did not change
    // (e.g. the user toggled "Counter badge").
    if (
      'showBadge' in next &&
      before.total === after.total &&
      before.aiChatOpen === after.aiChatOpen
    ) {
      publishForced(after);
    }
  }

  try {
    Object.assign(settings, await loadSettings(browserApi));
  } catch {
    // Keep defaults if storage is unavailable (e.g. private browsing).
  }

  // Enable anti-flash CSS before the first scan. If protection is paused,
  // restore() removes the attribute again.
  doc.documentElement.setAttribute(ENABLED_ATTR, '');

  blocker = createBlocker({
    doc,
    adapter,
    isEnabled: () => settings.enabled,
    blockLinks: () => settings.blockLinks,
    messages,
    language,
    onChange: publish,
  });

  blocker.scan({ includeConversationLinks: true });
  if (settings.enabled) connectObserver();

  const onReady = () => {
    if (settings.enabled) schedule({ conversationLinks: true });
  };
  const onResize = () => blocker?.reposition();
  const onVisibility = () => {
    if (!doc.hidden && settings.enabled) schedule({ conversationLinks: true });
  };

  doc.addEventListener('DOMContentLoaded', onReady, { once: true });
  win.addEventListener('load', onReady, { once: true });
  win.addEventListener('resize', onResize, { passive: true });
  doc.addEventListener('visibilitychange', onVisibility);

  cleanups.push(() => doc.removeEventListener('DOMContentLoaded', onReady));
  cleanups.push(() => win.removeEventListener('load', onReady));
  cleanups.push(() => win.removeEventListener('resize', onResize));
  cleanups.push(() => doc.removeEventListener('visibilitychange', onVisibility));

  cleanups.push(onSettingsChanged(applySettings, browserApi));

  cleanups.push(
    onRuntimeMessage((message, _sender, sendResponse) => {
      if (message?.type !== 'NIAC_GET_STATUS') return false;

      sendResponse({
        active: true,
        host: doc.location?.hostname ?? '',
        enabled: settings.enabled,
        ...blocker.stats(),
      });
      return false;
    }, browserApi),
  );

  return {
    blocker,
    settings,
    destroy() {
      disconnectObserver();
      if (scanTimer) clearTimeout(scanTimer);
      for (const cleanup of cleanups) cleanup();
      blocker.restore();
    },
  };
}

if (typeof document !== 'undefined' && document.documentElement) {
  initContent().catch((error) => {
    console.error('[No AI Chats] content initialization failed', error);
  });
}

import {
  api,
  getMessage,
  loadSettings,
  onRuntimeMessage,
  onSettingsChanged,
  sendRuntimeMessage,
} from '../shared/browser.js';
import { whatsapp } from './adapters/whatsapp.js';
import { createBlocker } from './engine.js';

const settings = { enabled: true, blockLinks: true, showBadge: true };
const messages = {
  overlayTitle: getMessage('overlayTitle', 'AI conversation blocked'),
  overlayBody: getMessage(
    'overlayBody',
    'This Meta AI / Muse conversation was hidden by No AI Chats. Pick a chat from the list to continue.',
  ),
};

let blocker;
let scheduled = false;
let scanTimer;

function publish(current) {
  sendRuntimeMessage({
    type: 'NIAC_STATS',
    count: current.total,
    aiChatOpen: current.aiChatOpen,
  });

  if (globalThis.__NIAC_TEST__ && globalThis.__NIAC__) {
    globalThis.__NIAC__.lastStats = current;
  }
}

function scanNow() {
  if (scanTimer) {
    clearTimeout(scanTimer);
    scanTimer = undefined;
  }
  scheduled = false;
  blocker?.scan();
}

function schedule(delay = 120) {
  if (scheduled) return;
  scheduled = true;
  scanTimer = setTimeout(scanNow, delay);
}

function applySettings(next) {
  Object.assign(settings, next);
  scanNow();
  if (blocker) publish(blocker.stats());
}

async function init() {
  try {
    Object.assign(settings, await loadSettings());
  } catch {
    // Keep defaults if storage is unavailable (e.g. private browsing).
  }

  blocker = createBlocker({
    adapter: whatsapp,
    isEnabled: () => settings.enabled,
    blockLinks: () => settings.blockLinks,
    messages,
    onChange: publish,
  });

  if (globalThis.__NIAC_TEST__) {
    globalThis.__NIAC__ = {
      scan: () => blocker.scan(),
      stats: () => blocker.stats(),
      restore: () => blocker.restore(),
      setEnabled: (value) => {
        settings.enabled = Boolean(value);
        blocker.scan();
      },
      setBlockLinks: (value) => {
        settings.blockLinks = Boolean(value);
        blocker.scan();
      },
    };

    // The live DOM test harness drives the blocker from another sandbox.
    document.addEventListener('niac:test', (event) => {
      const { action, value } = event.detail || {};
      if (action === 'enable' || action === 'disable') {
        settings.enabled = action === 'enable';
        blocker.scan();
      } else if (action === 'blockLinks') {
        settings.blockLinks = Boolean(value);
        blocker.scan();
      } else if (action === 'scan') {
        blocker.scan();
      }
    });
  }

  blocker.scan();

  const observer = new MutationObserver(() => schedule());
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-label', 'title', 'href', 'role', 'data-testid'],
  });

  document.addEventListener('DOMContentLoaded', () => schedule(0), { once: true });
  window.addEventListener('load', () => schedule(0), { once: true });
  window.addEventListener('resize', () => blocker?.reposition(), { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) schedule(0);
  });

  onSettingsChanged(applySettings);

  onRuntimeMessage((message, _sender, sendResponse) => {
    if (message?.type !== 'NIAC_GET_STATUS') return false;

    sendResponse({
      active: true,
      host: location.hostname,
      enabled: settings.enabled,
      ...blocker.stats(),
    });
    return false;
  });

  if (api?.runtime?.id) {
    // Keep the popup count in sync even when the page is already open.
    publish(blocker.stats());
  }
}

if (document.documentElement) {
  // Enable the anti-flash CSS immediately. If the user has paused the
  // extension, the first scan removes the attribute again.
  document.documentElement.setAttribute('data-niac-enabled', '');
  init();
}

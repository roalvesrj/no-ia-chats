import {
  api,
  DEFAULTS,
  getMessage,
  loadSettings,
  onRuntimeMessage,
  queryTabs,
  sendTabMessage,
  setSetting,
} from '../shared/browser.js';

const SETTING_KEYS = [
  ['enabled', 'enabled'],
  ['blockLinks', 'blockLinks'],
  ['showBadge', 'showBadge'],
];

export async function initPopup({ doc = globalThis.document, browserApi = api } = {}) {
  if (!doc) throw new Error('document unavailable');

  const $ = (selector) => doc.querySelector(selector);
  const t = (key, fallback) => getMessage(key, fallback, browserApi);
  const cleanups = [];

  let activeTabId = null;
  let currentStatus = null;

  function localize() {
    doc.documentElement.lang = browserApi?.i18n?.getUILanguage?.() || 'en';
    doc.title = t('extName', 'No AI Chats');

    for (const element of doc.querySelectorAll('[data-i18n]')) {
      const message = t(element.dataset.i18n, element.textContent.trim());
      if (message) element.textContent = message;
    }

    for (const element of doc.querySelectorAll('[data-i18n-aria-label]')) {
      const message = t(element.dataset.i18nAriaLabel, element.getAttribute('aria-label') || '');
      if (message) element.setAttribute('aria-label', message);
    }
  }

  function setStatus(kind, text) {
    const status = $('#status');
    status.classList.remove('is-active', 'is-paused');
    if (kind === 'active') status.classList.add('is-active');
    if (kind === 'paused') status.classList.add('is-paused');
    $('#statusText').textContent = text;
  }

  function setCount(count) {
    $('#count').textContent = String(Math.max(0, Number(count) || 0));
  }

  function setError(message) {
    const error = $('#error');
    if (!error) return;
    error.textContent = message || '';
    error.hidden = !message;
  }

  function renderStatus(settings, status) {
    currentStatus = status;
    if (!status?.active) {
      setStatus('inactive', t('statusInactive', 'Open WhatsApp Web to activate'));
      setCount(0);
      return;
    }

    setCount(status.total);
    if (!settings.enabled) {
      setStatus('paused', t('statusPaused', 'Protection paused'));
    } else {
      setStatus('active', t('statusActive', 'Active on WhatsApp Web'));
    }
  }

  async function refreshStatus(settings) {
    const [tab] = await queryTabs({ active: true, currentWindow: true }, browserApi);
    activeTabId = tab?.id ?? null;

    if (activeTabId == null) {
      renderStatus(settings, null);
      return;
    }

    try {
      const status = await sendTabMessage(activeTabId, { type: 'NIAC_GET_STATUS' }, browserApi);
      renderStatus(settings, status);
    } catch {
      renderStatus(settings, null);
    }
  }

  localize();

  let settings;
  try {
    settings = await loadSettings(browserApi);
  } catch {
    settings = { ...DEFAULTS };
    setError(t('loadError', 'Could not load settings. Using defaults.'));
  }

  $('#enabled').checked = settings.enabled;
  $('#blockLinks').checked = settings.blockLinks;
  $('#showBadge').checked = settings.showBadge;
  $('#version').textContent = `v${browserApi?.runtime?.getManifest?.().version ?? '0.1.0'}`;

  await refreshStatus(settings);

  for (const [id, key] of SETTING_KEYS) {
    const input = $(`#${id}`);
    const onChange = async (event) => {
      const value = event.target.checked;
      settings[key] = value;

      try {
        await setSetting(key, value, browserApi);
        setError('');
      } catch {
        settings[key] = !value;
        event.target.checked = !value;
        setError(t('saveError', 'Could not save settings. Try again.'));
        return;
      }

      if (key !== 'enabled') return;

      if (!currentStatus?.active) {
        renderStatus(settings, null);
      } else if (value) {
        setStatus('active', t('statusActive', 'Active on WhatsApp Web'));
      } else {
        setStatus('paused', t('statusPaused', 'Protection paused'));
      }
    };

    input.addEventListener('change', onChange);
    cleanups.push(() => input.removeEventListener('change', onChange));
  }

  const openOptions = $('#open-options');
  if (openOptions) {
    const onOpenOptions = () => {
      try {
        browserApi?.runtime?.openOptionsPage?.();
      } catch {
        // Options page unavailable in this context.
      }
    };
    openOptions.addEventListener('click', onOpenOptions);
    cleanups.push(() => openOptions.removeEventListener('click', onOpenOptions));
  }

  cleanups.push(
    onRuntimeMessage((message, sender) => {
      if (message?.type !== 'NIAC_STATS') return false;
      if (sender?.tab?.id == null || sender.tab.id !== activeTabId) return false;

      setCount(message.count);
      return false;
    }, browserApi),
  );

  return {
    destroy() {
      for (const cleanup of cleanups) cleanup();
    },
  };
}

if (typeof document !== 'undefined') {
  initPopup().catch((error) => {
    console.error('[No AI Chats] popup failed to initialize', error);
    const errorElement = document.getElementById('error');
    if (errorElement) {
      errorElement.textContent = 'Could not initialize the extension. Reopen the popup.';
      errorElement.hidden = false;
    }
  });
}

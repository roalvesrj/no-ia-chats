import {
  api,
  DEFAULTS,
  getMessage,
  loadSettings,
  onSettingsChanged,
  setSetting,
} from '../shared/browser.js';
import { normalizeText } from '../content/ai-names.js';

const SETTING_KEYS = [
  'enabled',
  'hideNav',
  'hideChats',
  'hideDialogs',
  'blockLinks',
  'hideOverlay',
  'showBadge',
];
const MAX_ALLOWLIST = 100;

export function parseAllowlist(value) {
  const seen = new Set();
  const titles = [];

  for (const line of String(value ?? '').split(/\r?\n/)) {
    const title = line.trim();
    if (!title) continue;

    const key = normalizeText(title);
    if (!key || seen.has(key)) continue;

    seen.add(key);
    titles.push(title);
  }

  return titles;
}

export async function initOptions({ doc = globalThis.document, browserApi = api } = {}) {
  if (!doc) throw new Error('document unavailable');

  const $ = (selector) => doc.querySelector(selector);
  const t = (key, fallback) => getMessage(key, fallback, browserApi);
  const cleanups = [];
  let statusTimer;

  function localize() {
    doc.documentElement.lang = browserApi?.i18n?.getUILanguage?.() || 'en';
    doc.title = t('optionsTitle', 'No AI Chats — Settings');

    for (const element of doc.querySelectorAll('[data-i18n]')) {
      const message = t(element.dataset.i18n, element.textContent.trim());
      if (message) element.textContent = message;
    }

    for (const element of doc.querySelectorAll('[data-i18n-placeholder]')) {
      const message = t(element.dataset.i18nPlaceholder, element.getAttribute('placeholder') || '');
      if (message) element.setAttribute('placeholder', message);
    }

    for (const element of doc.querySelectorAll('[data-i18n-aria-label]')) {
      const message = t(element.dataset.i18nAriaLabel, element.getAttribute('aria-label') || '');
      if (message) element.setAttribute('aria-label', message);
    }
  }

  function setError(message) {
    const error = $('#error');
    if (!error) return;
    error.textContent = message || '';
    error.hidden = !message;
  }

  function showStatus(message) {
    const status = $('#status');
    if (!status) return;
    status.textContent = message;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      status.textContent = '';
    }, 2500);
  }

  localize();

  let settings;
  try {
    settings = await loadSettings(browserApi);
  } catch {
    settings = { ...DEFAULTS, allowlist: [...DEFAULTS.allowlist] };
    setError(t('loadError', 'Could not load settings. Using defaults.'));
  }

  const allowlist = $('#allowlist');
  for (const key of SETTING_KEYS) {
    const input = $(`#${key}`);
    if (input) input.checked = Boolean(settings[key]);
  }
  allowlist.value = settings.allowlist.join('\n');

  for (const key of SETTING_KEYS) {
    const input = $(`#${key}`);
    if (!input) continue;

    const onChange = async (event) => {
      const value = event.target.checked;
      try {
        await setSetting(key, value, browserApi);
        setError('');
        showStatus(t('statusSaved', 'Settings saved.'));
      } catch {
        event.target.checked = !value;
        setError(t('saveError', 'Could not save settings. Try again.'));
      }
    };

    input.addEventListener('change', onChange);
    cleanups.push(() => input.removeEventListener('change', onChange));
  }

  const form = $('#settings-form');
  const onSubmit = async (event) => {
    event.preventDefault();

    const titles = parseAllowlist(allowlist.value);
    if (titles.length > MAX_ALLOWLIST) {
      setError(t('allowlistLimit', `Allowlist is limited to ${MAX_ALLOWLIST} chat titles.`));
      return;
    }

    allowlist.value = titles.join('\n');

    try {
      await setSetting('allowlist', titles, browserApi);
      setError('');
      showStatus(t('allowlistSaved', 'Allowlist saved.'));
    } catch {
      setError(t('saveError', 'Could not save settings. Try again.'));
    }
  };

  form?.addEventListener('submit', onSubmit);

  cleanups.push(
    onSettingsChanged((next) => {
      for (const key of SETTING_KEYS) {
        if (key in next && typeof next[key] === 'boolean') {
          const input = $(`#${key}`);
          if (input) input.checked = next[key];
        }
      }

      if ('allowlist' in next && Array.isArray(next.allowlist) && doc.activeElement !== allowlist) {
        allowlist.value = next.allowlist.join('\n');
      }
    }, browserApi),
  );

  return {
    destroy() {
      if (statusTimer) clearTimeout(statusTimer);
      form?.removeEventListener('submit', onSubmit);
      for (const cleanup of cleanups) cleanup();
    },
  };
}

if (typeof document !== 'undefined') {
  initOptions().catch((error) => {
    console.error('[No AI Chats] options failed to initialize', error);
    const errorElement = document.getElementById('error');
    if (errorElement) {
      errorElement.textContent = 'Could not initialize the settings page. Reload it.';
      errorElement.hidden = false;
    }
  });
}

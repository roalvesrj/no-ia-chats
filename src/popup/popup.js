import {
  api,
  getMessage,
  loadSettings,
  onRuntimeMessage,
  queryTabs,
  sendTabMessage,
  setSetting,
} from '../shared/browser.js';

const $ = (selector) => document.querySelector(selector);

let activeTabId = null;
let currentStatus = null;

function localize() {
  document.documentElement.lang = api?.i18n?.getUILanguage?.() || 'en';
  document.title = getMessage('extName', 'No AI Chats');

  for (const element of document.querySelectorAll('[data-i18n]')) {
    const message = getMessage(element.dataset.i18n, element.textContent);
    if (message) element.textContent = message;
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

function renderStatus(settings, status) {
  currentStatus = status;
  if (!status?.active) {
    setStatus('inactive', getMessage('statusInactive', 'Open WhatsApp Web to activate'));
    setCount(0);
    return;
  }

  setCount(status.total);
  if (!settings.enabled) {
    setStatus('paused', getMessage('statusPaused', 'Protection paused'));
  } else {
    setStatus('active', getMessage('statusActive', 'Active on WhatsApp Web'));
  }
}

async function refreshStatus(settings) {
  const [tab] = await queryTabs({ active: true, currentWindow: true });
  activeTabId = tab?.id ?? null;

  if (activeTabId == null) {
    renderStatus(settings, null);
    return;
  }

  try {
    const status = await sendTabMessage(activeTabId, { type: 'NIAC_GET_STATUS' });
    renderStatus(settings, status);
  } catch {
    renderStatus(settings, null);
  }
}

async function init() {
  localize();

  const settings = await loadSettings();
  $('#enabled').checked = settings.enabled;
  $('#blockLinks').checked = settings.blockLinks;
  $('#showBadge').checked = settings.showBadge;
  $('#version').textContent = `v${api?.runtime?.getManifest?.().version ?? '0.1.0'}`;

  await refreshStatus(settings);

  for (const [id, key] of [
    ['enabled', 'enabled'],
    ['blockLinks', 'blockLinks'],
    ['showBadge', 'showBadge'],
  ]) {
    $(`#${id}`).addEventListener('change', async (event) => {
      const value = event.target.checked;
      settings[key] = value;
      await setSetting(key, value);

      if (key === 'enabled') {
        if (!currentStatus?.active) {
          renderStatus(settings, null);
        } else if (value) {
          setStatus('active', getMessage('statusActive', 'Active on WhatsApp Web'));
        } else {
          setStatus('paused', getMessage('statusPaused', 'Protection paused'));
        }
      }
    });
  }

  onRuntimeMessage((message, sender) => {
    if (message?.type !== 'NIAC_STATS') return false;
    if (sender.tab?.id == null || sender.tab.id !== activeTabId) return false;

    setCount(message.count);
    return false;
  });
}

init().catch((error) => {
  console.error('[No AI Chats] popup failed to initialize', error);
});

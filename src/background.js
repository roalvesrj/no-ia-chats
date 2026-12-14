import {
  api,
  DEFAULTS,
  loadSettings,
  onSettingsChanged,
  queryTabs,
  storageGet,
  storageSet,
} from './shared/browser.js';

const BADGE_COLOR = '#e11d48';

function setBadge(tabId, text) {
  try {
    const result = api?.action?.setBadgeText?.({ tabId, text });
    result?.catch?.(() => {});
  } catch {
    // Tab closed or extension reloading.
  }
}

function setBadgeStyle() {
  try {
    const color = api?.action?.setBadgeBackgroundColor?.({ color: BADGE_COLOR });
    color?.catch?.(() => {});
  } catch {
    // Ignore.
  }
}

async function updateBadge(tabId, count) {
  const { showBadge } = await loadSettings();
  const text = showBadge && count > 0 ? (count > 99 ? '99+' : String(count)) : '';
  setBadge(tabId, text);
}

async function clearAllBadges() {
  for (const tab of await queryTabs({})) {
    if (tab?.id != null) setBadge(tab.id, '');
  }
}

async function ensureDefaults() {
  const stored = await storageGet({});
  const missing = {};

  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (!(key in stored)) missing[key] = value;
  }

  if (Object.keys(missing).length > 0) await storageSet(missing);
  setBadgeStyle();
}

api?.runtime?.onInstalled?.addListener(() => {
  ensureDefaults();
});

api?.runtime?.onStartup?.addListener(() => {
  setBadgeStyle();
});

api?.runtime?.onMessage?.addListener((message, sender) => {
  if (message?.type !== 'NIAC_STATS') return false;
  if (sender.tab?.id == null) return false;

  updateBadge(sender.tab.id, Number(message.count) || 0);
  return false;
});

api?.tabs?.onUpdated?.addListener((tabId, info) => {
  if (info.status === 'loading') setBadge(tabId, '');
});

onSettingsChanged((changes) => {
  if (changes.showBadge === false) clearAllBadges();
});

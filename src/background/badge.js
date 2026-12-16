import {
  api,
  DEFAULTS,
  loadSettings,
  queryTabs,
  storageGet,
  storageSet,
} from '../shared/browser.js';

export const BADGE_COLOR = '#e11d48';

export function badgeText(count, showBadge) {
  const value = Number(count) || 0;
  if (!showBadge || value <= 0) return '';
  return value > 99 ? '99+' : String(value);
}

export function createBadgeController({
  browserApi = api,
  getSettings = () => loadSettings(browserApi),
} = {}) {
  function setBadge(tabId, text) {
    try {
      const result = browserApi?.action?.setBadgeText?.({ tabId, text });
      result?.catch?.(() => {});
    } catch {
      // Tab closed or extension reloading.
    }
  }

  function setBadgeStyle() {
    try {
      const color = browserApi?.action?.setBadgeBackgroundColor?.({ color: BADGE_COLOR });
      color?.catch?.(() => {});
    } catch {
      // Ignore.
    }
  }

  async function updateBadge(tabId, count) {
    const { showBadge } = await getSettings();
    setBadge(tabId, badgeText(count, showBadge));
  }

  async function clearAllBadges() {
    for (const tab of await queryTabs({}, browserApi)) {
      if (tab?.id != null) setBadge(tab.id, '');
    }
  }

  async function ensureDefaults() {
    const stored = await storageGet({}, browserApi);
    const missing = {};

    for (const [key, value] of Object.entries(DEFAULTS)) {
      if (!(key in stored)) missing[key] = value;
    }

    if (Object.keys(missing).length > 0) await storageSet(missing, browserApi);
    setBadgeStyle();
  }

  return { setBadge, setBadgeStyle, updateBadge, clearAllBadges, ensureDefaults };
}

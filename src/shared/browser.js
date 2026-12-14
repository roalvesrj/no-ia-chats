/**
 * Small compatibility layer for Firefox (`browser.*`, promise based) and
 * Chromium (`chrome.*`, promise based in MV3, callback based on older builds).
 * Everything degrades gracefully when the bundle is loaded outside an
 * extension context (used by the live DOM tests).
 */
export const api = globalThis.browser ?? globalThis.chrome ?? null;
export const hasExtensionApi = Boolean(api?.runtime?.id);

export const DEFAULTS = Object.freeze({
  enabled: true,
  blockLinks: true,
  showBadge: true,
});

export function storageGet(defaults) {
  const area = api?.storage?.sync;
  if (!area?.get) return Promise.resolve({ ...defaults });

  try {
    const result = area.get(defaults);
    if (result && typeof result.then === 'function') return result;
  } catch {
    // Fall through to the callback flavour.
  }

  return new Promise((resolve) => area.get(defaults, resolve));
}

export function storageSet(values) {
  const area = api?.storage?.sync;
  if (!area?.set) return Promise.resolve();

  try {
    const result = area.set(values);
    if (result && typeof result.then === 'function') return result;
  } catch {
    // Fall through to the callback flavour.
  }

  return new Promise((resolve) => area.set(values, resolve));
}

export function onSettingsChanged(listener) {
  const onChanged = api?.storage?.onChanged;
  if (!onChanged?.addListener) return () => {};

  const handler = (changes, areaName) => {
    if (areaName !== 'sync' && areaName !== 'local') return;
    const next = {};
    for (const [key, change] of Object.entries(changes)) next[key] = change.newValue;
    listener(next);
  };

  onChanged.addListener(handler);
  return () => onChanged.removeListener?.(handler);
}

export async function loadSettings() {
  const stored = await storageGet(DEFAULTS);
  const settings = { ...DEFAULTS };

  for (const key of Object.keys(DEFAULTS)) {
    if (typeof stored[key] === typeof DEFAULTS[key]) settings[key] = stored[key];
  }

  return settings;
}

export function setSetting(key, value) {
  return storageSet({ [key]: value });
}

export function getMessage(key, fallback = '') {
  try {
    return api?.i18n?.getMessage?.(key) || fallback;
  } catch {
    return fallback;
  }
}

export function sendRuntimeMessage(message) {
  try {
    const result = api?.runtime?.sendMessage?.(message);
    result?.catch?.(() => {});
  } catch {
    // The extension was reloaded or the context is gone.
  }
}

export function onRuntimeMessage(listener) {
  const onMessage = api?.runtime?.onMessage;
  if (!onMessage?.addListener) return () => {};
  onMessage.addListener(listener);
  return () => onMessage.removeListener?.(listener);
}

export function queryTabs(query) {
  if (!api?.tabs?.query) return Promise.resolve([]);

  try {
    const result = api.tabs.query(query);
    if (result && typeof result.then === 'function') return result;
  } catch {
    // Fall through to the callback flavour.
  }

  return new Promise((resolve) => api.tabs.query(query, resolve));
}

export function sendTabMessage(tabId, message) {
  if (!api?.tabs?.sendMessage) return Promise.reject(new Error('tabs API unavailable'));

  try {
    const result = api.tabs.sendMessage(tabId, message);
    if (result && typeof result.then === 'function') return result;
  } catch (error) {
    return Promise.reject(error);
  }

  return new Promise((resolve, reject) => {
    api.tabs.sendMessage(tabId, message, (response) => {
      const error = api.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve(response);
    });
  });
}

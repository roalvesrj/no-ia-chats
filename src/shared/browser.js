/**
 * Small compatibility layer for Firefox (`browser.*`, promise based) and
 * Chromium (`chrome.*`, promise based in MV3, callback based on older builds).
 *
 * Every helper accepts an optional `browserApi` so the modules can be tested
 * with fakes without touching the real extension globals.
 */
export const api = globalThis.browser ?? globalThis.chrome ?? null;

export const DEFAULTS = Object.freeze({
  enabled: true,
  hideNav: true,
  hideChats: true,
  hideDialogs: true,
  blockLinks: true,
  hideOverlay: true,
  showBadge: true,
  allowlist: [],
});

export function storageGet(defaults, browserApi = api) {
  const area = browserApi?.storage?.sync;
  if (!area?.get) return Promise.resolve({ ...defaults });

  try {
    const result = area.get(defaults);
    if (result && typeof result.then === 'function') return result;
  } catch {
    // Fall through to the callback flavour.
  }

  return new Promise((resolve) => {
    try {
      area.get(defaults, resolve);
    } catch {
      resolve({ ...defaults });
    }
  });
}

export function storageSet(values, browserApi = api) {
  const area = browserApi?.storage?.sync;
  if (!area?.set) return Promise.resolve();

  try {
    const result = area.set(values);
    if (result && typeof result.then === 'function') return result;
  } catch {
    // Fall through to the callback flavour.
  }

  return new Promise((resolve) => {
    try {
      area.set(values, resolve);
    } catch {
      resolve();
    }
  });
}

export function onSettingsChanged(listener, browserApi = api) {
  const onChanged = browserApi?.storage?.onChanged;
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

export async function loadSettings(browserApi = api) {
  const stored = await storageGet(DEFAULTS, browserApi);
  const settings = { ...DEFAULTS };

  for (const key of Object.keys(DEFAULTS)) {
    const fallback = DEFAULTS[key];
    const value = stored[key];

    if (Array.isArray(fallback)) {
      if (Array.isArray(value)) {
        settings[key] = value.filter((item) => typeof item === 'string');
      } else {
        settings[key] = [...fallback];
      }
    } else if (typeof value === typeof fallback) {
      settings[key] = value;
    }
  }

  return settings;
}

export function setSetting(key, value, browserApi = api) {
  return storageSet({ [key]: value }, browserApi);
}

export function getMessage(key, fallback = '', browserApi = api) {
  try {
    return browserApi?.i18n?.getMessage?.(key) || fallback;
  } catch {
    return fallback;
  }
}

export function sendRuntimeMessage(message, browserApi = api) {
  try {
    const result = browserApi?.runtime?.sendMessage?.(message);
    result?.catch?.(() => {});
  } catch {
    // The extension was reloaded or the context is gone.
  }
}

export function onRuntimeMessage(listener, browserApi = api) {
  const onMessage = browserApi?.runtime?.onMessage;
  if (!onMessage?.addListener) return () => {};
  onMessage.addListener(listener);
  return () => onMessage.removeListener?.(listener);
}

export function queryTabs(query, browserApi = api) {
  if (!browserApi?.tabs?.query) return Promise.resolve([]);

  try {
    const result = browserApi.tabs.query(query);
    if (result && typeof result.then === 'function') return result;
  } catch {
    // Fall through to the callback flavour.
  }

  return new Promise((resolve) => {
    try {
      browserApi.tabs.query(query, resolve);
    } catch {
      resolve([]);
    }
  });
}

export function sendTabMessage(tabId, message, browserApi = api) {
  if (!browserApi?.tabs?.sendMessage) return Promise.reject(new Error('tabs API unavailable'));

  try {
    const result = browserApi.tabs.sendMessage(tabId, message);
    if (result && typeof result.then === 'function') return result;
  } catch {
    // Fall through to the callback flavour.
  }

  return new Promise((resolve, reject) => {
    try {
      browserApi.tabs.sendMessage(tabId, message, (response) => {
        const error = browserApi.runtime?.lastError;
        if (error) reject(new Error(error.message));
        else resolve(response);
      });
    } catch (error) {
      reject(error);
    }
  });
}

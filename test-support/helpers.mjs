import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { JSDOM } from 'jsdom';

export const FIXTURE = readFileSync(
  new URL('../test/fixtures/whatsapp.html', import.meta.url),
  'utf8',
);

export function createDom(html = FIXTURE) {
  return new JSDOM(html, { url: 'https://web.whatsapp.com/' });
}

export function createFakeBrowser({
  settings = {},
  status = { active: true, total: 2, enabled: true },
  setRejects = false,
  sendTabRejects = false,
} = {}) {
  const calls = [];
  const listeners = { settings: null, message: null };
  const stored = { enabled: true, blockLinks: true, showBadge: true, ...settings };

  const browserApi = {
    i18n: {
      getMessage: () => undefined,
      getUILanguage: () => 'en-US',
    },
    storage: {
      sync: {
        get: async (defaults) => ({ ...defaults, ...stored }),
        set: async (values) => {
          if (setRejects) throw new Error('quota');
          calls.push(['set', values]);
          Object.assign(stored, values);
        },
      },
      onChanged: {
        addListener: (listener) => {
          listeners.settings = listener;
        },
        removeListener: () => {
          listeners.settings = null;
        },
      },
    },
    runtime: {
      id: 'test',
      getManifest: () => ({ version: '0.1.0' }),
      openOptionsPage: () => {
        calls.push(['openOptionsPage']);
      },
      sendMessage: (message) => {
        calls.push(['message', message]);
        return Promise.resolve();
      },
      onMessage: {
        addListener: (listener) => {
          listeners.message = listener;
        },
        removeListener: () => {
          listeners.message = null;
        },
      },
      lastError: undefined,
    },
    tabs: {
      query: async () => [{ id: 7 }],
      sendMessage: async () => {
        if (sendTabRejects) throw new Error('no receiver');
        return status;
      },
    },
  };

  return { browserApi, calls, listeners, stored };
}

export function createFakeBadgeBrowser({ showBadge = true, stored = {}, tabs = [{ id: 1 }] } = {}) {
  const calls = { badge: [], color: [], set: [] };

  const browserApi = {
    action: {
      setBadgeText: (options) => {
        calls.badge.push(options);
        return Promise.resolve();
      },
      setBadgeBackgroundColor: (options) => {
        calls.color.push(options);
        return Promise.resolve();
      },
    },
    storage: {
      sync: {
        get: async (defaults) => ({ ...defaults, ...stored }),
        set: async (values) => {
          calls.set.push(values);
          Object.assign(stored, values);
        },
      },
    },
    tabs: {
      query: async () => tabs,
    },
  };

  return { browserApi, calls, getSettings: async () => ({ showBadge }) };
}

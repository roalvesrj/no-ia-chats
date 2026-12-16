import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULTS,
  getMessage,
  loadSettings,
  onRuntimeMessage,
  onSettingsChanged,
  queryTabs,
  sendRuntimeMessage,
  sendTabMessage,
  storageGet,
  storageSet,
} from '../src/shared/browser.js';

test('storageGet uses promise APIs and falls back to defaults', async () => {
  const promiseApi = { storage: { sync: { get: async () => ({ enabled: false }) } } };
  assert.deepEqual(await storageGet(DEFAULTS, promiseApi), { enabled: false });

  assert.deepEqual(await storageGet(DEFAULTS, {}), DEFAULTS);
});

test('storageGet falls back to the callback flavour', async () => {
  const callbackApi = {
    storage: {
      sync: {
        get: (defaults, callback) => {
          if (!callback) throw new Error('callback required');
          assert.deepEqual(defaults, DEFAULTS);
          callback({ enabled: false });
        },
      },
    },
  };

  assert.deepEqual(await storageGet(DEFAULTS, callbackApi), { enabled: false });
});

test('storageSet supports promise and callback APIs', async () => {
  const saved = [];
  const promiseApi = {
    storage: {
      sync: {
        set: async (values) => {
          saved.push(values);
        },
      },
    },
  };
  await storageSet({ enabled: false }, promiseApi);
  assert.deepEqual(saved, [{ enabled: false }]);

  const callbackApi = {
    storage: {
      sync: {
        set: (values, callback) => {
          if (!callback) throw new Error('callback required');
          saved.push(values);
          callback();
        },
      },
    },
  };
  await storageSet({ showBadge: false }, callbackApi);
  assert.deepEqual(saved.at(-1), { showBadge: false });
});

test('loadSettings merges defaults and rejects values of the wrong type', async () => {
  const browserApi = {
    storage: {
      sync: {
        get: async () => ({
          enabled: 'nope',
          blockLinks: false,
          showBadge: null,
          allowlist: ['Muse', 42, 'Meta AI'],
        }),
      },
    },
  };

  assert.deepEqual(await loadSettings(browserApi), {
    ...DEFAULTS,
    enabled: true,
    blockLinks: false,
    showBadge: true,
    allowlist: ['Muse', 'Meta AI'],
  });
});

test('loadSettings migrates old storage by filling new settings with defaults', async () => {
  const browserApi = {
    storage: {
      sync: {
        get: async () => ({ enabled: false, blockLinks: true, showBadge: false }),
      },
    },
  };

  assert.deepEqual(await loadSettings(browserApi), {
    ...DEFAULTS,
    enabled: false,
    showBadge: false,
  });

  const badAllowlist = {
    storage: { sync: { get: async () => ({ allowlist: 'Muse' }) } },
  };
  assert.deepEqual((await loadSettings(badAllowlist)).allowlist, []);
});

test('onSettingsChanged only forwards sync/local changes and unsubscribes', () => {
  let listener;
  const browserApi = {
    storage: {
      onChanged: {
        addListener: (fn) => {
          listener = fn;
        },
        removeListener: () => {
          listener = null;
        },
      },
    },
  };

  const received = [];
  const unsubscribe = onSettingsChanged((next) => received.push(next), browserApi);

  listener({ enabled: { newValue: false } }, 'sync');
  listener({ enabled: { newValue: true } }, 'local');
  listener({ enabled: { newValue: false } }, 'managed');

  assert.deepEqual(received, [{ enabled: false }, { enabled: true }]);

  unsubscribe();
  assert.equal(listener, null);
});

test('getMessage returns the localized message or the fallback', () => {
  const browserApi = { i18n: { getMessage: (key) => (key === 'known' ? 'Known' : '') } };
  assert.equal(getMessage('known', 'fallback', browserApi), 'Known');
  assert.equal(getMessage('unknown', 'fallback', browserApi), 'fallback');
  assert.equal(getMessage('unknown', 'fallback', {}), 'fallback');
});

test('sendRuntimeMessage swallows missing APIs and rejections', async () => {
  assert.doesNotThrow(() => sendRuntimeMessage({ type: 'x' }, {}));

  let sent;
  sendRuntimeMessage(
    { type: 'x' },
    {
      runtime: {
        sendMessage: async (message) => {
          sent = message;
        },
      },
    },
  );
  await Promise.resolve();
  assert.deepEqual(sent, { type: 'x' });

  assert.doesNotThrow(() =>
    sendRuntimeMessage(
      { type: 'x' },
      {
        runtime: {
          sendMessage: () => Promise.reject(new Error('gone')),
        },
      },
    ),
  );
});

test('onRuntimeMessage subscribes and unsubscribes', () => {
  let listener;
  const browserApi = {
    runtime: {
      onMessage: {
        addListener: (fn) => {
          listener = fn;
        },
        removeListener: () => {
          listener = null;
        },
      },
    },
  };

  const unsubscribe = onRuntimeMessage(() => false, browserApi);
  assert.equal(typeof listener, 'function');
  unsubscribe();
  assert.equal(listener, null);
});

test('queryTabs supports promise and callback APIs', async () => {
  assert.deepEqual(
    await queryTabs({ active: true }, { tabs: { query: async () => [{ id: 1 }] } }),
    [{ id: 1 }],
  );

  const callbackApi = {
    tabs: {
      query: (query, callback) => {
        if (!callback) throw new Error('callback required');
        callback([{ id: 2 }]);
      },
    },
  };
  assert.deepEqual(await queryTabs({}, callbackApi), [{ id: 2 }]);
  assert.deepEqual(await queryTabs({}, {}), []);
});

test('sendTabMessage supports promise, callback and error APIs', async () => {
  assert.deepEqual(
    await sendTabMessage(1, { type: 'x' }, { tabs: { sendMessage: async () => ({ ok: true }) } }),
    { ok: true },
  );

  const callbackApi = {
    runtime: { lastError: null },
    tabs: {
      sendMessage: (tabId, message, callback) => {
        if (!callback) throw new Error('callback required');
        callback({ ok: true, tabId });
      },
    },
  };
  assert.deepEqual(await sendTabMessage(2, { type: 'x' }, callbackApi), {
    ok: true,
    tabId: 2,
  });

  const errorApi = {
    runtime: { lastError: { message: 'no receiver' } },
    tabs: {
      sendMessage: (_tabId, _message, callback) => {
        if (!callback) throw new Error('callback required');
        callback(undefined);
      },
    },
  };
  await assert.rejects(() => sendTabMessage(3, { type: 'x' }, errorApi), /no receiver/);
  await assert.rejects(() => sendTabMessage(3, { type: 'x' }, {}), /tabs API unavailable/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

import { initPopup } from '../src/popup/popup.js';
import { createFakeBrowser } from '../test-support/helpers.mjs';

const POPUP_HTML = readFileSync(new URL('../src/popup/popup.html', import.meta.url), 'utf8');

function setup(options = {}) {
  const dom = new JSDOM(POPUP_HTML, { url: 'https://example.test/' });
  const fake = createFakeBrowser(options);
  return { dom, doc: dom.window.document, fake };
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

test('renders active status, count and version', async () => {
  const { doc, fake } = setup();
  const controller = await initPopup({ doc, browserApi: fake.browserApi });

  assert.equal(doc.getElementById('enabled').checked, true);
  assert.equal(doc.getElementById('blockLinks').checked, true);
  assert.equal(doc.getElementById('showBadge').checked, true);
  assert.equal(doc.getElementById('count').textContent, '2');
  assert.equal(doc.getElementById('statusText').textContent, 'Active on WhatsApp Web');
  assert.equal(doc.getElementById('version').textContent, 'v0.1.0');

  controller.destroy();
});

test('renders paused status after disabling protection', async () => {
  const { doc, fake } = setup();
  const controller = await initPopup({ doc, browserApi: fake.browserApi });

  const enabled = doc.getElementById('enabled');
  enabled.checked = false;
  enabled.dispatchEvent(new doc.defaultView.Event('change', { bubbles: true }));
  await settle();

  assert.equal(doc.getElementById('statusText').textContent, 'Protection paused');
  assert.equal(
    fake.calls.some(([kind, values]) => kind === 'set' && values.enabled === false),
    true,
  );

  controller.destroy();
});

test('renders inactive status when no content script answers', async () => {
  const { doc, fake } = setup({ sendTabRejects: true });
  const controller = await initPopup({ doc, browserApi: fake.browserApi });

  assert.equal(doc.getElementById('statusText').textContent, 'Open WhatsApp Web to activate');
  assert.equal(doc.getElementById('count').textContent, '0');

  controller.destroy();
});

test('renders inactive status when there is no active tab', async () => {
  const { doc, fake } = setup();
  fake.browserApi.tabs.query = async () => [];
  const controller = await initPopup({ doc, browserApi: fake.browserApi });

  assert.equal(doc.getElementById('statusText').textContent, 'Open WhatsApp Web to activate');

  const enabled = doc.getElementById('enabled');
  enabled.checked = false;
  enabled.dispatchEvent(new doc.defaultView.Event('change', { bubbles: true }));
  await settle();

  assert.equal(doc.getElementById('statusText').textContent, 'Open WhatsApp Web to activate');
  controller.destroy();
});

test('opens the options page from the popup', async () => {
  const { doc, fake } = setup();
  const controller = await initPopup({ doc, browserApi: fake.browserApi });

  doc.getElementById('open-options').click();

  assert.equal(
    fake.calls.some(([kind]) => kind === 'openOptionsPage'),
    true,
  );
  controller.destroy();
});

test('updates the counter from content stats messages', async () => {
  const { doc, fake } = setup();
  const controller = await initPopup({ doc, browserApi: fake.browserApi });

  fake.listeners.message?.({ type: 'NIAC_STATS', count: 5 }, { tab: { id: 7 } });

  assert.equal(doc.getElementById('count').textContent, '5');
  controller.destroy();
});

test('uses defaults and announces an error when settings cannot be loaded', async () => {
  const { doc, fake } = setup();
  fake.browserApi.storage.sync.get = () => Promise.reject(new Error('storage unavailable'));

  const controller = await initPopup({ doc, browserApi: fake.browserApi });

  assert.equal(doc.getElementById('enabled').checked, true);
  assert.equal(doc.getElementById('blockLinks').checked, true);
  assert.equal(doc.getElementById('showBadge').checked, true);
  assert.equal(doc.getElementById('error').hidden, false);
  assert.match(doc.getElementById('error').textContent, /Could not load settings/);

  controller.destroy();
});

test('reverts the switch and announces an error when storage fails', async () => {
  const { doc, fake } = setup({ setRejects: true });
  const controller = await initPopup({ doc, browserApi: fake.browserApi });

  const enabled = doc.getElementById('enabled');
  enabled.checked = false;
  enabled.dispatchEvent(new doc.defaultView.Event('change', { bubbles: true }));
  await settle();

  assert.equal(enabled.checked, true);
  assert.equal(doc.getElementById('error').hidden, false);
  assert.match(doc.getElementById('error').textContent, /Could not save settings/);

  controller.destroy();
});

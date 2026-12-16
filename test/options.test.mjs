import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

import { initOptions, parseAllowlist } from '../src/options/options.js';
import { createFakeBrowser } from '../test-support/helpers.mjs';

const OPTIONS_HTML = readFileSync(new URL('../src/options/options.html', import.meta.url), 'utf8');

function setup(options = {}) {
  const dom = new JSDOM(OPTIONS_HTML, { url: 'chrome-extension://test/options/options.html' });
  const fake = createFakeBrowser(options);
  return { dom, doc: dom.window.document, fake };
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function change(doc, id, checked) {
  const input = doc.getElementById(id);
  input.checked = checked;
  input.dispatchEvent(new doc.defaultView.Event('change', { bubbles: true }));
}

test('parseAllowlist trims, drops empties and deduplicates normalized titles', () => {
  assert.deepEqual(parseAllowlist(' Muse \n\nMeta AI\nmuse\n  MUSE  \n✨'), ['Muse', 'Meta AI']);
  assert.deepEqual(parseAllowlist(''), []);
});

test('renders settings and allowlist from storage', async () => {
  const { doc, fake } = setup({ settings: { allowlist: ['Muse'] } });
  const controller = await initOptions({ doc, browserApi: fake.browserApi });

  for (const id of [
    'enabled',
    'showBadge',
    'hideNav',
    'hideChats',
    'hideDialogs',
    'blockLinks',
    'hideOverlay',
  ]) {
    assert.equal(doc.getElementById(id).checked, true, id);
  }
  assert.equal(doc.getElementById('allowlist').value, 'Muse');

  controller.destroy();
});

test('switches save automatically and announce status', async () => {
  const { doc, fake } = setup();
  const controller = await initOptions({ doc, browserApi: fake.browserApi });

  change(doc, 'hideChats', false);
  await settle();

  assert.equal(
    fake.calls.some(([kind, values]) => kind === 'set' && values.hideChats === false),
    true,
  );
  assert.equal(doc.getElementById('status').textContent, 'Settings saved.');

  controller.destroy();
});

test('allowlist form saves normalized titles', async () => {
  const { doc, fake } = setup();
  const controller = await initOptions({ doc, browserApi: fake.browserApi });

  const textarea = doc.getElementById('allowlist');
  textarea.value = ' Muse \n\n Meta AI \nmuse \n';
  doc
    .getElementById('settings-form')
    .dispatchEvent(new doc.defaultView.Event('submit', { bubbles: true, cancelable: true }));
  await settle();

  assert.deepEqual(
    fake.calls.find(([kind, values]) => kind === 'set' && 'allowlist' in values)?.[1],
    { allowlist: ['Muse', 'Meta AI'] },
  );
  assert.equal(textarea.value, 'Muse\nMeta AI');
  assert.equal(doc.getElementById('status').textContent, 'Allowlist saved.');

  controller.destroy();
});

test('allowlist rejects more than 100 titles', async () => {
  const { doc, fake } = setup();
  const controller = await initOptions({ doc, browserApi: fake.browserApi });

  const textarea = doc.getElementById('allowlist');
  textarea.value = Array.from({ length: 101 }, (_, i) => `Chat ${i}`).join('\n');
  doc
    .getElementById('settings-form')
    .dispatchEvent(new doc.defaultView.Event('submit', { bubbles: true, cancelable: true }));
  await settle();

  assert.equal(
    fake.calls.some(([kind, values]) => kind === 'set' && 'allowlist' in values),
    false,
  );
  assert.equal(doc.getElementById('error').hidden, false);
  assert.match(doc.getElementById('error').textContent, /limited to 100/);

  controller.destroy();
});

test('storage failure reverts a switch and shows an error', async () => {
  const { doc, fake } = setup({ setRejects: true });
  const controller = await initOptions({ doc, browserApi: fake.browserApi });

  change(doc, 'hideNav', false);
  await settle();

  assert.equal(doc.getElementById('hideNav').checked, true);
  assert.equal(doc.getElementById('error').hidden, false);
  assert.match(doc.getElementById('error').textContent, /Could not save settings/);

  controller.destroy();
});

test('external storage changes update controls and allowlist', async () => {
  const { doc, fake } = setup();
  const controller = await initOptions({ doc, browserApi: fake.browserApi });

  fake.listeners.settings?.(
    {
      hideChats: { newValue: false },
      allowlist: { newValue: ['Muse'] },
    },
    'sync',
  );

  assert.equal(doc.getElementById('hideChats').checked, false);
  assert.equal(doc.getElementById('allowlist').value, 'Muse');

  controller.destroy();
});

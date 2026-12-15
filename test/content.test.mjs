import test from 'node:test';
import assert from 'node:assert/strict';

import { initContent } from '../src/content/content.js';
import { createDom, createFakeBrowser } from '../test-support/helpers.mjs';

async function setup({ settings = {}, observe = false } = {}) {
  const dom = createDom();
  const fake = createFakeBrowser({ settings });
  const controller = await initContent({
    doc: dom.window.document,
    win: dom.window,
    browserApi: fake.browserApi,
    observe,
  });

  return { dom, doc: dom.window.document, fake, controller };
}

function askStatus(fake, message = { type: 'NIAC_GET_STATUS' }) {
  let response;
  fake.listeners.message?.(message, {}, (value) => {
    response = value;
  });
  return response;
}

test('initializes content, publishes stats and answers status requests', async () => {
  const { doc, fake, controller } = await setup();

  assert.equal(doc.querySelectorAll('[data-niac-hidden]').length, 7);
  assert.equal(doc.querySelectorAll('[data-niac-unlinked]').length, 2);
  assert.equal(doc.documentElement.hasAttribute('data-niac-enabled'), true);

  const status = askStatus(fake);
  assert.equal(status.active, true);
  assert.equal(status.host, 'web.whatsapp.com');
  assert.equal(status.enabled, true);
  assert.equal(status.total, 9);

  assert.ok(
    fake.calls.some(
      ([kind, message]) =>
        kind === 'message' && message.type === 'NIAC_STATS' && message.count === 9,
    ),
  );

  controller.destroy();
});

test('pausing restores the DOM and disconnects the observer', async () => {
  const { doc, fake, controller } = await setup();

  fake.listeners.settings?.({ enabled: { newValue: false } }, 'sync');

  assert.equal(doc.querySelectorAll('[data-niac-hidden]').length, 0);
  assert.equal(doc.querySelectorAll('[data-niac-unlinked]').length, 0);
  assert.equal(doc.documentElement.hasAttribute('data-niac-enabled'), false);
  assert.equal(askStatus(fake).enabled, false);

  doc
    .querySelector('#pane-side [role="grid"]')
    .insertAdjacentHTML(
      'beforeend',
      `<div role="row" data-testid="off-row"><div role="gridcell" tabindex="0"><div data-testid="cell-frame-title"><span title="Muse">Muse</span></div></div></div>`,
    );
  await new Promise((resolve) => setTimeout(resolve, 320));
  assert.equal(
    doc.querySelector('[data-testid="off-row"]').hasAttribute('data-niac-hidden'),
    false,
  );

  controller.destroy();
});

test('enabling again restores protection and reconnects scans', async () => {
  const { doc, fake, controller } = await setup({ settings: { enabled: false } });

  assert.equal(doc.querySelectorAll('[data-niac-hidden]').length, 0);
  fake.listeners.settings?.({ enabled: { newValue: true } }, 'sync');
  assert.equal(doc.querySelectorAll('[data-niac-hidden]').length, 7);

  doc
    .querySelector('#pane-side [role="grid"]')
    .insertAdjacentHTML(
      'beforeend',
      `<div role="row" data-testid="on-row"><div role="gridcell" tabindex="0"><div data-testid="cell-frame-title"><span title="Muse">Muse</span></div></div></div>`,
    );
  await new Promise((resolve) => setTimeout(resolve, 320));
  assert.equal(doc.querySelector('[data-testid="on-row"]').hasAttribute('data-niac-hidden'), true);

  controller.destroy();
});

test('the AI links setting restores and re-applies links', async () => {
  const { doc, fake, controller } = await setup();

  fake.listeners.settings?.({ blockLinks: { newValue: false } }, 'sync');
  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), false);
  assert.equal(doc.getElementById('message-link').getAttribute('tabindex'), null);

  fake.listeners.settings?.({ blockLinks: { newValue: true } }, 'sync');
  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), true);

  controller.destroy();
});

test('per-surface settings toggle independently and update root attributes', async () => {
  const { doc, fake, controller } = await setup();
  const navAi = doc.querySelector('[aria-label="Meta AI"]');
  const metaRow = doc.querySelector('[title="Meta AI"]').closest('[role="row"]');

  assert.equal(doc.documentElement.hasAttribute('data-niac-hide-nav'), true);
  assert.equal(doc.documentElement.hasAttribute('data-niac-hide-chats'), true);

  fake.listeners.settings?.({ hideNav: { newValue: false } }, 'sync');
  assert.equal(doc.documentElement.hasAttribute('data-niac-hide-nav'), false);
  assert.equal(navAi.hasAttribute('data-niac-hidden'), false);
  assert.equal(metaRow.hasAttribute('data-niac-hidden'), true);

  fake.listeners.settings?.(
    { hideNav: { newValue: true }, hideChats: { newValue: false } },
    'sync',
  );
  assert.equal(navAi.hasAttribute('data-niac-hidden'), true);
  assert.equal(metaRow.hasAttribute('data-niac-hidden'), false);
  assert.equal(doc.documentElement.hasAttribute('data-niac-hide-chats'), false);

  fake.listeners.settings?.({ hideDialogs: { newValue: false } }, 'sync');
  assert.equal(doc.querySelector('[role="dialog"]').hasAttribute('data-niac-hidden'), false);

  controller.destroy();
  assert.equal(doc.documentElement.hasAttribute('data-niac-hide-nav'), false);
  assert.equal(doc.documentElement.hasAttribute('data-niac-hide-chats'), false);
});

test('the overlay surface can be disabled and allowlisted chats stay visible', async () => {
  const { doc, fake, controller } = await setup();
  const title = doc.querySelector('[data-testid="conversation-info-header-chat-title"]');

  fake.listeners.settings?.({ hideOverlay: { newValue: false } }, 'sync');
  title.textContent = 'Meta AI';
  controller.blocker.scan();
  assert.equal(doc.getElementById('niac-blocked-overlay'), null);
  assert.equal(doc.querySelector('#main').hasAttribute('data-niac-conversation-hidden'), false);

  fake.listeners.settings?.({ hideOverlay: { newValue: true } }, 'sync');
  assert.ok(doc.getElementById('niac-blocked-overlay'));
  title.textContent = 'Vida';
  controller.blocker.scan();
  assert.equal(doc.getElementById('niac-blocked-overlay'), null);

  fake.listeners.settings?.({ allowlist: { newValue: ['Muse'] } }, 'sync');
  const museRow = doc.querySelector('[title="Muse"]').closest('[role="row"]');
  const metaRow = doc.querySelector('[title="Meta AI"]').closest('[role="row"]');
  assert.equal(museRow.hasAttribute('data-niac-hidden'), false);
  assert.equal(museRow.getAttribute('data-niac-allowed'), '1');
  assert.equal(metaRow.hasAttribute('data-niac-hidden'), true);

  fake.listeners.settings?.({ allowlist: { newValue: [] } }, 'sync');
  assert.equal(museRow.hasAttribute('data-niac-hidden'), true);
  assert.equal(museRow.hasAttribute('data-niac-allowed'), false);

  controller.destroy();
});

test('new links inside the conversation are neutralized after a mutation', async () => {
  const { doc, controller } = await setup({ observe: true });
  const link = doc.createElement('a');
  link.id = 'late-link';
  link.href = 'https://muse.ai/late';
  link.textContent = 'late';
  doc.querySelector('#main').append(link);

  await new Promise((resolve) => setTimeout(resolve, 400));

  assert.equal(link.hasAttribute('data-niac-unlinked'), true);
  controller.destroy();
});

test('links typed into the composer are left alone', async () => {
  const { doc, controller } = await setup({ observe: true });
  const composer = doc.querySelector('[data-testid="conversation-compose-box-input"]');
  const composerLink = doc.createElement('a');
  composerLink.href = 'https://meta.ai/typed';
  composerLink.textContent = 'typed';
  composer.append(composerLink);

  await new Promise((resolve) => setTimeout(resolve, 350));
  assert.equal(composerLink.hasAttribute('data-niac-unlinked'), false);

  const messageLink = doc.createElement('a');
  messageLink.href = 'https://meta.ai/received';
  messageLink.textContent = 'received';
  doc.querySelector('#main').insertBefore(messageLink, composer);

  await new Promise((resolve) => setTimeout(resolve, 400));
  assert.equal(messageLink.hasAttribute('data-niac-unlinked'), true);
  assert.equal(composerLink.hasAttribute('data-niac-unlinked'), false);

  controller.destroy();
});

test('forces a stats message when only the badge setting changes', async () => {
  const { fake, controller } = await setup();
  fake.calls.length = 0;

  fake.listeners.settings?.({ showBadge: { newValue: false } }, 'sync');

  const statsMessages = fake.calls.filter(
    ([kind, message]) => kind === 'message' && message.type === 'NIAC_STATS',
  );
  assert.equal(statsMessages.length, 1);
  assert.equal(statsMessages[0][1].count, 9);

  controller.destroy();
});

test('falls back to defaults when storage is unavailable', async () => {
  const dom = createDom();
  const fake = createFakeBrowser();
  fake.browserApi.storage.sync.get = () => Promise.reject(new Error('storage unavailable'));

  const controller = await initContent({
    doc: dom.window.document,
    win: dom.window,
    browserApi: fake.browserApi,
    observe: false,
  });

  assert.equal(dom.window.document.querySelectorAll('[data-niac-hidden]').length, 7);
  controller.destroy();
});

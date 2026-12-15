import test from 'node:test';
import assert from 'node:assert/strict';

import { whatsapp } from '../src/content/adapters/whatsapp.js';
import { isAiChatTitle } from '../src/content/ai-names.js';
import { createBlocker } from '../src/content/engine.js';
import { createDom } from '../test-support/helpers.mjs';

function setup({
  enabled = true,
  blockLinks = true,
  hideNav = true,
  hideChats = true,
  hideDialogs = true,
  hideOverlay = true,
  allowlist = [],
  messages = {},
} = {}) {
  const dom = createDom();
  const doc = dom.window.document;
  const state = {
    enabled,
    blockLinks,
    hideNav,
    hideChats,
    hideDialogs,
    hideOverlay,
    allowlist: [...allowlist],
  };
  const changes = [];

  const blocker = createBlocker({
    doc,
    adapter: whatsapp,
    isEnabled: () => state.enabled,
    blockLinks: () => state.blockLinks,
    hideNav: () => state.hideNav,
    hideChats: () => state.hideChats,
    hideDialogs: () => state.hideDialogs,
    hideOverlay: () => state.hideOverlay,
    allowlist: () => state.allowlist,
    messages: {
      overlayTitle: 'Blocked',
      overlayBody: 'Hidden',
      overlayAction: 'Go to chats',
      ...messages,
    },
    language: 'en-US',
    onChange: (stats) => changes.push(stats),
  });

  return { dom, doc, blocker, state, changes };
}

function hiddenTitles(doc) {
  return Array.from(doc.querySelectorAll('#pane-side [role="row"][data-niac-hidden]')).map(
    (row) => row.querySelector('[data-testid="cell-frame-title"] span')?.textContent,
  );
}

function stubRect(element, rect) {
  element.getBoundingClientRect = () => ({
    ...rect,
    x: rect.left,
    y: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    toJSON() {
      return this;
    },
  });
}

test('removes nav entries, AI chats and consent dialogs without touching real chats', () => {
  const { doc, blocker } = setup();
  const stats = blocker.scan();

  assert.equal(doc.documentElement.hasAttribute('data-niac-enabled'), true);
  assert.equal(doc.querySelector('[aria-label="Meta AI"]').hasAttribute('data-niac-hidden'), true);
  assert.equal(doc.querySelector('[aria-label="Muse"]').hasAttribute('data-niac-hidden'), true);

  assert.deepEqual(hiddenTitles(doc).sort(), ['Meta AI', 'Muse']);
  assert.equal(
    doc.querySelector('[title="Museu"]').closest('[role="row"]').hasAttribute('data-niac-hidden'),
    false,
  );
  assert.equal(
    doc
      .querySelector('[title="Meta AI News"]')
      .closest('[role="row"]')
      .hasAttribute('data-niac-hidden'),
    false,
  );

  const askButton = Array.from(doc.querySelectorAll('button')).find((button) =>
    button.textContent.includes('Perguntar à Meta AI'),
  );
  assert.equal(askButton.hasAttribute('data-niac-hidden'), true);
  assert.equal(doc.querySelector('[role="dialog"]').hasAttribute('data-niac-hidden'), true);

  assert.equal(stats.hidden, 7);
  assert.equal(stats.links, 2);
  assert.equal(stats.total, 9);
});

test('keeps message text and only makes AI links inert inside conversations', () => {
  const { doc, blocker } = setup();
  blocker.scan();

  const message = doc.querySelector('#main .message');
  assert.equal(message.textContent.includes('I do not like Meta AI.'), true);
  assert.equal(message.closest('[data-niac-hidden]'), null);

  for (const id of ['message-link', 'message-link-2']) {
    const link = doc.getElementById(id);
    assert.equal(link.hasAttribute('data-niac-unlinked'), true);
    assert.equal(link.getAttribute('tabindex'), '-1');
    assert.equal(link.textContent.length > 0, true);
  }

  assert.equal(doc.getElementById('promo').hasAttribute('data-niac-hidden'), true);
});

test('the links setting disables AI link handling and restores previous links', () => {
  const { doc, blocker, state } = setup({ blockLinks: false });
  blocker.scan();

  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), false);
  assert.equal(doc.getElementById('message-link-2').hasAttribute('data-niac-unlinked'), false);
  assert.equal(doc.getElementById('promo').hasAttribute('data-niac-hidden'), false);

  state.blockLinks = true;
  blocker.scan();
  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), true);

  state.blockLinks = false;
  blocker.scan();
  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), false);
  assert.equal(doc.getElementById('message-link').getAttribute('tabindex'), null);
});

test('turning the links setting off restores chrome links too', () => {
  const { doc, blocker, state } = setup();
  blocker.scan();
  assert.equal(doc.getElementById('promo').hasAttribute('data-niac-hidden'), true);
  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), true);

  state.blockLinks = false;
  blocker.scan();
  assert.equal(doc.getElementById('promo').hasAttribute('data-niac-hidden'), false);
  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), false);

  state.blockLinks = true;
  blocker.scan();
  assert.equal(doc.getElementById('promo').hasAttribute('data-niac-hidden'), true);
  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), true);
});

test('partial scans can skip conversation links until the conversation changes', () => {
  const { doc, blocker } = setup();
  blocker.scan({ includeConversationLinks: false });

  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), false);
  assert.equal(doc.getElementById('promo').hasAttribute('data-niac-hidden'), true);

  blocker.scan({ includeConversationLinks: true });
  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), true);
});

test('shows a reversible overlay when an AI conversation is open', () => {
  const { doc, blocker } = setup();
  const main = doc.querySelector('#main');
  stubRect(main, { left: 10, top: 20, width: 300, height: 200 });
  blocker.scan();

  const title = doc.querySelector('[data-testid="conversation-info-header-chat-title"]');
  title.textContent = 'Meta AI';
  assert.equal(blocker.isAiConversationOpen(), true);
  let stats = blocker.scan();
  assert.equal(stats.aiChatOpen, true);
  assert.equal(main.hasAttribute('data-niac-conversation-hidden'), true);
  assert.equal(main.inert, true);

  const overlay = doc.getElementById('niac-blocked-overlay');
  assert.ok(overlay);
  assert.equal(overlay.getAttribute('role'), 'alert');
  assert.equal(overlay.getAttribute('aria-live'), null);
  assert.equal(overlay.getAttribute('lang'), 'en-US');
  assert.equal(overlay.tabIndex, -1);
  assert.equal(overlay.style.left, '10px');
  assert.equal(overlay.style.width, '300px');
  assert.equal(doc.activeElement, overlay);
  assert.equal(overlay.querySelector('button').textContent, 'Go to chats');
  assert.ok(overlay.querySelector('[data-niac-action="chats"]'));

  overlay.querySelector('button').click();
  assert.equal(doc.activeElement, doc.querySelector('#pane-side [role="row"] [role="gridcell"]'));

  title.textContent = 'Vida';
  stats = blocker.scan();
  assert.equal(stats.aiChatOpen, false);
  assert.equal(main.hasAttribute('data-niac-conversation-hidden'), false);
  assert.equal(main.inert, false);
  assert.equal(doc.getElementById('niac-blocked-overlay'), null);
});

test('repositions the overlay when the conversation rect changes', () => {
  const { doc, blocker } = setup();
  const main = doc.querySelector('#main');
  stubRect(main, { left: 0, top: 0, width: 100, height: 100 });
  doc.querySelector('[data-testid="conversation-info-header-chat-title"]').textContent = 'Muse';
  blocker.scan();

  stubRect(main, { left: 40, top: 50, width: 500, height: 400 });
  blocker.reposition();

  const overlay = doc.getElementById('niac-blocked-overlay');
  assert.equal(overlay.style.left, '40px');
  assert.equal(overlay.style.top, '50px');
  assert.equal(overlay.style.width, '500px');
  assert.equal(overlay.style.height, '400px');
});

test('handles a missing conversation without creating an overlay', () => {
  const { doc, blocker } = setup();
  doc.querySelector('#main').remove();
  assert.doesNotThrow(() => blocker.scan());
  assert.equal(doc.getElementById('niac-blocked-overlay'), null);
});

test('preserves the original aria-hidden and inert state', () => {
  const { doc, blocker, state } = setup();
  const main = doc.querySelector('#main');
  const title = doc.querySelector('[data-testid="conversation-info-header-chat-title"]');
  stubRect(main, { left: 0, top: 0, width: 300, height: 200 });

  main.setAttribute('aria-hidden', 'false');
  main.inert = true;
  title.textContent = 'Meta AI';
  blocker.scan();

  assert.equal(main.getAttribute('aria-hidden'), 'true');
  assert.equal(main.inert, true);

  state.enabled = false;
  blocker.scan();
  assert.equal(main.getAttribute('aria-hidden'), 'false');
  assert.equal(main.inert, true);
});

test('restores a previous non-empty tabindex', () => {
  const { doc, blocker, state } = setup();
  const link = doc.getElementById('message-link');
  link.setAttribute('tabindex', '3');
  blocker.scan();
  assert.equal(link.getAttribute('tabindex'), '-1');

  state.enabled = false;
  blocker.scan();
  assert.equal(link.getAttribute('tabindex'), '3');
});

test('hides the overlay if the conversation is removed and handles a zero rect', () => {
  const { doc, blocker } = setup();
  const main = doc.querySelector('#main');
  const title = doc.querySelector('[data-testid="conversation-info-header-chat-title"]');

  title.textContent = 'Muse';
  blocker.scan();

  const overlay = doc.getElementById('niac-blocked-overlay');
  assert.ok(overlay);
  assert.equal(overlay.style.display, 'none');

  blocker.reposition();
  assert.equal(overlay.style.display, 'none');

  main.remove();
  blocker.reposition();
  assert.equal(overlay.style.display, 'none');
  blocker.scan();
  assert.equal(doc.getElementById('niac-blocked-overlay'), null);
});

test('skips listitems that wrap a chat row', () => {
  const { doc, blocker } = setup();
  const grid = doc.querySelector('#pane-side [role="grid"]');
  grid.insertAdjacentHTML(
    'beforeend',
    `<div role="listitem" id="nested-listitem">
      <div role="row" id="nested-row" data-testid="nested-row">
        <div role="gridcell" tabindex="0">
          <div data-testid="cell-frame-title"><span title="Muse">Muse</span></div>
        </div>
      </div>
    </div>`,
  );

  blocker.scan();

  assert.equal(doc.getElementById('nested-listitem').hasAttribute('data-niac-hidden'), false);
  assert.equal(doc.getElementById('nested-row').hasAttribute('data-niac-hidden'), true);
});

test('ignores rows without a title', () => {
  const { doc, blocker } = setup();
  const grid = doc.querySelector('#pane-side [role="grid"]');
  grid.insertAdjacentHTML(
    'beforeend',
    `<div role="row" id="untitled-row" data-testid="untitled-row">
      <div role="gridcell" tabindex="0"><div data-testid="cell-frame-title"></div></div>
    </div>`,
  );

  assert.doesNotThrow(() => blocker.scan());
  assert.equal(doc.getElementById('untitled-row').hasAttribute('data-niac-hidden'), false);
  assert.equal(whatsapp.getChatTitle(doc.getElementById('untitled-row')), '');
});

test('emits stats only when they change', () => {
  const { blocker, changes } = setup();
  blocker.scan();
  assert.equal(changes.length, 1);
  blocker.scan();
  assert.equal(changes.length, 1);
});

test('reflows rows below hidden chats and clears on restore', () => {
  const { doc, blocker, state } = setup();
  blocker.scan();

  const vida = doc.querySelector('[title="Vida"]').closest('[role="row"]');
  const museu = doc.querySelector('[title="Museu"]').closest('[role="row"]');
  const news = doc.querySelector('[title="Meta AI News"]').closest('[role="row"]');

  assert.equal(vida.hasAttribute('data-niac-reflowed'), false);
  assert.equal(museu.getAttribute('data-niac-reflowed'), '1');
  assert.equal(museu.style.getPropertyValue('--niac-reflow-y'), '-152px');
  assert.equal(news.style.getPropertyValue('--niac-reflow-y'), '-152px');

  state.enabled = false;
  blocker.scan();

  assert.equal(doc.querySelectorAll('[data-niac-reflowed]').length, 0);
  assert.equal(doc.querySelectorAll('[data-niac-row-height]').length, 0);
  assert.equal(museu.style.getPropertyValue('--niac-reflow-y'), '');
});

test('does not hide allowlisted AI-like chat titles', () => {
  const { doc, blocker } = setup({ allowlist: ['Muse'] });
  blocker.scan();

  const museRow = doc.querySelector('[title="Muse"]').closest('[role="row"]');
  const metaRow = doc.querySelector('[title="Meta AI"]').closest('[role="row"]');
  const museu = doc.querySelector('[title="Museu"]').closest('[role="row"]');

  assert.equal(museRow.hasAttribute('data-niac-hidden'), false);
  assert.equal(museRow.getAttribute('data-niac-allowed'), '1');
  assert.equal(metaRow.hasAttribute('data-niac-hidden'), true);
  assert.equal(museu.style.getPropertyValue('--niac-reflow-y'), '-76px');
});

test('per-surface flags skip only their own pass', () => {
  const nav = setup({ hideNav: false });
  nav.blocker.scan();
  assert.equal(
    nav.doc.querySelector('[aria-label="Meta AI"]').hasAttribute('data-niac-hidden'),
    false,
  );
  assert.equal(
    nav.doc
      .querySelector('[title="Meta AI"]')
      .closest('[role="row"]')
      .hasAttribute('data-niac-hidden'),
    true,
  );

  const chats = setup({ hideChats: false });
  chats.blocker.scan();
  assert.equal(
    chats.doc
      .querySelector('[title="Meta AI"]')
      .closest('[role="row"]')
      .hasAttribute('data-niac-hidden'),
    false,
  );
  assert.equal(
    chats.doc.querySelector('[aria-label="Meta AI"]').hasAttribute('data-niac-hidden'),
    true,
  );
  assert.equal(chats.doc.querySelectorAll('[data-niac-reflowed]').length, 0);

  const dialogs = setup({ hideDialogs: false });
  dialogs.blocker.scan();
  assert.equal(
    dialogs.doc.querySelector('[role="dialog"]').hasAttribute('data-niac-hidden'),
    false,
  );

  const overlay = setup({ hideOverlay: false });
  const main = overlay.doc.querySelector('#main');
  stubRect(main, { left: 0, top: 0, width: 300, height: 200 });
  overlay.doc.querySelector('[data-testid="conversation-info-header-chat-title"]').textContent =
    'Meta AI';
  const stats = overlay.blocker.scan();
  assert.equal(stats.aiChatOpen, false);
  assert.equal(main.hasAttribute('data-niac-conversation-hidden'), false);
  assert.equal(overlay.doc.getElementById('niac-blocked-overlay'), null);
});

test('title matching is exact enough for the conversation header', () => {
  assert.equal(isAiChatTitle('Meta AI'), true);
  assert.equal(isAiChatTitle('Muse'), true);
  assert.equal(isAiChatTitle('Museu'), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

import { whatsapp } from '../src/content/adapters/whatsapp.js';
import { createBlocker } from '../src/content/engine.js';
import { isAiChatTitle } from '../src/content/ai-names.js';

const FIXTURE = `<!doctype html>
<html>
  <body>
    <div id="app">
      <header data-testid="chatlist-header">
        <div data-testid="navbar-primary-section">
          <button data-navbar-item aria-label="Conversas">Conversas</button>
          <button data-navbar-item aria-label="Meta AI"></button>
          <button data-navbar-item aria-label="Muse"></button>
        </div>
      </header>

      <div id="side">
        <div id="pane-side">
          <div role="grid">
            <div role="row" data-testid="list-item-0">
              <div role="gridcell">
                <div data-testid="cell-frame-title"><span title="Vida">Vida</span></div>
              </div>
            </div>
            <div role="row" data-testid="list-item-1">
              <div role="gridcell">
                <div data-testid="cell-frame-title"><span title="Meta AI">Meta AI</span></div>
              </div>
            </div>
            <div role="row" data-testid="list-item-2">
              <div role="gridcell">
                <div data-testid="cell-frame-title"><span title="Muse">Muse</span></div>
              </div>
            </div>
            <div role="row" data-testid="list-item-3">
              <div role="gridcell">
                <div data-testid="cell-frame-title"><span title="Museu">Museu</span></div>
              </div>
            </div>
            <div role="row" data-testid="list-item-4">
              <div role="gridcell">
                <div data-testid="cell-frame-title">
                  <span title="Meta AI News">Meta AI News</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section data-testid="intro-panel">
        <button><span>Perguntar à Meta AI</span></button>
        <button><span>Nova ligação</span></button>
        <a id="promo" href="https://www.meta.ai/">Learn more</a>
      </section>

      <div id="main">
        <header>
          <span data-testid="conversation-info-header-chat-title">Vida</span>
        </header>
        <div class="message">
          I do not like Meta AI. <a id="message-link" href="https://www.meta.ai/chat">meta.ai</a>
        </div>
        <a id="message-link-2" href="https://muse.ai/signup">Muse</a>
        <button aria-label="Anexar">Anexar</button>
      </div>

      <div role="dialog" aria-modal="true">
        <div data-testid="confirm-popup">Faça perguntas à Meta AI. Aceitar?</div>
      </div>
    </div>
  </body>
</html>`;

function setup({ enabled = () => true, blockLinks = () => true } = {}) {
  const dom = new JSDOM(FIXTURE, { url: 'https://web.whatsapp.com/' });
  const doc = dom.window.document;
  const blocker = createBlocker({
    doc,
    adapter: whatsapp,
    isEnabled: enabled,
    blockLinks,
    messages: { overlayTitle: 'Blocked', overlayBody: 'Hidden' },
  });
  return { dom, doc, blocker };
}

function hiddenTitles(doc) {
  return Array.from(doc.querySelectorAll('#pane-side [role="row"][data-niac-hidden]')).map(
    (row) => row.querySelector('[data-testid="cell-frame-title"] span')?.textContent,
  );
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

test('the links setting disables all AI link handling', () => {
  const { doc, blocker } = setup({ blockLinks: () => false });
  blocker.scan();

  assert.equal(doc.getElementById('message-link').hasAttribute('data-niac-unlinked'), false);
  assert.equal(doc.getElementById('message-link-2').hasAttribute('data-niac-unlinked'), false);
  assert.equal(doc.getElementById('promo').hasAttribute('data-niac-hidden'), false);
});

test('shows a reversible overlay when an AI conversation is open', () => {
  const { doc, blocker } = setup();
  blocker.scan();

  const title = doc.querySelector('[data-testid="conversation-info-header-chat-title"]');
  const main = doc.querySelector('#main');

  title.textContent = 'Meta AI';
  assert.equal(blocker.isAiConversationOpen(), true);
  let stats = blocker.scan();
  assert.equal(stats.aiChatOpen, true);
  assert.equal(main.hasAttribute('data-niac-conversation-hidden'), true);
  assert.equal(main.inert, true);
  assert.ok(doc.getElementById('niac-blocked-overlay'));

  title.textContent = 'Vida';
  stats = blocker.scan();
  assert.equal(stats.aiChatOpen, false);
  assert.equal(main.hasAttribute('data-niac-conversation-hidden'), false);
  assert.equal(main.inert, false);
  assert.equal(doc.getElementById('niac-blocked-overlay'), null);
});

test('pausing restores every attribute and removes the overlay', () => {
  let enabled = true;
  const { doc, blocker } = setup({ enabled: () => enabled });
  blocker.scan();

  doc.querySelector('[data-testid="conversation-info-header-chat-title"]').textContent = 'Muse';
  blocker.scan();
  assert.ok(doc.getElementById('niac-blocked-overlay'));

  enabled = false;
  const stats = blocker.scan();

  assert.equal(stats.total, 0);
  assert.equal(doc.querySelectorAll('[data-niac-hidden]').length, 0);
  assert.equal(doc.querySelectorAll('[data-niac-unlinked]').length, 0);
  assert.equal(doc.querySelectorAll('[data-niac-conversation-hidden]').length, 0);
  assert.equal(doc.documentElement.hasAttribute('data-niac-enabled'), false);
  assert.equal(doc.getElementById('niac-blocked-overlay'), null);
  assert.equal(doc.getElementById('message-link').hasAttribute('tabindex'), false);
});

test('title matching is exact enough for the conversation header', () => {
  assert.equal(isAiChatTitle('Meta AI'), true);
  assert.equal(isAiChatTitle('Muse'), true);
  assert.equal(isAiChatTitle('Museu'), false);
});

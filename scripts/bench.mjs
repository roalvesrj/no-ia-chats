#!/usr/bin/env node
/**
 * Synthetic scan benchmark. WhatsApp virtualizes its chat list, so 1000 rows
 * is intentionally pessimistic; the message/link volume is the interesting
 * part for long conversations.
 */
import { performance } from 'node:perf_hooks';
import { JSDOM } from 'jsdom';
import { whatsapp } from '../src/content/adapters/whatsapp.js';
import { createBlocker } from '../src/content/engine.js';

const ROWS = 1000;
const LINKS = 2000;
const BUTTONS = 500;
const ITERATIONS = 15;

const rows = Array.from({ length: ROWS }, (_, i) => {
  return `<div role="row" data-testid="list-item-${i}"><div role="gridcell" tabindex="0"><div data-testid="cell-frame-title"><span title="Chat ${i}">Chat ${i}</span></div></div></div>`;
}).join('');

const links = Array.from(
  { length: LINKS },
  (_, i) => `<a href="https://example.com/${i}">link ${i}</a>`,
).join('');

const buttons = Array.from({ length: BUTTONS }, (_, i) => `<button>Action ${i}</button>`).join('');

const dom = new JSDOM(
  `<!doctype html><html><body>
    <div id="app">
      <div id="side"><div id="pane-side"><div role="grid">${rows}</div></div></div>
      <div id="main"><header><span data-testid="conversation-info-header-chat-title">Vida</span></header>${links}${buttons}</div>
    </div>
  </body></html>`,
  { url: 'https://web.whatsapp.com/' },
);

const blocker = createBlocker({
  doc: dom.window.document,
  adapter: whatsapp,
  isEnabled: () => true,
});

function measure(label, options) {
  const samples = [];
  for (let i = 0; i < ITERATIONS; i++) {
    const start = performance.now();
    blocker.scan(options);
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  console.log(
    `${label}: avg ${average.toFixed(1)} ms | p50 ${samples[Math.floor(samples.length / 2)].toFixed(1)} ms | min ${samples[0].toFixed(1)} ms | max ${samples.at(-1).toFixed(1)} ms`,
  );
}

console.log(`fixture: ${ROWS} rows, ${LINKS} links, ${BUTTONS} buttons`);
measure('full scan', { includeConversationLinks: true });
measure('chat-list/chrome scan', { includeConversationLinks: false });

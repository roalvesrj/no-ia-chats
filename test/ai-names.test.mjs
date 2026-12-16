import test from 'node:test';
import assert from 'node:assert/strict';

import { isAiChatTitle, isAiDomain, isAiLabel, normalizeText } from '../src/content/ai-names.js';

test('normalizeText removes accents, emoji and punctuation', () => {
  assert.equal(normalizeText('  Meta AI ✨ '), 'meta ai');
  assert.equal(normalizeText('Perguntar à Meta AI'), 'perguntar a meta ai');
  assert.equal(normalizeText('MUSE!'), 'muse');
});

test('isAiChatTitle only matches the AI names exactly', () => {
  for (const title of ['Meta AI', 'meta ai', 'Muse', 'Muse AI', 'Meta IA', 'Muse ✨']) {
    assert.equal(isAiChatTitle(title), true, title);
  }

  for (const title of ['Museu', 'Metaverso', 'Meta AI News', 'Amuse', 'Vida']) {
    assert.equal(isAiChatTitle(title), false, title);
  }
});

test('isAiLabel matches labels and buttons that mention Meta AI or Muse', () => {
  for (const label of [
    'Meta AI',
    'Muse',
    'Perguntar à Meta AI',
    'Ask Meta AI',
    'Chat with Meta AI',
    'Muse AI',
    'Chats',
    'Nova ligação',
  ]) {
    const expected = !['Chats', 'Nova ligação'].includes(label);
    assert.equal(isAiLabel(label), expected, label);
  }
});

test('isAiDomain matches AI domains and their subdomains only', () => {
  for (const url of [
    'https://meta.ai',
    'https://www.meta.ai/chat',
    'https://muse.ai/signup',
    'https://ai.meta.com/tools',
    'http://metaai.com',
  ]) {
    assert.equal(isAiDomain(url), true, url);
  }

  for (const url of [
    'https://whatsapp.com',
    'https://notmeta.ai.example.com',
    'https://example.com/?next=https://meta.ai',
    'mailto:hello@meta.ai',
    'http://[',
  ]) {
    assert.equal(isAiDomain(url), false, url);
  }
});

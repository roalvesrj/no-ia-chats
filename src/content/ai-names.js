const AI_CHAT_TITLES = new Set([
  'meta ai',
  'metaai',
  'meta ai chat',
  'meta ai do whatsapp',
  'meta ia',
  'muse',
  'muse ai',
  'meta muse',
  'muse by meta',
  'ask meta ai',
]);

const AI_LABEL_PATTERNS = [
  /\bmeta\s*ai\b/,
  /\bmeta\s+ia\b/,
  /\bmuse(\s+ai)?\b/,
  /\bperguntar\s+(a|à|ao)\s+meta\b/,
];

const AI_DOMAINS = ['meta.ai', 'muse.ai', 'ai.meta.com', 'metaai.com'];

/**
 * Normalize user-facing text before comparing it with AI names.
 * Removes accents, punctuation and emoji so labels such as "Muse ✨" still match.
 */
export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function isAiChatTitle(value) {
  return AI_CHAT_TITLES.has(normalizeText(value));
}

export function isAiLabel(value) {
  const normalized = normalizeText(value);
  if (!normalized) return false;
  if (AI_CHAT_TITLES.has(normalized)) return true;
  return AI_LABEL_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isAiDomain(href) {
  try {
    const url = new URL(href, 'https://web.whatsapp.com/');
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return AI_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export { AI_CHAT_TITLES, AI_DOMAINS };

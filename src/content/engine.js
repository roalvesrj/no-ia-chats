import { isAiChatTitle, isAiDomain, isAiLabel, normalizeText } from './ai-names.js';
import {
  ALLOWED_ATTR,
  CONVERSATION_HIDDEN_ATTR,
  ENABLED_ATTR,
  HIDDEN_ATTR,
  REFLOW_ATTR,
  ROW_HEIGHT_ATTR,
  UNLINKED_ATTR,
} from './constants.js';
import { createOverlayController } from './overlay.js';

export {
  ALLOWED_ATTR,
  CONVERSATION_HIDDEN_ATTR,
  ENABLED_ATTR,
  HIDDEN_ATTR,
  OVERLAY_ID,
  REFLOW_ATTR,
  ROW_HEIGHT_ATTR,
  UNLINKED_ATTR,
} from './constants.js';

const PREV_ARIA_ATTR = 'data-niac-prev-aria-hidden';
const PREV_INERT_ATTR = 'data-niac-prev-inert';
const PREV_TABINDEX_ATTR = 'data-niac-prev-tabindex';

const DEFAULT_MESSAGES = {
  overlayTitle: 'AI conversation blocked',
  overlayBody:
    'This Meta AI / Muse conversation was hidden by No AI Chats. Pick a chat from the list to continue.',
  overlayAction: 'Go to my chats',
};

const PROTECTED_SELECTOR = '#app, #side, #pane-side, [role="grid"], [role="application"]';

/**
 * Create a blocker bound to a document and a platform adapter.
 *
 * The blocker never deletes WhatsApp nodes: it tags them with data attributes
 * and lets content.css hide them. That keeps the pause switch reversible and
 * survives the frequent re-renders of the WhatsApp React tree.
 */
export function createBlocker({
  doc = globalThis.document,
  adapter,
  isEnabled = () => true,
  blockLinks = () => true,
  hideNav = () => true,
  hideChats = () => true,
  hideDialogs = () => true,
  hideOverlay = () => true,
  allowlist = () => [],
  messages = {},
  language = '',
  onChange = () => {},
} = {}) {
  if (!adapter) throw new Error('createBlocker requires an adapter');

  const labels = { ...DEFAULT_MESSAGES, ...messages };
  const overlay = createOverlayController({ doc, adapter, labels, language });
  let lastStatsKey = '';
  let linkHrefCache = new WeakMap();

  const findMain = () => doc.querySelector(adapter.conversation);

  function isInside(element, main) {
    return Boolean(main && element && main.contains(element));
  }

  function isProtected(element, main) {
    if (!element || !element.isConnected) return true;
    if (element === doc.documentElement || element === doc.body) return true;
    if (element.matches(PROTECTED_SELECTOR)) return true;
    if (main && element !== main && element.contains(main)) return true;
    return false;
  }

  function hide(element, reason, main) {
    if (!element || isProtected(element, main)) return false;
    if (element.hasAttribute(HIDDEN_ATTR)) return false;
    element.setAttribute(HIDDEN_ATTR, reason);
    return true;
  }

  function controlName(element) {
    const name =
      element.getAttribute('aria-label') ||
      element.getAttribute('title') ||
      element.textContent ||
      '';
    return name.replace(/\s+/g, ' ').trim();
  }

  function getChromeRoots() {
    const selectors = adapter.chromeRoots || [];
    const roots = new Set();

    for (const selector of selectors) {
      for (const root of doc.querySelectorAll(selector)) roots.add(root);
    }

    if (roots.size === 0) return [doc];

    const list = [...roots];
    return list.filter((root) => !list.some((other) => other !== root && other.contains(root)));
  }

  function normalizedAllowlist() {
    const values = Array.isArray(allowlist()) ? allowlist() : [];
    return new Set(values.map((title) => normalizeText(title)).filter(Boolean));
  }

  function scanChats(main) {
    if (!hideChats()) return;

    const allowed = normalizedAllowlist();
    const scope = doc.querySelector(adapter.chatList) || doc;

    for (const candidate of scope.querySelectorAll(adapter.chatItem)) {
      if (!candidate.isConnected) continue;
      if (candidate.matches('[role="listitem"]') && candidate.querySelector('[role="row"]')) {
        continue;
      }
      if (candidate.closest(`[${HIDDEN_ATTR}]`)) continue;

      const title = adapter.getChatTitle(candidate);
      if (!title) continue;

      const target = candidate.closest(adapter.chatItem) || candidate;
      if (!isAiChatTitle(title)) {
        target.removeAttribute(ALLOWED_ATTR);
        continue;
      }

      if (allowed.has(normalizeText(title))) {
        target.setAttribute(ALLOWED_ATTR, '1');
        continue;
      }

      target.removeAttribute(ALLOWED_ATTR);
      const rect = target.getBoundingClientRect();
      const height = rect.height || parseFloat(target.style?.height || '') || 0;
      if (height > 0) {
        const rounded = String(Math.round(height));
        if (target.getAttribute(ROW_HEIGHT_ATTR) !== rounded) {
          target.setAttribute(ROW_HEIGHT_ATTR, rounded);
        }
      }
      hide(target, 'chat', main);
    }
  }

  function reflowChats() {
    const scope = doc.querySelector(adapter.chatList);
    if (!scope) return;

    if (!hideChats()) {
      for (const row of scope.querySelectorAll(`[${REFLOW_ATTR}]`)) {
        row.removeAttribute(REFLOW_ATTR);
        row.style?.removeProperty('--niac-reflow-y');
      }
      return;
    }

    const rows = [];
    const seen = new Set();

    for (const candidate of scope.querySelectorAll(adapter.chatItem)) {
      if (!candidate.isConnected) continue;
      if (candidate.matches('[role="listitem"]') && candidate.querySelector('[role="row"]')) {
        continue;
      }
      const row = candidate.closest(adapter.chatItem) || candidate;
      if (seen.has(row)) continue;
      seen.add(row);
      rows.push(row);
    }

    let offset = 0;
    for (const row of rows) {
      if (row.getAttribute(HIDDEN_ATTR) === 'chat') {
        const stored = Number(row.getAttribute(ROW_HEIGHT_ATTR)) || 0;
        const inline = parseFloat(row.style?.height || '') || 0;
        offset += stored || inline;
        if (row.hasAttribute(REFLOW_ATTR)) row.removeAttribute(REFLOW_ATTR);
        if (row.style?.getPropertyValue('--niac-reflow-y')) {
          row.style.removeProperty('--niac-reflow-y');
        }
        continue;
      }

      if (offset > 0) {
        const shift = `-${offset}px`;
        if (
          row.getAttribute(REFLOW_ATTR) !== '1' ||
          row.style?.getPropertyValue('--niac-reflow-y') !== shift
        ) {
          row.setAttribute(REFLOW_ATTR, '1');
          row.style?.setProperty('--niac-reflow-y', shift);
        }
      } else {
        if (row.hasAttribute(REFLOW_ATTR)) row.removeAttribute(REFLOW_ATTR);
        if (row.style?.getPropertyValue('--niac-reflow-y')) {
          row.style.removeProperty('--niac-reflow-y');
        }
      }
    }
  }

  function scanControls(main) {
    if (!hideNav()) return;

    const seen = new Set();

    for (const root of getChromeRoots()) {
      for (const element of root.querySelectorAll(adapter.interactive)) {
        if (seen.has(element)) continue;
        seen.add(element);
        if (!element.isConnected || isInside(element, main)) continue;
        if (overlay.contains(element)) continue;
        if (element.closest(`[${HIDDEN_ATTR}]`)) continue;

        const name = controlName(element);
        if (name && isAiLabel(name)) hide(element, 'control', main);
      }
    }
  }

  function scanDialogs(main) {
    if (!hideDialogs()) return;

    for (const popup of doc.querySelectorAll(adapter.aiDialogs.join(','))) {
      if (!popup.isConnected || popup.closest(`[${HIDDEN_ATTR}]`)) continue;
      const text = (popup.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text || !isAiLabel(text)) continue;

      const dialog = popup.closest('[role="dialog"]') || popup;
      hide(dialog, 'dialog', main);
    }
  }

  function restoreLink(link) {
    const previous = link.getAttribute(PREV_TABINDEX_ATTR);
    if (previous === null || previous === '') link.removeAttribute('tabindex');
    else link.setAttribute('tabindex', previous);
    link.removeAttribute(PREV_TABINDEX_ATTR);
    link.removeAttribute(UNLINKED_ATTR);
  }

  function restoreLinks() {
    for (const link of doc.querySelectorAll(`[${UNLINKED_ATTR}]`)) restoreLink(link);
    for (const element of doc.querySelectorAll(`[${HIDDEN_ATTR}="link"]`)) {
      element.removeAttribute(HIDDEN_ATTR);
    }
    linkHrefCache = new WeakMap();
  }

  function unlink(link) {
    if (link.hasAttribute(UNLINKED_ATTR)) return;
    link.setAttribute(PREV_TABINDEX_ATTR, link.getAttribute('tabindex') ?? '');
    link.setAttribute('tabindex', '-1');
    link.setAttribute(UNLINKED_ATTR, '1');
  }

  function scanLinks(main, includeConversationLinks) {
    if (!blockLinks()) {
      restoreLinks();
      return;
    }

    const links = [];
    for (const root of getChromeRoots()) {
      for (const link of root.querySelectorAll('a[href]')) links.push(link);
    }
    if (includeConversationLinks && main) {
      for (const link of main.querySelectorAll('a[href]')) links.push(link);
    }

    const seen = new Set();
    for (const link of links) {
      if (seen.has(link)) continue;
      seen.add(link);
      if (!link.isConnected) continue;
      if (link.closest(`[${HIDDEN_ATTR}]`)) continue;

      const inConversation = isInside(link, main);
      if (inConversation && !includeConversationLinks) continue;
      if (inConversation && adapter.composer && link.closest(adapter.composer)) continue;
      if (main?.hasAttribute(CONVERSATION_HIDDEN_ATTR) && inConversation) continue;

      const href = link.getAttribute('href');
      if (linkHrefCache.get(link) === href) continue;

      if (link.hasAttribute(UNLINKED_ATTR)) restoreLink(link);
      linkHrefCache.set(link, href);

      if (!isAiDomain(href || link.href)) continue;

      if (inConversation) {
        // Do not destroy received messages: keep the text, make the link inert.
        unlink(link);
      } else {
        hide(link.closest('button, [role="button"], [role="menuitem"]') || link, 'link', main);
      }
    }
  }

  function isAiConversationOpen(main = findMain()) {
    if (!main) return false;
    const title = adapter.getConversationTitle(main);
    return Boolean(title && isAiChatTitle(title));
  }

  function restoreAttribute(element, attribute, storeAttribute) {
    const previous = element.getAttribute(storeAttribute);
    if (previous === null || previous === '') element.removeAttribute(attribute);
    else element.setAttribute(attribute, previous);
    element.removeAttribute(storeAttribute);
  }

  function openConversation(main) {
    if (!main.hasAttribute(CONVERSATION_HIDDEN_ATTR)) {
      main.setAttribute(PREV_ARIA_ATTR, main.getAttribute('aria-hidden') ?? '');
      main.setAttribute(PREV_INERT_ATTR, main.inert ? 'true' : '');
      main.setAttribute(CONVERSATION_HIDDEN_ATTR, '1');
      main.setAttribute('aria-hidden', 'true');
      main.inert = true;
    }
    overlay.ensure(main);
  }

  function closeConversation(main) {
    if (main.hasAttribute(CONVERSATION_HIDDEN_ATTR)) {
      main.removeAttribute(CONVERSATION_HIDDEN_ATTR);
      restoreAttribute(main, 'aria-hidden', PREV_ARIA_ATTR);
      main.inert = main.getAttribute(PREV_INERT_ATTR) === 'true';
      main.removeAttribute(PREV_INERT_ATTR);
    }
    overlay.remove();
  }

  function syncConversation(main) {
    if (!hideOverlay()) {
      if (main) closeConversation(main);
      else overlay.remove();
      return false;
    }

    if (!main) {
      overlay.remove();
      return false;
    }

    if (isAiConversationOpen(main)) {
      openConversation(main);
      return true;
    }

    closeConversation(main);
    return false;
  }

  function stats(main = findMain()) {
    const hidden = doc.querySelectorAll(`[${HIDDEN_ATTR}]`).length;
    const links = doc.querySelectorAll(`[${UNLINKED_ATTR}]`).length;
    return {
      hidden,
      links,
      total: hidden + links,
      aiChatOpen: Boolean(main?.hasAttribute(CONVERSATION_HIDDEN_ATTR)),
    };
  }

  function emit(current) {
    const key = `${current.hidden}|${current.links}|${current.aiChatOpen}`;
    if (key === lastStatsKey) return;
    lastStatsKey = key;
    onChange(current);
  }

  function restore() {
    doc.documentElement?.removeAttribute(ENABLED_ATTR);

    for (const element of doc.querySelectorAll(`[${HIDDEN_ATTR}]`)) {
      element.removeAttribute(HIDDEN_ATTR);
    }

    for (const element of doc.querySelectorAll(`[${CONVERSATION_HIDDEN_ATTR}]`)) {
      element.removeAttribute(CONVERSATION_HIDDEN_ATTR);
      restoreAttribute(element, 'aria-hidden', PREV_ARIA_ATTR);
      element.inert = element.getAttribute(PREV_INERT_ATTR) === 'true';
      element.removeAttribute(PREV_INERT_ATTR);
    }

    for (const row of doc.querySelectorAll(`[${REFLOW_ATTR}]`)) {
      row.removeAttribute(REFLOW_ATTR);
      row.style?.removeProperty('--niac-reflow-y');
    }
    for (const element of doc.querySelectorAll(`[${ROW_HEIGHT_ATTR}]`)) {
      element.removeAttribute(ROW_HEIGHT_ATTR);
    }
    for (const element of doc.querySelectorAll(`[${ALLOWED_ATTR}]`)) {
      element.removeAttribute(ALLOWED_ATTR);
    }

    restoreLinks();
    overlay.remove();

    const current = stats();
    emit(current);
    return current;
  }

  function scan({ includeConversationLinks = true } = {}) {
    if (!isEnabled()) return restore();

    doc.documentElement?.setAttribute(ENABLED_ATTR, '');
    const main = findMain();

    scanChats(main);
    reflowChats();
    scanControls(main);
    scanDialogs(main);
    scanLinks(main, includeConversationLinks);
    syncConversation(main);

    const current = stats(main);
    emit(current);
    return current;
  }

  function reposition() {
    overlay.position(findMain());
  }

  return { scan, restore, stats, reposition, isAiConversationOpen };
}

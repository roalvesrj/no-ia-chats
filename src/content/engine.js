import { isAiChatTitle, isAiDomain, isAiLabel } from './ai-names.js';

export const HIDDEN_ATTR = 'data-niac-hidden';
export const UNLINKED_ATTR = 'data-niac-unlinked';
export const ENABLED_ATTR = 'data-niac-enabled';
export const CONVERSATION_HIDDEN_ATTR = 'data-niac-conversation-hidden';
export const OVERLAY_ID = 'niac-blocked-overlay';

const PREV_ARIA_ATTR = 'data-niac-prev-aria-hidden';
const PREV_INERT_ATTR = 'data-niac-prev-inert';
const PREV_TABINDEX_ATTR = 'data-niac-prev-tabindex';
const OVERLAY_TITLE_ID = 'niac-overlay-title';
const OVERLAY_BODY_ID = 'niac-overlay-body';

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
  messages = {},
  language = '',
  onChange = () => {},
} = {}) {
  if (!adapter) throw new Error('createBlocker requires an adapter');

  const labels = { ...DEFAULT_MESSAGES, ...messages };
  let overlay = null;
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

  function scanChats(main) {
    const scope = doc.querySelector(adapter.chatList) || doc;
    for (const candidate of scope.querySelectorAll(adapter.chatItem)) {
      if (!candidate.isConnected) continue;
      if (candidate.matches('[role="listitem"]') && candidate.querySelector('[role="row"]')) {
        continue;
      }
      if (candidate.closest(`[${HIDDEN_ATTR}]`)) continue;

      const title = adapter.getChatTitle(candidate);
      if (!title || !isAiChatTitle(title)) continue;

      hide(candidate.closest(adapter.chatItem) || candidate, 'chat', main);
    }
  }

  function scanControls(main) {
    const seen = new Set();

    for (const root of getChromeRoots()) {
      for (const element of root.querySelectorAll(adapter.interactive)) {
        if (seen.has(element)) continue;
        seen.add(element);
        if (!element.isConnected || isInside(element, main)) continue;
        if (overlay && overlay.contains(element)) continue;
        if (element.closest(`[${HIDDEN_ATTR}]`)) continue;

        const name = controlName(element);
        if (name && isAiLabel(name)) hide(element, 'control', main);
      }
    }
  }

  function scanDialogs(main) {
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

  function positionOverlay(main) {
    if (!overlay) return;

    if (!main) {
      overlay.style.display = 'none';
      return;
    }

    const rect = main.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) {
      overlay.style.display = 'none';
      return;
    }

    overlay.style.display = 'flex';
    overlay.style.left = `${Math.round(rect.left)}px`;
    overlay.style.top = `${Math.round(rect.top)}px`;
    overlay.style.width = `${Math.round(rect.width)}px`;
    overlay.style.height = `${Math.round(rect.height)}px`;
  }

  function focusFirstChat() {
    const rows = doc.querySelectorAll(`${adapter.chatList} [role="row"]:not([${HIDDEN_ATTR}])`);

    for (const row of rows) {
      if (!row.isConnected) continue;
      const target =
        row.querySelector('[tabindex="0"]') ||
        row.querySelector('[role="gridcell"][tabindex]') ||
        row.querySelector('[tabindex]') ||
        row;

      if (typeof target.focus === 'function') {
        target.focus();
        return;
      }
    }
  }

  function createOverlay() {
    const wrapper = doc.createElement('div');
    wrapper.id = OVERLAY_ID;
    wrapper.setAttribute('role', 'alert');
    wrapper.setAttribute('aria-labelledby', OVERLAY_TITLE_ID);
    wrapper.setAttribute('aria-describedby', OVERLAY_BODY_ID);
    wrapper.tabIndex = -1;
    if (language) wrapper.lang = language;
    wrapper.style.cssText = [
      'position:fixed',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'z-index:2147483646',
      'background:#0b141a',
      'color:#e9edef',
      'font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif',
      'padding:24px',
      'box-sizing:border-box',
    ].join(';');

    const card = doc.createElement('div');
    card.style.cssText = 'max-width:430px;width:100%;text-align:center;background:#0b141a;';

    const mark = doc.createElement('div');
    mark.setAttribute('aria-hidden', 'true');
    mark.style.cssText =
      'width:58px;height:58px;border-radius:50%;border:3px solid #f43f5e;position:relative;margin:0 auto 20px;box-sizing:border-box;';
    const bar = doc.createElement('span');
    bar.style.cssText =
      'position:absolute;left:6px;top:24px;width:40px;height:4px;border-radius:2px;background:#f43f5e;transform:rotate(-45deg);';
    mark.append(bar);

    const badge = doc.createElement('p');
    badge.textContent = 'No AI Chats';
    badge.style.cssText =
      'margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#25d366;';

    const title = doc.createElement('h2');
    title.id = OVERLAY_TITLE_ID;
    title.textContent = labels.overlayTitle;
    title.style.cssText = 'margin:0 0 10px;font-size:22px;line-height:1.25;font-weight:700;';

    const body = doc.createElement('p');
    body.id = OVERLAY_BODY_ID;
    body.textContent = labels.overlayBody;
    body.style.cssText = 'margin:0;color:#8696a0;font-size:14px;line-height:1.55;';

    const action = doc.createElement('button');
    action.type = 'button';
    action.setAttribute('data-niac-action', 'chats');
    action.textContent = labels.overlayAction;
    action.style.cssText = [
      'margin-top:20px',
      'border:0',
      'border-radius:10px',
      'padding:10px 16px',
      'background:#25d366',
      'color:#0b141a',
      'font-size:14px',
      'font-weight:700',
      'font-family:inherit',
      'cursor:pointer',
    ].join(';');
    action.addEventListener('click', focusFirstChat);

    card.append(mark, badge, title, body, action);
    wrapper.append(card);
    return wrapper;
  }

  function focusOverlay(main) {
    if (!overlay || overlay.style.display === 'none') return;
    if (doc.activeElement === overlay) return;

    const active = doc.activeElement;
    const shouldFocus =
      !active ||
      active === doc.body ||
      active === doc.documentElement ||
      isInside(active, main) ||
      Boolean(active.closest?.(`[${HIDDEN_ATTR}]`));

    if (shouldFocus) overlay.focus({ preventScroll: true });
  }

  function ensureOverlay(main) {
    if (!doc.body) return;
    if (!overlay) {
      overlay = createOverlay();
      doc.body.append(overlay);
    }
    positionOverlay(main);
    focusOverlay(main);
  }

  function removeOverlay({ restoreFocus = true } = {}) {
    const hadFocus = Boolean(overlay && overlay.contains(doc.activeElement));
    overlay?.remove();
    overlay = null;
    if (hadFocus && restoreFocus) focusFirstChat();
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
    ensureOverlay(main);
  }

  function closeConversation(main) {
    if (main.hasAttribute(CONVERSATION_HIDDEN_ATTR)) {
      main.removeAttribute(CONVERSATION_HIDDEN_ATTR);
      restoreAttribute(main, 'aria-hidden', PREV_ARIA_ATTR);
      main.inert = main.getAttribute(PREV_INERT_ATTR) === 'true';
      main.removeAttribute(PREV_INERT_ATTR);
    }
    removeOverlay();
  }

  function syncConversation(main) {
    if (!main) {
      removeOverlay();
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

    restoreLinks();
    removeOverlay();

    const current = stats();
    emit(current);
    return current;
  }

  function scan({ includeConversationLinks = true } = {}) {
    if (!isEnabled()) return restore();

    doc.documentElement?.setAttribute(ENABLED_ATTR, '');
    const main = findMain();

    scanChats(main);
    scanControls(main);
    scanDialogs(main);
    scanLinks(main, includeConversationLinks);
    syncConversation(main);

    const current = stats(main);
    emit(current);
    return current;
  }

  function reposition() {
    positionOverlay(findMain());
  }

  return { scan, restore, stats, reposition, isAiConversationOpen };
}

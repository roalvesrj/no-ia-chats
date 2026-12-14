import { isAiChatTitle, isAiDomain, isAiLabel } from './ai-names.js';

export const HIDDEN_ATTR = 'data-niac-hidden';
export const UNLINKED_ATTR = 'data-niac-unlinked';
export const ENABLED_ATTR = 'data-niac-enabled';
export const CONVERSATION_HIDDEN_ATTR = 'data-niac-conversation-hidden';
export const OVERLAY_ID = 'niac-blocked-overlay';

const DEFAULT_MESSAGES = {
  overlayTitle: 'AI conversation blocked',
  overlayBody:
    'This Meta AI / Muse conversation was hidden by No AI Chats. Pick a chat from the list to continue.',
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
  onChange = () => {},
} = {}) {
  if (!adapter) throw new Error('createBlocker requires an adapter');

  const labels = { ...DEFAULT_MESSAGES, ...messages };
  let overlay = null;
  let lastStatsKey = '';

  const mainElement = () => doc.querySelector(adapter.conversation);

  function isInsideConversation(element) {
    const main = mainElement();
    return Boolean(main && element && main.contains(element));
  }

  function isProtected(element) {
    if (!element || !element.isConnected) return true;
    if (element === doc.documentElement || element === doc.body) return true;
    if (element.matches(PROTECTED_SELECTOR)) return true;
    const main = mainElement();
    if (main && element !== main && element.contains(main)) return true;
    return false;
  }

  function hide(element, reason) {
    if (!element || isProtected(element)) return false;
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

  function scanChats() {
    const scope = doc.querySelector(adapter.chatList) || doc;
    for (const candidate of scope.querySelectorAll(adapter.chatItem)) {
      if (!candidate.isConnected) continue;
      if (candidate.matches('[role="listitem"]') && candidate.querySelector('[role="row"]')) {
        continue;
      }
      if (candidate.closest(`[${HIDDEN_ATTR}]`)) continue;

      const title = adapter.getChatTitle(candidate);
      if (!title || !isAiChatTitle(title)) continue;

      hide(candidate.closest(adapter.chatItem) || candidate, 'chat');
    }
  }

  function scanControls() {
    for (const element of doc.querySelectorAll(adapter.interactive)) {
      if (!element.isConnected || isInsideConversation(element)) continue;
      if (overlay && overlay.contains(element)) continue;
      if (element.closest(`[${HIDDEN_ATTR}]`)) continue;

      const name = controlName(element);
      if (name && isAiLabel(name)) hide(element, 'control');
    }
  }

  function scanDialogs() {
    for (const popup of doc.querySelectorAll(adapter.aiDialogs.join(','))) {
      if (!popup.isConnected || popup.closest(`[${HIDDEN_ATTR}]`)) continue;
      const text = (popup.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text || !isAiLabel(text)) continue;

      const dialog = popup.closest('[role="dialog"]') || popup;
      hide(dialog, 'dialog');
    }
  }

  function unlink(link) {
    if (link.hasAttribute(UNLINKED_ATTR)) return;
    link.setAttribute('data-niac-prev-tabindex', link.getAttribute('tabindex') ?? '');
    link.setAttribute('tabindex', '-1');
    link.setAttribute(UNLINKED_ATTR, '1');
  }

  function scanLinks() {
    if (!blockLinks()) return;

    for (const link of doc.querySelectorAll('a[href]')) {
      if (!link.isConnected) continue;
      if (link.closest(`[${HIDDEN_ATTR}]`)) continue;
      if (mainElement()?.hasAttribute(CONVERSATION_HIDDEN_ATTR) && isInsideConversation(link)) {
        continue;
      }
      if (!isAiDomain(link.getAttribute('href') || link.href)) continue;

      if (isInsideConversation(link)) {
        // Do not destroy received messages: keep the text, make the link inert.
        unlink(link);
      } else {
        hide(link.closest('button, [role="button"], [role="menuitem"]') || link, 'link');
      }
    }
  }

  function isAiConversationOpen() {
    const main = mainElement();
    if (!main) return false;
    const title = adapter.getConversationTitle(main);
    return Boolean(title && isAiChatTitle(title));
  }

  function positionOverlay() {
    if (!overlay) return;
    const main = mainElement();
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

  function createOverlay() {
    const wrapper = doc.createElement('div');
    wrapper.id = OVERLAY_ID;
    wrapper.setAttribute('role', 'alert');
    wrapper.setAttribute('aria-live', 'polite');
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
    card.style.cssText = 'max-width:430px;width:100%;text-align:center;';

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
    title.textContent = labels.overlayTitle;
    title.style.cssText = 'margin:0 0 10px;font-size:22px;line-height:1.25;font-weight:700;';

    const body = doc.createElement('p');
    body.textContent = labels.overlayBody;
    body.style.cssText = 'margin:0;color:#8696a0;font-size:14px;line-height:1.55;';

    card.append(mark, badge, title, body);
    wrapper.append(card);
    return wrapper;
  }

  function ensureOverlay() {
    if (!doc.body) return;
    if (!overlay) {
      overlay = createOverlay();
      doc.body.append(overlay);
    }
    positionOverlay();
  }

  function removeOverlay() {
    overlay?.remove();
    overlay = null;
  }

  function syncConversation() {
    const main = mainElement();
    if (!main) {
      removeOverlay();
      return false;
    }

    if (isAiConversationOpen()) {
      if (!main.hasAttribute(CONVERSATION_HIDDEN_ATTR)) {
        main.setAttribute(CONVERSATION_HIDDEN_ATTR, '1');
        main.setAttribute('aria-hidden', 'true');
        main.inert = true;
      }
      ensureOverlay();
      return true;
    }

    if (main.hasAttribute(CONVERSATION_HIDDEN_ATTR)) {
      main.removeAttribute(CONVERSATION_HIDDEN_ATTR);
      main.removeAttribute('aria-hidden');
      main.inert = false;
    }
    removeOverlay();
    return false;
  }

  function stats() {
    const hidden = doc.querySelectorAll(`[${HIDDEN_ATTR}]`).length;
    const links = doc.querySelectorAll(`[${UNLINKED_ATTR}]`).length;
    return {
      hidden,
      links,
      total: hidden + links,
      aiChatOpen: Boolean(mainElement()?.hasAttribute(CONVERSATION_HIDDEN_ATTR)),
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
      element.removeAttribute('aria-hidden');
      element.inert = false;
    }

    for (const link of doc.querySelectorAll(`[${UNLINKED_ATTR}]`)) {
      const previous = link.getAttribute('data-niac-prev-tabindex');
      if (previous === null || previous === '') link.removeAttribute('tabindex');
      else link.setAttribute('tabindex', previous);
      link.removeAttribute('data-niac-prev-tabindex');
      link.removeAttribute(UNLINKED_ATTR);
    }

    removeOverlay();
    const current = stats();
    emit(current);
    return current;
  }

  function scan() {
    if (!isEnabled()) return restore();

    doc.documentElement?.setAttribute(ENABLED_ATTR, '');
    scanChats();
    scanControls();
    scanDialogs();
    scanLinks();
    syncConversation();

    const current = stats();
    emit(current);
    return current;
  }

  function reposition() {
    positionOverlay();
  }

  return { scan, restore, stats, reposition, isAiConversationOpen };
}

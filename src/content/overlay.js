import { HIDDEN_ATTR, OVERLAY_ID } from './constants.js';

const OVERLAY_TITLE_ID = 'niac-overlay-title';
const OVERLAY_BODY_ID = 'niac-overlay-body';

export function createOverlayController({ doc, adapter, labels, language = '' }) {
  let overlay = null;

  function position(main) {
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

  function create() {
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

  function focus(main) {
    if (!overlay || overlay.style.display === 'none') return;
    if (doc.activeElement === overlay) return;

    const active = doc.activeElement;
    const shouldFocus =
      !active ||
      active === doc.body ||
      active === doc.documentElement ||
      Boolean(main && main.contains(active)) ||
      Boolean(active.closest?.(`[${HIDDEN_ATTR}]`));

    if (shouldFocus) overlay.focus({ preventScroll: true });
  }

  function ensure(main) {
    if (!doc.body) return;
    if (!overlay) {
      overlay = create();
      doc.body.append(overlay);
    }
    position(main);
    focus(main);
  }

  function remove({ restoreFocus = true } = {}) {
    const hadFocus = Boolean(overlay && overlay.contains(doc.activeElement));
    overlay?.remove();
    overlay = null;
    if (hadFocus && restoreFocus) focusFirstChat();
  }

  function contains(element) {
    return Boolean(overlay && overlay.contains(element));
  }

  return { ensure, position, remove, contains };
}

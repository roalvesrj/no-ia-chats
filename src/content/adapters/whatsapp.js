/**
 * WhatsApp Web adapter.
 *
 * The selectors below were verified against a live WhatsApp Web session
 * (Firefox 162, December 2026). WhatsApp ships obfuscated class names, so the
 * adapter relies on stable hooks: ids, roles, aria labels and data-testid
 * attributes. See docs/selectors.md before changing anything here.
 */
export const whatsapp = {
  chatList: '#pane-side',

  // Rendered chat rows. `role="row"` is what current WhatsApp uses; the
  // listitem fallback keeps older/rolled-back builds working.
  chatItem: '[role="row"], [role="listitem"]',

  // Title of a rendered chat row. WhatsApp virtualizes the list, so only rows
  // around the viewport exist in the DOM at any given time.
  titleSelectors: [
    '[data-testid="cell-frame-title"] span[title]',
    '[data-testid="cell-frame-title"]',
    'span[title]',
  ],

  // Controls that can hold an AI label (nav rail, composer buttons, menus...).
  interactive:
    'button, a[href], [role="button"], [role="menuitem"], [role="menuitemradio"], [role="option"], [role="tab"], [role="link"], [role="switch"]',

  // Only these roots are scanned for controls and app-chrome links. Scanning
  // the whole document (including every link in a long conversation) was the
  // main source of jank in the first review.
  chromeRoots: [
    '#side',
    'header',
    '[data-testid="intro-panel"]',
    '[role="dialog"]',
    '[role="menu"]',
    '[role="listbox"]',
  ],

  // The conversation pane, present only while a chat is open.
  conversation: '#main',
  // Links inside the composer are not received messages; leave them alone.
  composer: '[contenteditable="true"], [data-testid="conversation-compose-box-input"]',
  conversationTitleSelectors: [
    '[data-testid="conversation-info-header-chat-title"]',
    '[data-testid="conversation-info-header-chat-title-name"]',
    'header span[title]',
  ],

  // Meta AI / Muse consent and promo dialogs. Matching is done against the
  // dialog text, not just the test id, to avoid hiding unrelated dialogs.
  aiDialogs: ['[data-testid="confirm-popup"]'],

  getChatTitle(row) {
    for (const selector of this.titleSelectors) {
      const element = row.querySelector(selector);
      if (!element) continue;
      const title = element.getAttribute('title') || element.textContent;
      const normalized = title?.replace(/\s+/g, ' ').trim();
      if (normalized) return normalized;
    }
    return '';
  },

  getConversationTitle(main) {
    if (!main) return '';
    for (const selector of this.conversationTitleSelectors) {
      const element = main.querySelector(selector);
      if (!element) continue;
      const title = element.getAttribute('title') || element.textContent;
      const normalized = title?.replace(/\s+/g, ' ').trim();
      if (normalized) return normalized;
    }
    return '';
  },
};

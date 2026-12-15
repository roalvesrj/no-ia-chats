# WhatsApp Web selectors

This page documents the DOM hooks used by `src/content/adapters/whatsapp.js` and the
`src/content/content.css` anti-flash layer.

They were verified in **December 2026** against a live WhatsApp Web session in **Firefox 162**, with
the interface in **Brazilian Portuguese**. WhatsApp ships obfuscated class names (`x1n2onr6`, …), so
the extension never uses them. The hooks below are stable across languages and builds.

## Navigation rail

Two AI buttons live in the left rail, inside
`header[data-testid="chatlist-header"] [data-testid="navbar-primary-section"]`:

```html
<button data-navbar-item aria-label="Meta AI" data-navbar-item-index="4">
  <img src="…/T_xj3a3ApC9.webp" />
</button>

<button data-navbar-item aria-label="Muse">
  <div data-testid="hatch-navbar-icon">
    <img data-testid="hatch-navbar-icon-image" src="…/hatch_3x…" />
  </div>
</button>
```

- `aria-label` is the reliable hook.
- The Muse icon is an experimental "hatch" asset and may be visually transparent or replaced.
- In the test session, **clicking Muse opened the Meta AI conversation**. Both entries are treated as
  AI entry points.

Selector used: `button[data-navbar-item][aria-label="Meta AI" i]` and `[aria-label="Muse" i]` inside
the engine, plus a scoped CSS rule for anti-flash.

## Chat list

Rows are rendered inside `#pane-side` → `div[role="grid"]`:

```html
<div role="row" data-testid="list-item-16">
  <div role="gridcell">
    <div data-chatlist-index="117">
      <div data-testid="cell-frame-container">
        …
        <div data-testid="cell-frame-title">
          <span title="Meta AI">Meta AI</span>
        </div>
        …
      </div>
    </div>
  </div>
</div>
```

Important details:

- The list is **virtualized**: only rows near the viewport exist in the DOM.
- The title is extracted from `[data-testid="cell-frame-title"] span[title]`. The `title` attribute
  is cleaner than `textContent`, which can include screen-reader prefixes such as
  `"1 mensagem não lida"`.
- `data-chatlist-index` is the absolute index; `data-testid="list-item-N"` is the rendered index.
- Rows are absolutely positioned with `transform: translateY(…)`. Hiding one can leave a small blank
  gap until WhatsApp re-renders.

Selector used: `#pane-side [role="row"]`, title via `[data-testid="cell-frame-title"] span[title]`.

After hiding a row, the engine stores its height in `data-niac-row-height` and shifts rows below it
with `data-niac-reflowed` + `--niac-reflow-y` (CSS `translate` property). Allowlisted rows get
`data-niac-allowed` and are excluded from the anti-flash `:has()` hide rule. The engine never relies
on obfuscated classes for any of this.

## Empty state / intro panel

When no chat is open, WhatsApp renders `section[data-testid="intro-panel"]`. Its action tiles include
an "Ask Meta AI" button:

```html
<div data-testid="intro-panel-empty-state-action-tile-group">
  …
  <button type="button">
    <svg>
      <title>wds-ic-logo-meta-ai-color</title>
      …
    </svg>
    …
    <span>Perguntar à Meta AI</span>
  </button>
</div>
```

This button has no `aria-label`, so the engine matches its visible text (`Perguntar à Meta AI`,
`Ask Meta AI`, …). Hiding the button lets the remaining tiles reflow naturally.

## Consent / promo dialog

Clicking Meta AI in the rail opens a full-screen modal:

```html
<div role="dialog" aria-modal="true">
  <div data-testid="confirm-popup" data-animate-modal-popup="true">
    <div data-testid="popup-contents">
      … <span>Faça perguntas à Meta AI</span> …
      <div role="button" aria-label="Fechar">…</div>
      <div role="button">OK</div>
    </div>
  </div>
</div>
```

The engine matches the popup text and hides the enclosing `[role="dialog"]`, so the backdrop cannot
trap clicks.

## Conversation pane

When a chat is open, `#main` contains:

```html
<div id="main">
  <header data-testid="conversation-header">
    <div data-testid="conversation-info-header">
      <div data-testid="conversation-info-header-content">
        <span data-testid="conversation-info-header-chat-title">Meta AI</span>
      </div>
    </div>
  </header>
  …
  <button data-testid="conversation-subheader">
    No site da Meta AI você pode organizar suas conversas…
  </button>
  …
  <div
    contenteditable="true"
    aria-label="Digite uma mensagem para Meta AI"
    data-testid="conversation-compose-box-input"
  ></div>
</div>
```

The open conversation is detected by the exact title in
`[data-testid="conversation-info-header-chat-title"]`. When it matches Meta AI or Muse, the engine
marks `#main` and positions the local overlay over its bounding box.

## Selector summary

| Surface            | Hook                                                  | Used for            |
| ------------------ | ----------------------------------------------------- | ------------------- |
| Nav rail           | `[data-navbar-item][aria-label="Meta AI" i]`          | Hide button         |
| Nav rail           | `[data-navbar-item][aria-label="Muse" i]`             | Hide button         |
| Chat list          | `#pane-side [role="row"]`                             | Row scan            |
| Chat title         | `[data-testid="cell-frame-title"] span[title]`        | Exact title match   |
| Empty state        | `[data-testid="intro-panel"]` + button text           | Hide "Ask Meta AI"  |
| Dialog             | `[data-testid="confirm-popup"]`                       | Detect AI modal     |
| Dialog root        | `[role="dialog"]`                                     | Hide backdrop       |
| Conversation       | `#main`                                               | Overlay target      |
| Conversation title | `[data-testid="conversation-info-header-chat-title"]` | Detect open AI chat |
| Composer           | `[data-testid="conversation-compose-box-input"]`      | Skip link scans     |
| Composer           | `[contenteditable="true"]`                            | Skip typing scans   |

## Debugging a missed element

Paste this in the WhatsApp Web console to list controls whose accessible name mentions AI:

```js
[...document.querySelectorAll('button, [role="button"], [role="menuitem"], a[href]')]
  .map((el) => ({
    tag: el.tagName,
    aria: el.getAttribute('aria-label'),
    title: el.getAttribute('title'),
    testid: el.getAttribute('data-testid'),
    text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80),
    hidden: el.hasAttribute('data-niac-hidden'),
  }))
  .filter((x) => /meta\s*ai|muse|meta\s+ia/i.test([x.aria, x.title, x.testid, x.text].join(' ')));
```

And this to inspect a chat row:

```js
[...document.querySelectorAll('#pane-side [role="row"]')].map((row) => ({
  testid: row.getAttribute('data-testid'),
  index: row.querySelector('[data-chatlist-index]')?.getAttribute('data-chatlist-index'),
  title: row.querySelector('[data-testid="cell-frame-title"] span[title]')?.getAttribute('title'),
  hidden: row.hasAttribute('data-niac-hidden'),
}));
```

When reporting, redact phone numbers and message text. The `aria-label`, `role`, `data-testid` and
the element's tag/ancestry are usually enough.

## Updating the adapter

1. Confirm the new hook is stable (role/aria/testid/id), not an obfuscated class.
2. Add or adjust the selector in `src/content/adapters/whatsapp.js`.
3. If the new surface is a **control** (button/link/menu item), add its container to
   `chromeRoots`; otherwise the scoped control scan will not see it. Prefer stable containers over
   scanning the whole `#app` (which re-scans every message link).
4. Add a fixture case in `test/engine.test.mjs` covering a false positive (e.g. "Museu").
5. If the new surface should be hidden before the first scan, add a scoped rule to
   `src/content/content.css` under `html[data-niac-enabled]`.
6. Test against a live session **without accepting any AI consent prompt**.
7. Update this document.

## What not to do

- Do not match on obfuscated classes (`x1n2onr6`).
- Do not delete WhatsApp nodes; tag them with `data-niac-*` so pause works.
- Do not read message contents to decide what to hide.
- Do not hide a control just because its ancestor contains "Meta AI" in a message preview — use the
  control's own accessible name.

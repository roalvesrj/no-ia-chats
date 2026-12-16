# Architecture

This document explains how No AI Chats is structured, why it hides instead of deletes, and how to
add another chat platform.

## Goals

1. Remove Meta AI and Muse surfaces from WhatsApp Web without touching real conversations.
2. Keep the change reversible at runtime (the pause switch must restore the UI instantly).
3. Survive WhatsApp re-renders and DOM churn.
4. Request the minimum permissions and make zero network requests.
5. Reuse the same engine for other chat platforms.

Non-goals for `0.1.0`: blocking every AI feature in every Meta product, modifying messages, or
interacting with WhatsApp's internal APIs.

## High-level flow

```mermaid
flowchart LR
  A[WhatsApp renders DOM] --> B[MutationObserver]
  B --> C[Debounced scan]
  C --> D[Chat rows]
  C --> E[Controls and dialogs]
  C --> F[Links]
  C --> G[Conversation header]
  D --> H[data-niac-hidden]
  E --> H
  F --> I[data-niac-unlinked]
  G --> J[Conversation overlay]
  H --> K[content.css display:none]
  I --> L[content.css pointer-events:none]
```

## Components

| Path                               | Responsibility                                                                                                                |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `src/content/content.js`           | Content-script bootstrap. Starts `initContent()` when a document exists.                                                      |
| `src/content/controller.js`        | Entry controller. Loads settings, creates the blocker, owns the `MutationObserver`, responds to the popup and forwards stats. |
| `src/content/engine.js`            | Platform-agnostic scanning, tagging, chat reflow, allowlist, link neutralization and stats.                                   |
| `src/content/overlay.js`           | Blocked-conversation panel: creation, positioning, focus and chat-list action.                                                |
| `src/content/constants.js`         | Shared `data-niac-*` attribute names.                                                                                         |
| `src/content/ai-names.js`          | Normalization and matching of AI names, labels and domains.                                                                   |
| `src/content/adapters/whatsapp.js` | Selectors and platform-specific title extraction.                                                                             |
| `src/content/content.css`          | Reversible hiding/reflow rules, scoped to `html[data-niac-enabled]`.                                                          |
| `src/background/badge.js`          | Testable per-tab badge controller.                                                                                            |
| `src/popup/*`                      | Toolbar UI: pause, link toggle, badge toggle, live count, Settings link.                                                      |
| `src/options/*`                    | Options page: per-surface toggles, allowlist, status/error feedback.                                                          |
| `src/shared/browser.js`            | `browser.*` / `chrome.*` compatibility and settings helpers.                                                                  |

## Why attributes instead of removal

Deleting a node from a React tree is destructive and often fights the framework: WhatsApp can
re-render the node at any time, and the user cannot get it back after pausing the extension.

Instead, the engine tags the smallest stable target:

```html
<button data-navbar-item aria-label="Meta AI" data-niac-hidden="control">…</button>
```

and `content.css` applies:

```css
html[data-niac-enabled] [data-niac-hidden] {
  display: none !important;
}
```

When the user pauses protection, the engine removes every `data-niac-hidden` attribute and the
`data-niac-enabled` root attribute. The UI returns immediately, with no reload.

The same pattern is used for links inside messages:

```css
html[data-niac-enabled] [data-niac-unlinked] {
  pointer-events: none !important;
  cursor: text !important;
}
```

The link text stays visible, but the link cannot be clicked or focused.

### Anti-flash layer

The content script runs at `document_start`, but WhatsApp renders asynchronously. A small CSS layer
hides the known navigation buttons and chat rows before the first scan:

```css
html[data-niac-enabled] [data-navbar-item][aria-label='Meta AI' i],
html[data-niac-enabled] #pane-side [role='row']:has(span[title='Meta AI' i]) {
  display: none !important;
}
```

`data-niac-enabled` is added by the content script and removed on pause, so the static layer is also
reversible. Browsers without `:has()` ignore only those rules.

## Scan pipeline

`createBlocker({ doc, adapter, isEnabled, blockLinks, hideNav, hideChats, hideDialogs, hideOverlay,
allowlist, messages, language, onChange })` returns a small API: `scan({ includeConversationLinks })`,
`restore()`, `stats()`, `reposition()` and `isAiConversationOpen()`.

A scan runs these passes in order:

1. **Chats** — only when `hideChats` is enabled, query rendered rows inside the adapter's chat list,
   extract the row title from `[data-testid="cell-frame-title"] span[title]`, and hide the row when
   the title is exactly an AI name. Titles in the normalized allowlist are marked
   `data-niac-allowed` instead of hidden. Exact matching avoids deleting a real chat called "Museu"
   or "Meta AI News".
2. **Reflow** — walk rendered rows in order; each hidden chat row contributes its stored height
   (`data-niac-row-height`, measured before hiding or read from the inline height). Rows below get
   `data-niac-reflowed` and `--niac-reflow-y: -Npx`. CSS applies the individual `translate` property
   (which composes with WhatsApp's inline `transform`) so no blank gap remains. `restore()` clears
   the reflow attributes and custom property.
3. **Controls** — only when `hideNav` is enabled, query buttons, links, menu items, options and tabs
   **only inside the adapter's `chromeRoots`** (`#side`, `header`, intro panel, dialogs, menus,
   listboxes). A control is hidden when its accessible name (`aria-label`, then `title`, then text)
   matches an AI label. Controls inside the conversation pane are skipped so message content is
   never used as a label. Scoping this pass removed the full-document `a[href]` scan that caused jank
   in long chats.
4. **Dialogs** — only when `hideDialogs` is enabled, hide the enclosing `[role="dialog"]` when the
   adapter's AI dialog selector text mentions Meta AI or Muse. This removes both the card and the
   full-screen backdrop.
5. **Links** — when `blockLinks` is enabled, resolve cached `a[href]` values against the AI domain
   list. App-chrome links are hidden with `data-niac-hidden="link"`; message links are made inert so
   received text is preserved. Hrefs are cached in a `WeakMap`, composer links are skipped, and the
   conversation-link pass is optional (`scan({ includeConversationLinks })`). Toggling the setting
   off restores both unlinked message links and hidden chrome links.
6. **Conversation** — when `hideOverlay` is enabled, read the open conversation title. If it is an AI
   name, mark `#main` with `data-niac-conversation-hidden`, set `inert`, store previous
   `aria-hidden`/`inert`, and show the overlay. If the option is off, any previous overlay is removed.
7. **Stats** — count `[data-niac-hidden]` + `[data-niac-unlinked]`, then emit only when the values
   change.

### MutationObserver

`controller.js` observes `document.documentElement` with:

```js
{
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ['aria-label', 'title', 'href', 'role', 'data-testid'],
}
```

The callback is debounced to 250 ms. Mutation records are inspected: only mutations that touch the
conversation pane ask the engine to re-scan conversation links; mutations inside the composer are
ignored (typing must not re-parse every message link), and chat-list/chrome mutations use the cheap
partial pass. The engine's own attributes (`data-niac-hidden`, `data-niac-unlinked`,
`data-niac-enabled`, `data-niac-conversation-hidden`) are not in the filter, so scans do not feed back
into the observer. The observer is disconnected while protection is paused and reconnected when it is
enabled again. Additional scans run on `DOMContentLoaded`, `load` and tab visibility.

### Stats and messaging

The content script sends `{ type: 'NIAC_STATS', count, aiChatOpen }` to the background script. The
background updates a per-tab badge (`99+` above 99) when `showBadge` is enabled. The popup asks the
active tab for `{ type: 'NIAC_GET_STATUS' }` and also listens to live stats messages.

### Settings and migration

`DEFAULTS` in `src/shared/browser.js` holds `enabled`, `hideNav`, `hideChats`, `hideDialogs`,
`blockLinks`, `hideOverlay`, `showBadge` and `allowlist`. `loadSettings()` merges stored values with
defaults and validates each type, so profiles from older versions automatically receive new
surfaces enabled and an empty allowlist. The options page auto-saves switches and saves the allowlist
explicitly (one title per line, deduplicated by normalized title, capped at 100).

On any structural settings change the controller restores the DOM and rescans once (stats publish is
suspended during the transition and emitted once at the end). `data-niac-hide-nav` and
`data-niac-hide-chats` on `<html>` gate the anti-flash CSS for those surfaces; an allowlisted row is
excluded from the chat anti-flash selector via `:not([data-niac-allowed])`.

## Conversation overlay

The overlay lives in `src/content/overlay.js`. If an AI conversation is opened (for example by a
stale menu, a deep link or while protection was paused), hiding it with `display:none` would leave an
empty pane. Instead:

- `#main` gets `data-niac-conversation-hidden` and `inert`; its children become `visibility: hidden`,
  preserving the layout. Original `aria-hidden`/`inert` values are stored and restored on pause.
- A `position: fixed` overlay is appended to `body` and positioned over the exact
  `#main.getBoundingClientRect()`.
- The overlay uses inline styles and a very high `z-index`, so WhatsApp's CSS cannot restyle it.
- The overlay receives focus, declares its own `lang`, uses `aria-labelledby`/`aria-describedby`, and
  offers a keyboard-accessible "go to my chats" action that focuses the first visible real chat row.
- The left chat list remains fully interactive. Selecting a real chat removes the overlay on the next
  scan.

## Extending to another platform

A platform adapter is a plain object:

```js
export const example = {
  chatList: '#conversation-list',
  chatItem: '[role="listitem"]',
  titleSelectors: ['[data-testid="title"]'],
  chromeRoots: ['#side', 'header', '[role="dialog"]'],
  interactive: 'button, a[href], [role="button"], [role="menuitem"]',
  conversation: '#conversation',
  composer: '[contenteditable="true"]',
  conversationTitleSelectors: ['[data-testid="conversation-title"]'],
  aiDialogs: ['[data-testid="ai-consent"]'],
  getChatTitle(row) {
    /* return the row title */
  },
  getConversationTitle(root) {
    /* return the open chat title */
  },
};
```

Then:

1. Add the platform's URL to `content_scripts.matches` in `src/manifest.json` (or build a separate
   content entry).
2. Create `src/content/adapters/example.js`.
3. Select the adapter by hostname in `content.js`.
4. Add fixture-based tests with jsdom.
5. Verify against the live app and document the selectors in `docs/selectors.md`.

The engine, CSS attributes and popup can be reused as-is.

## Privacy and permissions

- `permissions: ["storage"]` only.
- `content_scripts.matches` is limited to `https://web.whatsapp.com/*`.
- No `host_permissions`, no `tabs` permission, no `scripting`, no `webRequest`.
- No network calls, no analytics, no remote code, no eval.
- Settings live in `storage.sync` (falls back to the browser's local storage semantics).
- The badge uses the tab id supplied by the content script; the extension never reads tab URLs.

## Known limitations

- Chat-list reflow depends on WhatsApp positioning rows with transform/height inline. If WhatsApp
  changes its virtualized list model (for example, moves rows into a canvas or changes height
  units), the `translate` reflow must be revisited; the E2E fixture asserts the current behavior.
- WhatsApp changes its DOM regularly. The adapter is intentionally small so a selector update is a
  one-file change. See `docs/selectors.md`.
- The conversation overlay is only shown when WhatsApp renders a recognizable AI title. A future
  rename needs an entry in `src/content/ai-names.js`.
- Matching is exact by design: a real contact or group literally named "Muse" or "Meta AI" is hidden
  unless its title is added to the allowlist in the options page.
- The extension targets the desktop web app only; mobile apps and Firefox for Android are out of
  scope for 0.1.x.

## Testing

- `test/ai-names.test.mjs` covers normalization and false-positive boundaries ("Museu",
  "Metaverso", "Meta AI News").
- `test/engine.test.mjs` builds a jsdom WhatsApp-like fixture and verifies chat hiding, chat reflow,
  allowlist, per-surface flags, control/dialog hiding, link neutralization/restore, partial scans,
  overlay focus/positioning, pause/restore, original `aria-hidden`/`inert` state and exact-match
  rules.
- `test/content.test.mjs` exercises the real content entry with a fake browser API: initial stats,
  status requests, pause/enable, AI-link toggles, per-surface settings, allowlist, overlay surface,
  mutation-driven late links, composer links and storage failures.
- `test/popup.test.mjs`, `test/options.test.mjs`, `test/background.test.mjs` and
  `test/shared-browser.test.mjs` cover the popup controller, options page (allowlist parsing/limit,
  errors, external changes), badge controller and promise/callback fallbacks.
- `npm run test:coverage` reports coverage; `npm run bench` measures a synthetic 1000-row/2000-link
  scan.
- `npm run check:dist` validates both manifests, required files and zips; CI also runs
  `web-ext lint`.
- `npm run test:e2e` loads the unpacked Chromium extension and routes `https://web.whatsapp.com/*` to
  the fixture. It covers hiding, chat reflow, pause/restore, AI-link toggling, the overlay with
  focus/CTA, the options page (surfaces + allowlist) and the popup toggling real extension storage.
- Live checks were performed against Firefox 162 and WhatsApp Web in December 2026 for Meta AI and
  Muse (the UI hiding and the overlay on a real conversation pane). Screenshots from live checks
  contain personal data and are not committed.

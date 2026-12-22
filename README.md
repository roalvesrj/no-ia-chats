# No AI Chats

**Remove Meta AI and Muse from WhatsApp Web — the buttons, the chats, the links and the AI conversations.**

**English** · [Português (BR)](README.pt-BR.md)

[![CI](https://github.com/roalvesrj/no-ia-chats/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/roalvesrj/no-ia-chats/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/manifest-v3-25d366.svg)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Firefox](https://img.shields.io/badge/Firefox-140%2B-ff7139.svg)](https://www.mozilla.org/firefox/)
[![Chromium](https://img.shields.io/badge/Chromium-109%2B-4285f4.svg)](https://www.chromium.org/)

<img src="docs/assets/logo-no-ai-chats.png" alt="No AI Chats" width="560" />

No AI Chats is a small browser extension with **no runtime dependencies** that removes the Meta AI and
[Muse](https://muse.ai/) surfaces from WhatsApp Web. It runs locally, makes no network requests and
has no account integration: it simply hides the AI entry points and conversations you did not ask
for.

> **Status:** `0.1.1` — verified against a live WhatsApp Web session (Firefox 162, December 2026)
> for **Meta AI** and **Muse only**. See [Scope](#scope).

---

## Why

Meta keeps adding AI to WhatsApp Web: a permanent button in the navigation rail, a promoted chat,
consent dialogs, suggested prompts, links and more. For a lot of people that is not a feature — it
is noise, a distraction, or a privacy concern.

No AI Chats is the "off switch" for those surfaces:

- no AI buttons in the sidebar;
- no Meta AI / Muse chat in the conversation list;
- no "Ask Meta AI" tile, menu item or promo dialog;
- no accidental AI conversation taking over the screen;
- no AI links silently opening a new tab.

Everything is reversible: pause the extension and the original UI comes back.

## Features

- **Sidebar cleanup** — removes the Meta AI and Muse entries from WhatsApp's navigation rail.
- **Chat list cleanup** — removes Meta AI and Muse rows from the chat list as they render.
- **Chat-list reflow** — rows below a hidden AI chat shift up using the CSS `translate` property, so
  no blank gap is left in the list (and React's inline `transform` keeps working).
- **Empty state cleanup** — removes the "Perguntar à Meta AI" / "Ask Meta AI" action tile.
- **Dialog guard** — hides the Meta AI consent/promo dialog when WhatsApp shows it.
- **Conversation guard** — if an AI chat is opened anyway, the right pane is replaced by a local
  overlay with a keyboard-accessible action; the rest of WhatsApp (including the chat list) stays
  usable.
- **Per-surface settings + allowlist** — options page to toggle rail/buttons, chat list, dialogs, AI
  links and the conversation overlay independently, plus an allowlist for real chats whose titles
  happen to be "Muse" or "Meta AI".
- **Link handling** — links to `meta.ai`, `muse.ai`, `ai.meta.com` and `metaai.com` are hidden in the
  app chrome and made inert inside messages (message text is preserved).
- **One-click pause** — disabling the extension restores every hidden element immediately.
- **Per-tab badge** — optional counter of handled items on the toolbar icon.
- **Accessibility** — WCAG AA contrast in both themes, keyboard focus management in the overlay,
  atomic live stats, 24 px switches and reflow down to 320 px.
- **Efficient scanning** — app chrome and conversation links are scanned separately; only new or
  changed links are re-evaluated. Typing in a long chat does not trigger a full-document scan.
- **Privacy first** — no analytics, no telemetry, no remote code, no host permissions beyond
  `https://web.whatsapp.com/*`. The only permission requested is `storage`.
- **Both engines, one codebase** — Manifest V3 builds for Firefox 140+ and Chromium 109+.
- **English and Brazilian Portuguese** UI.

## Scope

`0.1.1` intentionally targets **only Meta AI and Muse on WhatsApp Web**. It does not touch normal
conversations, message contents, other bots or other Meta products. Because matching is exact, a real
contact, group or chat literally named **Muse** or **Meta AI** is hidden as well; this is intentional
for the 0.1 line.

| Platform          | Status                 |
| ----------------- | ---------------------- |
| WhatsApp Web      | ✅ Supported (0.1.1)   |
| Instagram DMs     | 🔜 Planned             |
| Messenger         | 🔜 Planned             |
| Telegram / others | 💭 Under consideration |

The code is organized around platform adapters so more chat apps can be added without rewriting the
engine. See [docs/architecture.md](docs/architecture.md).

## Install from source

Requirements: **Node.js 22.22+** (LTS 22 or 24.15+/26) and npm.

```bash
git clone https://github.com/roalvesrj/no-ia-chats.git
cd no-ia-chats
npm install
npm run build
```

### Chromium (Chrome, Edge, Brave, Opera…)

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `dist/chromium`.

### Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select `dist/firefox/manifest.json`.

Temporary add-ons are removed when Firefox restarts. A permanent unsigned install requires Firefox
Developer Edition/Nightly with `xpinstall.signatures.required` disabled, or signing through
addons.mozilla.org (not published yet).

### Packaged builds

```bash
npm run package
```

This writes `dist/no-ia-chats-<version>-chromium.zip` and
`dist/no-ia-chats-<version>-firefox.zip`, plus the unpacked directories.

## Usage

1. Open [web.whatsapp.com](https://web.whatsapp.com/).
2. Click the No AI Chats icon in the toolbar.
3. Use the master switch to pause/restore protection; toggle AI links and the counter badge.
4. Open **Settings** from the popup (or the extension's options page) to control each surface and
   manage the allowlist (one chat title per line; exact normalized match).
5. If an AI conversation is somehow opened, the right pane shows a "conversation blocked" panel.
   Pick any chat from the left list to continue.

Changes in the options page are saved automatically (the allowlist has an explicit save button) and
apply to open WhatsApp Web tabs immediately. Existing settings from older versions are migrated by
merging with defaults; no data is discarded.

## How it works

WhatsApp Web ships obfuscated class names, so the extension keys off stable hooks instead:
`aria-label`, `role`, `data-testid`, `id` and the exact title of a chat row. Those hooks are
documented in [docs/selectors.md](docs/selectors.md).

```text
WhatsApp DOM
   │  MutationObserver (debounced)
   ▼
content script ──► adapter rules ──► data-niac-hidden / data-niac-unlinked
                                        │
                                        ▼
                              content.css hides it
```

- Nothing is deleted from WhatsApp's React tree. Elements are tagged and hidden with CSS, which is
  what makes the pause switch instant and non-destructive.
- A small anti-flash stylesheet (scoped to `html[data-niac-enabled]`) hides known AI entry points
  before the first JavaScript scan.
- The content script runs at `document_start` and rescans on DOM changes, navigation, tab focus and
  window resize. Chat-list mutations, chrome mutations and conversation-link mutations are routed
  separately, and link hrefs are cached so a long conversation is not re-parsed on every keystroke.
- The overlay is plain DOM with inline styles, so WhatsApp's CSS cannot interfere with it. It
  receives focus, carries its own `lang` and offers a keyboard action to jump to the chat list.

More details: [docs/architecture.md](docs/architecture.md).

## Project structure

```text
.
├── src/
│   ├── manifest.json          # base MV3 manifest (adapted per target at build time)
│   ├── background.js          # badge/storage wiring
│   ├── background/badge.js    # testable badge controller
│   ├── content/
│   │   ├── content.js         # content-script bootstrap
│   │   ├── controller.js      # settings, observer, messaging
│   │   ├── engine.js          # scanning / tagging / reflow / allowlist
│   │   ├── overlay.js         # blocked-conversation panel
│   │   ├── constants.js       # data-* attribute names
│   │   ├── ai-names.js        # Meta AI / Muse names, labels and domains
│   │   ├── adapters/          # per-platform rules (WhatsApp today)
│   │   └── content.css        # reversible hiding/reflow rules
│   ├── popup/                 # toolbar UI (testable controller + view)
│   ├── options/               # settings page (surfaces + allowlist)
│   ├── shared/browser.js      # Firefox/Chromium compatibility layer
│   ├── _locales/              # en, pt_BR
│   └── icons/
├── test/                      # node:test + jsdom suite and fixtures
├── test-support/              # shared fakes/builders for tests
├── e2e/                       # Playwright end-to-end suite
├── playwright.config.mjs      # Playwright runner config
├── scripts/
│   ├── build.mjs              # esbuild + manifest adaptation + zip
│   ├── check-dist.mjs         # package/manifest invariants
│   ├── bench.mjs              # synthetic scan benchmark
│   ├── screenshots.mjs        # sanitized store screenshots from mock fixture
│   └── icons.py               # dev-only icon generator (Pillow)
├── docs/                      # architecture, selectors, assets, store docs
└── .github/                   # CI, release, issue templates
```

## Development

```bash
npm test             # unit/integration tests (node:test + jsdom)
npm run test:coverage
npm run test:e2e     # Playwright E2E (builds Chromium target)
npm run lint         # ESLint
npm run format       # Prettier
npm run build        # build both targets into dist/
npm run build:dev    # non-minified build with inline sourcemaps (debug)
npm run package      # build + zip both targets (reproducible timestamps)
npm run check:dist   # validate manifests, files and zips
npm run bench        # synthetic scan benchmark
npm run screenshots  # regenerate docs/store/screenshots from the mock fixture
npm run verify       # lint + coverage + package + package invariants
```

For the first E2E run locally, install Playwright's Chromium once:
`npx playwright install chromium`. The E2E suite loads the unpacked extension and serves a
WhatsApp-like fixture through `web.whatsapp.com`; it never touches a real account.

Python tooling is optional and only used by `scripts/icons.py` / Ruff:
`pip install -r requirements-dev.txt ruff` (generated icons are committed).

The `.github/workflows/ci.yml` workflow runs lint, coverage, formatting, packaging, package
validation, Playwright E2E, `web-ext lint` and `npm audit` on every push and pull request.

### Branch model

- `main` — release/stable line. It only receives merges that have been explicitly authorized.
- `develop` — active integration branch. Open pull requests against `develop`.

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md) first.

When reporting a missed AI element, include:

- browser and version;
- WhatsApp Web language;
- the element's `aria-label`, `role`, `data-testid` and a redacted snippet of its HTML;
- a screenshot with personal information blurred.

Never paste phone numbers, message contents or QR codes in a public issue.

## Security

Please report vulnerabilities privately via GitHub Security Advisories. See [SECURITY.md](SECURITY.md).

## Store preparation

- [Privacy policy](docs/store/privacy-policy.md) (EN/PT-BR) — no data collection, no network.
- [Listing copy and permission justification](docs/store/listing.md).
- [Sanitized screenshots](docs/store/screenshots/) generated from a local mock fixture.
- [Release checklist](docs/store/release-checklist.md).

Packages: `dist/no-ia-chats-<version>-firefox.zip` (upload/sign via addons.mozilla.org) and
`dist/no-ia-chats-<version>-chromium.zip` (Chrome Web Store).

## Roadmap

- [x] Add a Playwright end-to-end suite (extension + routed WhatsApp fixture).
- [x] Refine chat-list reflow when a hidden row sits in the middle of the list.
- [x] Options page with per-surface toggles and an allowlist.
- [x] Prepare store listing copy, privacy policy and release checklist (`docs/store/`).
- [ ] Firefox signing + AMO listing.
- [ ] Chrome Web Store listing.
- [ ] Instagram DMs adapter.
- [ ] Messenger adapter.
- [ ] More tests against WhatsApp DOM snapshots.

## Disclaimer

No AI Chats is an independent open-source project. It is **not affiliated with, endorsed by or
sponsored by Meta**. Meta AI, Muse, WhatsApp, Instagram, Messenger and Meta are trademarks of Meta
Platforms, Inc. or its affiliates. Use at your own risk; WhatsApp Web changes frequently and a
selector may break.

## License

[Apache-2.0](LICENSE) © 2026 No AI Chats contributors.

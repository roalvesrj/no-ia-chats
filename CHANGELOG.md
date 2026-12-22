# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Replaced the generated SVG banner and placeholder icon with the new brand logo sprite
  (`docs/assets/Logo_No-AI-Chats.png`). `scripts/icons.py` now splits the sprite into the project
  wordmark (`docs/assets/logo-no-ai-chats.png`), the 1024px store icon master
  (`docs/assets/icon-no-ai-chats.png`) and the extension icons (`src/icons/icon-{16,32,48,128,512}.png`).

## [0.1.1] - 2026-12-16

### Fixed

- Declared `browser_specific_settings.gecko_android.strict_min_version` as `142.0` so
  `data_collection_permissions` passes AMO validation for Firefox for Android without raising the
  Firefox desktop minimum (still 140+), clearing the last `web-ext lint` warning.

## [0.1.0] - 2026-12-16

First public release.

### Added

- Firefox 140+ and Chromium 109+ builds from a single Manifest V3 codebase.
- Removes the Meta AI and Muse entries from the WhatsApp Web navigation rail.
- Removes Meta AI and Muse conversations from the chat list, with row reflow (`translate` + stored
  row height) so rows below close the gap.
- Removes the “Ask Meta AI” / “Perguntar à Meta AI” empty-state tile and related menu items.
- Hides the Meta AI consent/promo dialog and its backdrop.
- Replaces an open Meta AI or Muse conversation with a local, keyboard-accessible overlay; original
  `aria-hidden`/`inert` values are restored when it closes.
- Hides AI links in app chrome (`meta.ai`, `muse.ai`, `ai.meta.com`, `metaai.com`) and neutralizes
  links inside messages while preserving the message text. Turning the option off restores all
  links, including chrome links hidden previously.
- Reversible pause/restore, anti-flash stylesheet and optional per-tab badge counter.
- Scoped chrome/conversation scanning, href caching, composer-aware mutation routing and 250 ms
  debounce to avoid full-document scans on long chats.
- Popup with master switch, AI links toggle, badge toggle, live handled-item counter and Settings
  link.
- Options page with independent per-surface toggles (rail/buttons, chat list, dialogs, AI links,
  conversation overlay) and an allowlist (up to 100 chat titles, exact normalized match) with
  automatic migration from older storage.
- English and Brazilian Portuguese UI.
- WCAG AA contrast in light/dark themes, focus management, atomic live status, 24 px switches,
  1280 px/320 px reflow and reduced-motion support.
- Reproducible zip timestamps, `npm run build:dev` inline sourcemaps, deterministic ordered archives.
- Optional Python tooling: refactored `scripts/icons.py` (typed functions, `main()`), Ruff config
  (`pyproject.toml`) and `requirements-dev.txt` (Pillow).
- Unit/integration tests (`node:test` + jsdom, 63 tests), Playwright E2E suite (5 tests) and
  synthetic scan benchmark.
- CI: lint, coverage, formatting, packaging, package invariant checks, Playwright E2E, benchmark,
  Python icon lint/generation, `web-ext lint`, `npm audit`.
- Store preparation under `docs/store/`: privacy policy (EN/PT-BR), listing copy, release checklist
  and sanitized 1280×800 screenshots generated from a local mock fixture.
- Verified against live WhatsApp Web (Firefox 162, December 2026) for Meta AI and Muse, including UI
  hiding, pause/restore and overlay on a real conversation pane.

### Changed

- Minimum development Node is 22.22+ (24.15+/26 supported), matching jsdom 31 and ESLint 10.
- Firefox minimum is 140+, matching `data_collection_permissions`.
- The toolbar counter reads “handled items” because neutralized links count too.
- Desktop-only for 0.1.x; Firefox for Android is not targeted (the Android-only `web-ext lint`
  warning is expected and documented).

### Fixed

- Duplicate stats messages and unhandled async failures in content/background/popup.
- Pausing disconnects the mutation observer; enabling reconnects it.
- Popup falls back to defaults and announces an error when storage fails to load or save.
- Production content bundle no longer includes the live-test hook.
- Chat-list rows no longer leave a blank gap when a hidden AI chat sits above visible rows.

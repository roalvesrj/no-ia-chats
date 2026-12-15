# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Firefox and Chromium builds from a single Manifest V3 codebase.
- Popup with master switch, AI link toggle, badge toggle and live handled-item counter.
- English and Brazilian Portuguese localization.
- Accessible conversation overlay: focus management, own language, labelled/described content and
  a keyboard action to jump to the chat list.
- Light-theme WCAG AA contrast, 24 px switches, 320 px reflow, atomic live stats and reduced-motion
  support.
- Scoped chrome/conversation scans, href caching and mutation routing to avoid full-document scans.
- `test-support` fakes plus tests for content, popup, background and browser compatibility.
- `scripts/check-dist.mjs` package validation and `scripts/bench.mjs` scan benchmark.
- Playwright E2E suite loading the unpacked Chromium extension against a routed WhatsApp fixture.
- Options page with per-surface toggles (rail/buttons, chat list, dialogs, AI links, conversation
  overlay) and an allowlist (up to 100 chat titles, exact normalized match) with automatic storage
  migration from older settings.
- Chat-list reflow via CSS `translate` + stored row height, closing the gap below hidden AI chats.
- Store preparation docs: privacy policy (EN/PT-BR), listing copy and release checklist under
  `docs/store/`; desktop-only Android decision documented.
- Reproducible zip timestamps, `npm run build:dev` inline sourcemaps, Ruff config and
  `requirements-dev.txt` for the icon script.
- CI coverage, package validation, Playwright E2E, Python icon lint, scan benchmark, `web-ext lint`
  and dependency audit.

### Changed

- Minimum development Node is now 22.22+ (24.15+/26 supported), matching jsdom 31 and ESLint 10.
- Firefox minimum is now 140+, matching `data_collection_permissions`.
- The counter now reads “handled items” because neutralized links count too.

### Fixed

- Turning AI links off now restores links that were already neutralized.
- Pausing disconnects the mutation observer; enabling reconnects it.
- Duplicate stats messages and unhandled async failures in content/background/popup.
- Original `aria-hidden`/`inert` values are restored when an AI conversation closes.
- Production content bundle no longer includes the live-test hook.

## [0.1.0] - 2026-12-14

### Added

- Removes the Meta AI and Muse entries from the WhatsApp Web navigation rail.
- Removes Meta AI and Muse conversations from the chat list.
- Removes the "Ask Meta AI" / "Perguntar à Meta AI" empty-state tile.
- Hides the Meta AI consent/promo dialog and its backdrop.
- Replaces an open Meta AI or Muse conversation with a local overlay, keeping the chat list usable.
- Hides AI links in app chrome and neutralizes `meta.ai`, `muse.ai`, `ai.meta.com` and `metaai.com`
  links inside messages without deleting the message text.
- Reversible pause/restore, anti-flash stylesheet and per-tab badge.
- Unit tests with `node:test` + jsdom, ESLint, Prettier and a CI workflow.
- Verified against a live WhatsApp Web session (Firefox 162, December 2026) for Meta AI and Muse.

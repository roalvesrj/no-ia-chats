# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Firefox and Chromium builds from a single Manifest V3 codebase.
- Popup with master switch, AI link toggle, badge toggle and live hidden-item counter.
- English and Brazilian Portuguese localization.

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

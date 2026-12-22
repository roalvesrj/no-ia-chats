# Release checklist

Use this checklist before merging `develop` into `main` or creating a tag. Merging/tagging/publishing
requires explicit owner authorization.

## 1. Code and tests

- [ ] `git switch develop && git pull` is clean.
- [ ] `npm ci`
- [ ] `npm run verify` (lint, 49+ unit/integration tests with coverage, package, `check:dist`).
- [ ] `npx playwright install chromium` (first time) and `npm run test:e2e` (5 E2E tests).
- [ ] `npm run build:dev` produces inline sourcemaps; then `npm run package` restores release builds.
- [ ] `npm run bench` numbers reviewed (informational).
- [ ] `npx --yes web-ext@latest lint --source-dir=dist/firefox` — 0 errors, 0 warnings
      (`gecko_android.strict_min_version: "142.0"` satisfies `data_collection_permissions`).
- [ ] `npm audit --audit-level=high` — 0 vulnerabilities.
- [ ] `ruff check scripts/icons.py && ruff format --check scripts/icons.py` and
      `python3 scripts/icons.py` (requires `requirements-dev.txt`).
- [ ] Zip determinism checked: run `npm run package` twice and compare `sha256sum dist/*.zip`.

## 2. Live smoke test (disposable profile only)

- [ ] Copy the browser profile to a temporary directory; never use the main profile for destructive
      tests.
- [ ] Do not accept any Meta AI consent, do not send messages, do not enable AI features.
- [ ] Verify Meta AI/Muse rail buttons and “Perguntar à Meta AI” tile are hidden.
- [ ] Verify AI chat rows are hidden, rows below reflow, and an allowlisted title stays visible.
- [ ] Verify each per-surface toggle in the options page.
- [ ] Open a real chat, simulate the overlay (or open an existing AI chat without sending) and verify
      focus, `lang`, CTA focus, and restore.
- [ ] Pause/restore extension and confirm the original UI returns.
- [ ] Delete the temporary profile, test harness and any screenshots afterwards.

## 3. Repository and store assets

- [ ] Version bumped in `package.json` and `CHANGELOG.md` moved from `Unreleased`.
- [ ] README/PT-BR badges and requirements match the manifest.
- [ ] `docs/store/privacy-policy.md` published on the `main` branch URL.
- [ ] Listing copy reviewed (`docs/store/listing.md`).
- [x] Store screenshots captured with fake/redacted chats (no personal data):
      `docs/store/screenshots/{whatsapp-web,overlay,options}.png`.
- [x] Store icon generated from the brand sprite: `docs/assets/icon-no-ai-chats.png` and
      `src/icons/icon-128.png` (upload the 128×128 icon to Firefox AMO and Chrome Web Store).
- [ ] Firefox: sign via AMO (`web-ext sign` or AMO upload) / temporary load check.
- [ ] Chrome Web Store: zip upload, permission justification, privacy practices form, screenshots.
- [x] Android declaration: `gecko_android.strict_min_version: "142.0"` to satisfy
      `data_collection_permissions`; desktop minimum stays 140+; Android not officially tested.
- [ ] Required store credentials: AMO API key/secret and Chrome Web Store developer account.

## 4. Release (only after owner authorization)

- [ ] Merge `develop` into `main`.
- [ ] Confirm the default branch is `main` when publishing (switch back if it was `develop`).
- [ ] Tag `vX.Y.Z` and push; the release workflow validates the tag/version, tests, packages,
      validates packages and publishes zip assets.
- [ ] Publish AMO/Chrome listings.
- [ ] Post-release smoke: install from store, run the checks above on a normal profile, verify the
      privacy policy URL and support link.

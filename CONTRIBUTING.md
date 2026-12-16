# Contributing to No AI Chats

Thanks for helping make WhatsApp Web quieter. This project is small on purpose: a focused content
script, a thin popup and a build that produces Firefox and Chromium packages from the same source.

## Ground rules

- **Privacy first.** Never commit screenshots, DOM dumps or logs containing phone numbers, message
  text, profile photos, QR codes or session tokens.
- **Do not accept Meta AI terms while testing.** Opening an AI surface to inspect it is enough;
  accepting consent, sending prompts or enabling features is not.
- **Stay in scope.** `0.1.x` targets Meta AI and Muse on WhatsApp Web. Other platforms and other AI
  features need an issue first.
- **Keep the runtime dependency-free.** The extension must not ship third-party runtime code, remote
  scripts or analytics.

## Branch model

| Branch                      | Purpose                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------- |
| `main`                      | Stable/release line. Only maintainers merge into it, after explicit authorization. |
| `develop`                   | Active integration branch. Open pull requests against this branch.                 |
| `feat/*`, `fix/*`, `docs/*` | Short-lived topic branches cut from `develop`.                                     |

## Setup

Requirements: **Node.js 22.22+** (or 24.15+/26).

```bash
git clone https://github.com/roalvesrj/no-ia-chats.git
cd no-ia-chats
git switch develop
npm install
npm test
npm run build
```

Load `dist/chromium` in `chrome://extensions` or `dist/firefox/manifest.json` in
`about:debugging#/runtime/this-firefox`.

For E2E tests, install Playwright's Chromium once: `npx playwright install chromium`.
Optional Python tooling (only for `scripts/icons.py` / Ruff): `pip install -r requirements-dev.txt ruff`.

## Checks before opening a PR

```bash
npm run lint
npm run test:coverage
npm run format:check
npm run package
npm run check:dist
npm run test:e2e
ruff check scripts/icons.py && ruff format --check scripts/icons.py   # if Python touched
```

All six must pass. `npm run verify` runs the first five; `npm run test:e2e` builds the Chromium target
and runs Playwright against a routed WhatsApp fixture. `npm run format` fixes formatting
automatically.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat: hide Muse entry in the navigation rail
fix: keep real chat named "Museu"
docs: document the consent dialog selector
test: cover pause/restore in the engine
ci: package both targets on pull requests
```

Keep commits focused. Small, reviewable commits are preferred over one giant change.

## Adding or fixing a selector

1. Reproduce the issue on a live WhatsApp Web session.
2. Identify a stable hook: `aria-label`, `role`, `data-testid`, `id` or an exact chat title. Never use
   obfuscated classes.
3. Update `src/content/adapters/whatsapp.js` (and `content.css` if the element should be hidden
   before the first scan).
4. Add a jsdom fixture case in `test/engine.test.mjs`. Include a false-positive case when relevant
   (for example, a real chat called "Museu" or "Meta AI News").
5. Update `docs/selectors.md` with the hook and the observed DOM.
6. Test pause/restore: every hidden element must come back.

## Adding a platform adapter

The engine is platform-agnostic. A new chat app needs:

- an adapter object with the selectors listed in
  [docs/architecture.md](docs/architecture.md#extending-to-another-platform);
- the platform URL in `content_scripts.matches` (or a dedicated content entry);
- adapter selection by hostname in `src/content/content.js`;
- fixture tests;
- a note in the README support table and in `docs/selectors.md`.

Do not fork the engine for one platform. If the adapter interface is missing something, improve the
interface instead.

## Internationalization

Every user-facing string lives in `src/_locales/en/messages.json` and
`src/_locales/pt_BR/messages.json`. Add both keys in the same PR. The popup uses `data-i18n`
attributes; the content script uses `getMessage()`.

## Testing against live WhatsApp

Live testing is valuable but risky:

- Prefer a secondary/throwaway WhatsApp account, or a copied browser profile.
- Do not send messages, accept AI terms or create new chats.
- Do not commit live screenshots; they contain personal data.
- Verify both the enabled and paused states, and both a real chat and an AI chat.
- Record the browser version, WhatsApp language and the exact hooks you observed in the PR
  description (redacted).

## Pull request checklist

- [ ] The change is scoped to Meta AI / Muse on WhatsApp Web (or has an approved issue).
- [ ] `npm run lint`, `npm run test:coverage`, `npm run format:check`, `npm run package`,
      `npm run check:dist` and `npm run test:e2e` pass.
- [ ] False positives were considered and covered by a test when relevant.
- [ ] Pause/restore was tested.
- [ ] Selectors are documented in `docs/selectors.md`.
- [ ] Both locale files were updated.
- [ ] No personal data, tokens or screenshots are included.
- [ ] The PR targets `develop`.

## Release process (maintainers)

1. Move the `Unreleased` notes in `CHANGELOG.md` to the new version.
2. Bump the version in `package.json` (the build copies it into the manifest).
3. Run `npm run verify` and `npx --yes web-ext@latest lint --source-dir=dist/firefox`.
4. Merge `develop` into `main` after authorization.
5. Tag `vX.Y.Z` and push the tag. The release workflow builds and attaches both zips.
6. Publish to addons.mozilla.org and the Chrome Web Store when listings are ready.

Questions? Open a discussion/issue or mention `@roalvesrj`.

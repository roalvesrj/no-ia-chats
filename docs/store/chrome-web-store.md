# Chrome Web Store submission

This checklist prepares the Chrome Web Store listing for **No AI Chats 0.1.1**, the same version
already published on Firefox AMO. The Chrome Web Store dashboard requires interactive Google login
and developer-account verification, so the final upload/submit step must be performed by the
publisher.

## 0. Account prerequisites

1. Sign in at <https://chrome.google.com/webstore/devconsole> with the publisher's Google account.
2. Accept the developer agreement and pay the one-time US$ 5 registration fee (if the account has
   not registered before).
3. Enable 2-Step Verification on the Google account and complete the publisher verification
   (contact email and, if asked, identity verification). New accounts may need to wait for
   verification before submissions are reviewed.
4. Confirm the publisher has permission to publish the extension publicly and to accept the
   Chrome Web Store Developer Program Policies on behalf of the project.

## 1. Package to upload

Use the immutable official release asset from GitHub, **not** a fresh local build, so Chrome and
Firefox run the same 0.1.1 package:

- URL: <https://github.com/roalvesrj/no-ia-chats/releases/download/v0.1.1/no-ia-chats-0.1.1-chromium.zip>
- SHA-256: `c49d56d587b46c404bd4359493ab12908ffc3ac84b3a37f90e18a6e180c47bde`
- Manifest version inside the zip: `0.1.1`

Verify before uploading: `sha256sum no-ia-chats-0.1.1-chromium.zip`.

The package uses Manifest V3, requests only the `storage` permission, and runs its content script
only on `https://web.whatsapp.com/*`. It contains no remote code, no `eval` and no analytics.

## 2. Create the item

1. In the Developer Dashboard, open **Items** and click **New item**.
2. Upload `no-ia-chats-0.1.1-chromium.zip` and confirm the draft opens.
3. Go to the **Store listing** tab and fill the fields below.

### Store listing fields

| Field              | Value                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------- |
| Name               | No AI Chats                                                                             |
| Summary (EN)       | Removes Meta AI and Muse from WhatsApp Web: buttons, chats, links and AI conversations. |
| Summary (PT-BR)    | Remove Meta AI e Muse do WhatsApp Web: botões, conversas, links e chats de IA.          |
| Category           | Productivity                                                                            |
| Language           | English (add a Portuguese (Brazil) localization if offered; use the PT-BR copy below)   |
| Homepage URL       | https://github.com/roalvesrj/no-ia-chats                                                |
| Support URL        | https://github.com/roalvesrj/no-ia-chats/issues                                         |
| Privacy policy URL | https://github.com/roalvesrj/no-ia-chats/blob/main/docs/store/privacy-policy.md         |

**Detailed description (EN):** copy from `docs/store/listing.md` → “Detailed description (EN)”.

**Detailed description (PT-BR):** copy from `docs/store/listing.md` → “Detailed description (PT-BR)”.

Keep the “Unofficial. Not affiliated with Meta.” / “Não oficial. Sem vínculo com a Meta.”
disclaimer at the end of each description.

### Images

| Slot         | File                                      | Notes                                                                                        |
| ------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| Store icon   | `src/icons/icon-128.png`                  | 128×128 PNG, new symbol without text (1024×1024 master: `docs/assets/icon-no-ai-chats.png`). |
| Screenshot 1 | `docs/store/screenshots/whatsapp-web.png` | 1280×800, sanitized mock chat list with AI rows hidden.                                      |
| Screenshot 2 | `docs/store/screenshots/overlay.png`      | 1280×800, blocked-conversation overlay.                                                      |
| Screenshot 3 | `docs/store/screenshots/options.png`      | 1280×800, options page (pt-BR, dark).                                                        |

Promotional tiles (440×280 small tile and 1400×560 marquee) are optional; the store treats them as
separate image assets.

## 3. Privacy practices tab

### Single purpose

> No AI Chats removes Meta AI and Muse surfaces (navigation buttons, chat rows, consent/promo
> dialogs, AI links and open AI conversations) from WhatsApp Web. It runs locally and makes no
> network requests.

### Permission justification

- **`storage`**: Stores the user's local extension preferences (per-surface toggles, allowlist of
  real chat titles, pause state and badge preference) via `chrome.storage`. No browsing history,
  message content or personal data is stored or transmitted.
- **Host/site access (`https://web.whatsapp.com/*`)**: The content script runs only on WhatsApp Web
  to tag and hide Meta AI/Muse DOM elements and neutralize links to `meta.ai`, `muse.ai`,
  `ai.meta.com` and `metaai.com` inside messages while preserving message text. All processing is
  local DOM manipulation; no data leaves the page and no network request is made.

### Remote code and data usage

- **Are you using remote code?** No. All JavaScript is bundled in the package; no `eval`, no remote
  scripts, no CDN.
- **What user data do you collect?** None. Do not select any data categories.
- **Data certifications:** confirm the extension does not collect/sell/transfer user data, does not
  use data for unrelated purposes, and does not determine creditworthiness or lending eligibility.
- **Privacy policy:** use the GitHub Pages/raw policy URL:
  <https://github.com/roalvesrj/no-ia-chats/blob/main/docs/store/privacy-policy.md>.

## 4. Distribution and submission

1. Set visibility to **Public**, pricing **Free**, and all regions (or the desired store regions).
2. Review the **Store listing** preview in English and Portuguese before submitting.
3. Click **Submit for review**. Keep any confirmation email/draft URL; review time is controlled by
   Google.
4. After approval, install the published item from the Chrome Web Store in a clean profile and run
   the post-release smoke checks from `docs/store/release-checklist.md`.
5. Update the Chrome Web Store icon manually to `src/icons/icon-128.png` if the dashboard does not
   pick it up from the package (the same 128×128 file is used on the Firefox AMO listing).

## Notes

- The `v0.1.1` package keeps the icons shipped with the 0.1.1 release. The new logo assets in
  `docs/assets/` are included in the project for the next release (for example 0.1.2) and can be
  applied to the store listings now via the 128×128 store icon.
- Store credentials and the Google account login are intentionally not stored in this repository.
  Do not commit tokens, cookies or screenshots containing account data.

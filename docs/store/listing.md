# Store listing copy

## Metadata

| Field                     | Value                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Name                      | No AI Chats                                                                                                             |
| Short description (EN)    | Removes Meta AI and Muse from WhatsApp Web: buttons, chats, links and AI conversations.                                 |
| Short description (PT-BR) | Remove Meta AI e Muse do WhatsApp Web: botões, conversas, links e chats de IA.                                          |
| Category                  | Productivity                                                                                                            |
| Languages                 | English, Português (Brasil)                                                                                             |
| License                   | Apache-2.0                                                                                                              |
| Homepage / source         | https://github.com/roalvesrj/no-ia-chats                                                                                |
| Support                   | https://github.com/roalvesrj/no-ia-chats/issues                                                                         |
| Privacy policy            | https://github.com/roalvesrj/no-ia-chats/blob/main/docs/store/privacy-policy.md                                         |
| Platforms                 | WhatsApp Web on desktop Firefox 140+ and Chromium 109+; manifest Android minimum 142 (not officially tested on Android) |

## Detailed description (EN)

No AI Chats removes Meta AI and Muse from WhatsApp Web without touching your real conversations.

- Hides the Meta AI and Muse buttons in the sidebar and the “Ask Meta AI” tile/menu items.
- Removes Meta AI and Muse conversations from the chat list (with reflow so rows below close the gap).
- Blocks Meta AI consent and promo dialogs.
- Covers an open Meta AI conversation with a keyboard-accessible “blocked” panel.
- Neutralizes links to `meta.ai`, `muse.ai`, `ai.meta.com` and `metaai.com` inside messages while
  preserving the message text.
- Per-surface controls and an allowlist for real chats whose names happen to be “Muse” or “Meta AI”.
- One-click pause restores everything immediately.
- No runtime dependencies, no analytics, no network requests; only the `storage` permission.

Unofficial. Not affiliated with Meta.

## Detailed description (PT-BR)

O No AI Chats remove a Meta AI e o Muse do WhatsApp Web sem mexer nas suas conversas reais.

- Oculta os botões Meta AI e Muse da barra lateral e o bloco/itens de menu “Perguntar à Meta AI”.
- Remove conversas Meta AI e Muse da lista (com reflow para as linhas abaixo fecharem o espaço).
- Bloqueia diálogos de consentimento e promoção da Meta AI.
- Cobre uma conversa aberta da Meta AI com um painel “bloqueado” acessível por teclado.
- Neutraliza links para `meta.ai`, `muse.ai`, `ai.meta.com` e `metaai.com` em mensagens preservando o
  texto.
- Controles por superfície e allowlist para conversas reais chamadas “Muse” ou “Meta AI”.
- Pausa em um clique restaura tudo imediatamente.
- Sem dependências de runtime, sem analytics, sem requisições de rede; apenas a permissão `storage`.

Não oficial. Sem vínculo com a Meta.

## Permission justification (for reviewers)

- `storage`: stores boolean preferences and the optional allowlist locally/in browser sync.
- Content script matches `https://web.whatsapp.com/*`: only site where the extension runs; it reads
  the DOM locally to tag/hide AI elements and makes no network requests.
- No remote code, no `eval`, no analytics.

## Screenshots (sanitized, committed)

All are **1280×800** PNGs generated from the local mock fixture
(`docs/store/screenshot-fixture.html`) through `npm run screenshots`; no real account, phone
number or personal chat is used.

- `docs/store/screenshots/whatsapp-web.png` — mock chat list with AI rows removed and reflow applied.
- `docs/store/screenshots/overlay.png` — blocked-conversation overlay with keyboard action.
- `docs/store/screenshots/options.png` — options page in pt-BR (dark).

The store listing may use these files for both locales; for an English listing, regenerate with
`locale: 'en-US'` in `scripts/screenshots.mjs` if desired.

## Android declarations

The tested target is the WhatsApp Web desktop experience. `browser_specific_settings.gecko_android`
declares `strict_min_version: "142.0"` because `data_collection_permissions` is only supported on
Firefox for Android 142+, while desktop Firefox keeps its 140 minimum. The extension is not officially
tested on Firefox for Android, but `web-ext lint` reports 0 errors and 0 warnings with this manifest.

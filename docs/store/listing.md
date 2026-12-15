# Store listing copy

## Metadata

| Field                     | Value                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------- |
| Name                      | No AI Chats                                                                             |
| Short description (EN)    | Removes Meta AI and Muse from WhatsApp Web: buttons, chats, links and AI conversations. |
| Short description (PT-BR) | Remove Meta AI e Muse do WhatsApp Web: botões, conversas, links e chats de IA.          |
| Category                  | Productivity                                                                            |
| Languages                 | English, Português (Brasil)                                                             |
| License                   | Apache-2.0                                                                              |
| Homepage / source         | https://github.com/roalvesrj/no-ia-chats                                                |
| Support                   | https://github.com/roalvesrj/no-ia-chats/issues                                         |
| Privacy policy            | https://github.com/roalvesrj/no-ia-chats/blob/main/docs/store/privacy-policy.md         |
| Platforms                 | WhatsApp Web on desktop Firefox 140+ and Chromium 109+                                  |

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

## Screenshot plan (sanitized)

Capture at 1280×800 with fake chats only (fixture or redacted account) and no personal data:

1. Popup with protection active and a non-zero count.
2. Options page showing per-surface switches and allowlist.
3. WhatsApp Web sidebar without Meta AI/Muse and chat list without AI chats (fixture/mock).
4. Overlay “AI conversation blocked” on a mock conversation pane, with focus ring.
5. Paused state showing the UI restored.

An actual account must never be used for store screenshots; use the E2E fixture or a mock page.

## Android decision

Desktop-only for 0.1.x. No `gecko_android` settings are declared and the extension is not tested on
Firefox for Android. `web-ext lint` therefore emits one Android-only warning about
`data_collection_permissions`; it is expected and documented in the release checklist.

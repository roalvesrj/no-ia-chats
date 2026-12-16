# Privacy Policy — No AI Chats

**Effective date:** 2026-12-15

No AI Chats is an open-source browser extension that removes Meta AI and Muse surfaces from WhatsApp
Web. This policy explains what the extension does with your data.

## Short version

**No AI Chats does not collect, transmit, sell or share any personal data.** It has no analytics, no
telemetry, no remote code and no network requests.

## Data the extension handles

The extension stores a small set of preferences in your browser's extension storage
(`storage.sync`):

- whether protection is enabled;
- which surfaces are hidden (rail/buttons, chats, dialogs, AI links, conversation overlay);
- whether the toolbar badge is shown;
- an optional **allowlist** of chat titles that you type yourself.

These preferences stay inside your browser's extension storage (and your browser's sync service if
you have sync enabled). They are never sent to the developer or to any third party.

The extension reads the WhatsApp Web page DOM locally to decide which elements to hide. It does not
read, store or transmit message contents, contact lists, phone numbers, profile photos or session
tokens. The allowlist is the only user-entered text the extension stores.

## Permissions

| Permission                                     | Why it is needed                                                           |
| ---------------------------------------------- | -------------------------------------------------------------------------- |
| `storage`                                      | Save the settings and allowlist described above.                           |
| Content script on `https://web.whatsapp.com/*` | Hide Meta AI and Muse elements on WhatsApp Web. No other site is accessed. |

The extension does not request `tabs`, `webRequest`, `cookies`, `history`, `bookmarks` or host
permissions beyond WhatsApp Web.

## Network requests

The extension makes **no network requests**. It contains no analytics, no tracking pixels, no remote
scripts and no `eval`. Links in the popup/options/footer open GitHub only when you click them.

## Third parties

No data is shared with third parties. The extension is not affiliated with, endorsed by or sponsored
by Meta. WhatsApp, Meta AI, Muse and Meta are trademarks of Meta Platforms, Inc. or its affiliates.

## Changes

Any change to this policy will be published in this file in the project repository before a new
version is released.

## Contact

Questions or privacy requests can be opened at
<https://github.com/roalvesrj/no-ia-chats/issues>.

---

# Política de Privacidade — No AI Chats (PT-BR)

**Data de vigência:** 2026-12-15

O No AI Chats é uma extensão de código aberto que remove as superfícies da Meta AI e do Muse do
WhatsApp Web. **Ele não coleta, transmite, vende nem compartilha dados pessoais.** Não há analytics,
telemetria, código remoto ou requisições de rede.

As preferências (proteção ativa, superfícies ocultas, contador no ícone e uma allowlist opcional de
títulos de conversa digitados por você) ficam apenas no `storage` do navegador. O conteúdo das
mensagens, contatos, números, fotos e tokens de sessão não são lidos, armazenados nem transmitidos.
A única permissão solicitada é `storage`, e o content script roda somente em
`https://web.whatsapp.com/*`. Dúvidas podem ser abertas em
<https://github.com/roalvesrj/no-ia-chats/issues>.

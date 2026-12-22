# No AI Chats

**Remove a Meta AI e o Muse do WhatsApp Web — os botões, as conversas, os links e os chats de IA.**

[English](README.md) · **Português (BR)**

[![CI](https://github.com/roalvesrj/no-ia-chats/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/roalvesrj/no-ia-chats/actions/workflows/ci.yml)
[![Licença: Apache-2.0](https://img.shields.io/badge/licen%C3%A7a-Apache--2.0-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/manifest-v3-25d366.svg)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Firefox](https://img.shields.io/badge/Firefox-140%2B-ff7139.svg)](https://www.mozilla.org/firefox/)
[![Chromium](https://img.shields.io/badge/Chromium-109%2B-4285f4.svg)](https://www.chromium.org/)

<img src="docs/assets/logo-no-ai-chats.png" alt="No AI Chats" width="560" />

No AI Chats é uma extensão de navegador pequena e **sem dependências de runtime** que remove as superfícies da Meta
AI e do [Muse](https://muse.ai/) do WhatsApp Web. Ela roda localmente, não faz requisições de rede e
não integra com a sua conta: apenas oculta os pontos de entrada e as conversas de IA que você não
pediu.

> **Status:** `0.1.1` — verificado em uma sessão real do WhatsApp Web (Firefox 162, dezembro de 2026)
> para **Meta AI e Muse apenas**. Veja [Escopo](#escopo).

---

## Por quê

A Meta continua empurrando IA no WhatsApp Web: um botão fixo na barra lateral, uma conversa
promovida, diálogos de consentimento, sugestões, links e mais. Para muita gente isso não é um
recurso — é ruído, distração ou uma questão de privacidade.

O No AI Chats é o "botão de desligar" dessas superfícies:

- sem botões de IA na barra lateral;
- sem conversa da Meta AI / Muse na lista;
- sem o botão "Perguntar à Meta AI", item de menu ou popup promocional;
- sem uma conversa de IA tomando a tela por acidente;
- sem links de IA abrindo uma nova aba sem você perceber.

Tudo é reversível: pause a extensão e a interface original volta.

## Recursos

- **Barra lateral limpa** — remove as entradas Meta AI e Muse da barra de navegação do WhatsApp.
- **Lista de conversas limpa** — remove as linhas Meta AI e Muse conforme são renderizadas.
- **Reflow da lista** — linhas abaixo de uma conversa de IA oculta sobem usando a propriedade CSS
  `translate`, sem deixar buraco na lista (e sem brigar com o `transform` inline do React).
- **Tela vazia limpa** — remove o botão "Perguntar à Meta AI" / "Ask Meta AI".
- **Proteção de diálogos** — oculta o popup de consentimento/promoção da Meta AI.
- **Proteção de conversas** — se uma conversa de IA for aberta mesmo assim, o painel direito é
  substituído por um aviso local com ação acessível por teclado; o resto do WhatsApp (inclusive a
  lista) continua utilizável.
- **Configurações por superfície + allowlist** — página de opções para ligar/desligar barra/botões,
  lista de conversas, diálogos, links de IA e o aviso de conversa separadamente, além de uma allowlist
  para conversas reais chamadas "Muse" ou "Meta AI".
- **Tratamento de links** — links para `meta.ai`, `muse.ai`, `ai.meta.com` e `metaai.com` são
  ocultados na interface e neutralizados dentro de mensagens (o texto da mensagem é preservado).
- **Pausa em um clique** — desativar a extensão restaura imediatamente tudo o que estava oculto.
- **Contador no ícone** — contador opcional de itens tratados na barra de ferramentas.
- **Acessibilidade** — contraste WCAG AA nos dois temas, foco gerenciado no aviso, estatísticas
  anunciadas de forma atômica, switches de 24 px e reflow até 320 px.
- **Varredura eficiente** — chrome do app e links de conversa são varridos separadamente; apenas
  links novos ou alterados são reavaliados. Digitar em uma conversa longa não dispara uma varredura
  do documento inteiro.
- **Privacidade em primeiro lugar** — sem analytics, telemetria, código remoto ou permissões de host
  além de `https://web.whatsapp.com/*`. A única permissão solicitada é `storage`.
- **Dois motores, um código** — Manifest V3 para Firefox 140+ e Chromium 109+.
- **Interface em inglês e português do Brasil**.

## Escopo

A versão `0.1.1` mira **somente Meta AI e Muse no WhatsApp Web**. Ela não mexe em conversas normais,
no conteúdo das mensagens, em outros bots ou em outros produtos da Meta. Como a correspondência é
exata, um contato, grupo ou conversa chamado literalmente **Muse** ou **Meta AI** também será ocultado;
isso é intencional na linha 0.1.

| Plataforma          | Status               |
| ------------------- | -------------------- |
| WhatsApp Web        | ✅ Suportado (0.1.1) |
| Direct do Instagram | 🔜 Planejado         |
| Messenger           | 🔜 Planejado         |
| Telegram / outros   | 💭 Em avaliação      |

O código é organizado em adaptadores de plataforma, para adicionar outros apps de conversa sem
reescrever o motor. Veja [docs/architecture.md](docs/architecture.md).

## Instalar a partir do código

Requisitos: **Node.js 22.22+** (LTS 22 ou 24.15+/26) e npm.

```bash
git clone https://github.com/roalvesrj/no-ia-chats.git
cd no-ia-chats
npm install
npm run build
```

### Chromium (Chrome, Edge, Brave, Opera…)

1. Abra `chrome://extensions`.
2. Ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione `dist/chromium`.

### Firefox

1. Abra `about:debugging#/runtime/this-firefox`.
2. Clique em **Carregar add-on temporário…**.
3. Selecione `dist/firefox/manifest.json`.

Add-ons temporários somem quando o Firefox reinicia. Uma instalação permanente sem assinatura exige
Firefox Developer Edition/Nightly com `xpinstall.signatures.required` desativado, ou assinatura no
addons.mozilla.org (ainda não publicado).

### Pacotes

```bash
npm run package
```

Gera `dist/no-ia-chats-<versão>-chromium.zip` e `dist/no-ia-chats-<versão>-firefox.zip`, além das
pastas prontas para carregar.

## Uso

1. Abra [web.whatsapp.com](https://web.whatsapp.com/).
2. Clique no ícone do No AI Chats na barra de ferramentas.
3. Use a chave principal para pausar/restaurar a proteção; ajuste links de IA e o contador.
4. Abra **Configurações** no popup (ou a página de opções da extensão) para controlar cada superfície
   e gerenciar a allowlist (um título de conversa por linha; correspondência exata normalizada).
5. Se uma conversa de IA abrir de algum jeito, o painel direito mostra "conversa bloqueada". Escolha
   qualquer conversa na lista da esquerda para continuar.

Alterações na página de opções são salvas automaticamente (a allowlist tem botão de salvar) e valem
na hora para abas abertas do WhatsApp Web. Configurações antigas são migradas por merge com os
padrões; nada é descartado.

## Como funciona

O WhatsApp Web usa nomes de classe ofuscados, então a extensão se apoia em ganchos estáveis:
`aria-label`, `role`, `data-testid`, `id` e o título exato da linha de conversa. Esses ganchos estão
documentados em [docs/selectors.md](docs/selectors.md).

```text
DOM do WhatsApp
   │  MutationObserver (com debounce)
   ▼
content script ──► regras do adaptador ──► data-niac-hidden / data-niac-unlinked
                                                │
                                                ▼
                                      content.css oculta
```

- Nada é apagado da árvore React do WhatsApp. Os elementos são marcados e ocultados via CSS, o que
  torna a pausa instantânea e não destrutiva.
- Uma folha de estilo anti-flash (limitada a `html[data-niac-enabled]`) oculta os pontos de entrada
  conhecidos antes da primeira varredura de JavaScript.
- O content script roda em `document_start` e refaz a varredura em mudanças do DOM, navegação, foco
  da aba e redimensionamento. Mutações da lista de conversas, do chrome e dos links da conversa são
  roteadas separadamente, e os hrefs são cacheados para não reprocessar uma conversa longa a cada
  tecla.
- O aviso é DOM puro com estilos inline, então o CSS do WhatsApp não interfere. Ele recebe foco,
  carrega o próprio `lang` e oferece uma ação de teclado para ir à lista de conversas.

Mais detalhes: [docs/architecture.md](docs/architecture.md).

## Estrutura do projeto

```text
.
├── src/
│   ├── manifest.json          # manifest MV3 base (adaptado por alvo no build)
│   ├── background.js          # ligação do badge/storage
│   ├── background/badge.js    # controlador de badge testável
│   ├── content/
│   │   ├── content.js         # bootstrap do content script
│   │   ├── controller.js      # configurações, observer, mensagens
│   │   ├── engine.js          # varredura / marcação / reflow / allowlist
│   │   ├── overlay.js         # painel de conversa bloqueada
│   │   ├── constants.js       # nomes dos atributos data-*
│   │   ├── ai-names.js        # nomes, rótulos e domínios da Meta AI / Muse
│   │   ├── adapters/          # regras por plataforma (WhatsApp hoje)
│   │   └── content.css        # regras reversíveis de ocultação/reflow
│   ├── popup/                 # interface da barra (controlador testável + view)
│   ├── options/               # página de configurações (superfícies + allowlist)
│   ├── shared/browser.js      # camada de compatibilidade Firefox/Chromium
│   ├── _locales/              # en, pt_BR
│   └── icons/
├── test/                      # suíte node:test + jsdom e fixtures
├── test-support/              # fakes/builders compartilhados pelos testes
├── e2e/                       # suíte end-to-end Playwright
├── playwright.config.mjs      # configuração do runner Playwright
├── scripts/
│   ├── build.mjs              # esbuild + adaptação do manifest + zip
│   ├── check-dist.mjs         # invariantes de pacote/manifest
│   ├── bench.mjs              # benchmark sintético de varredura
│   ├── screenshots.mjs        # screenshots sanitizados da fixture mock
│   └── icons.py               # gerador de ícones dev-only (Pillow)
├── docs/                      # arquitetura, seletores, assets, docs de loja
└── .github/                   # CI, release, templates de issue
```

## Desenvolvimento

```bash
npm test             # testes unitários/integração (node:test + jsdom)
npm run test:coverage
npm run test:e2e     # E2E Playwright (builda o alvo Chromium)
npm run lint         # ESLint
npm run format       # Prettier
npm run build        # build dos dois alvos em dist/
npm run build:dev    # build sem minificar com sourcemaps inline (debug)
npm run package      # build + zip dos dois alvos (timestamps reproduzíveis)
npm run check:dist   # valida manifests, arquivos e zips
npm run bench        # benchmark sintético de varredura
npm run screenshots  # regenera docs/store/screenshots a partir da fixture mock
npm run verify       # lint + coverage + package + invariantes
```

Na primeira execução local do E2E, instale o Chromium do Playwright uma vez:
`npx playwright install chromium`. A suíte E2E carrega a extensão descompactada e serve uma fixture
parecida com o WhatsApp através de `web.whatsapp.com`; nunca toca em uma conta real.

O tooling Python é opcional e só serve para `scripts/icons.py` / Ruff:
`pip install -r requirements-dev.txt ruff` (os ícones gerados são commitados).

O workflow `.github/workflows/ci.yml` roda lint, cobertura, formatação, empacotamento, validação do
pacote, E2E Playwright, `web-ext lint` e `npm audit` em cada push e pull request.

### Modelo de branches

- `main` — linha de release/estável. Só recebe merges explicitamente autorizados.
- `develop` — branch de integração ativa. Abra pull requests contra `develop`.

## Contribuindo

Issues e pull requests são bem-vindos. Leia [CONTRIBUTING.md](CONTRIBUTING.md) e o
[Código de Conduta](CODE_OF_CONDUCT.md) antes.

Ao reportar um elemento de IA que escapou, inclua:

- navegador e versão;
- idioma do WhatsApp Web;
- `aria-label`, `role`, `data-testid` e um trecho do HTML (sem dados pessoais);
- screenshot com informações pessoais desfocadas.

Nunca publique números de telefone, conteúdo de mensagens ou QR codes em uma issue pública.

## Segurança

Reporte vulnerabilidades em privado pelos GitHub Security Advisories. Veja [SECURITY.md](SECURITY.md).

## Preparação para lojas

- [Política de privacidade](docs/store/privacy-policy.md) (EN/PT-BR) — sem coleta de dados, sem rede.
- [Texto da listagem e justificativa de permissões](docs/store/listing.md).
- [Screenshots sanitizados](docs/store/screenshots/) gerados de uma fixture mock local.
- [Checklist de release](docs/store/release-checklist.md).

Pacotes: `dist/no-ia-chats-<versão>-firefox.zip` (upload/assinatura no addons.mozilla.org) e
`dist/no-ia-chats-<versão>-chromium.zip` (Chrome Web Store).

## Roadmap

- [x] Adicionar suíte end-to-end com Playwright (extensão + fixture roteada do WhatsApp).
- [x] Refinar o reflow da lista quando uma linha oculta está no meio.
- [x] Página de opções com toggles por superfície e allowlist.
- [x] Preparar textos de loja, política de privacidade e checklist de release (`docs/store/`).
- [ ] Assinatura no Firefox + publicação no AMO.
- [ ] Publicação na Chrome Web Store.
- [ ] Adaptador para Direct do Instagram.
- [ ] Adaptador para Messenger.
- [ ] Mais testes com snapshots do DOM do WhatsApp.

## Aviso legal

O No AI Chats é um projeto open-source independente. **Não é afiliado, endossado ou patrocinado pela
Meta**. Meta AI, Muse, WhatsApp, Instagram, Messenger e Meta são marcas da Meta Platforms, Inc. ou
de suas afiliadas. Use por sua conta e risco; o WhatsApp Web muda com frequência e um seletor pode
quebrar.

## Licença

[Apache-2.0](LICENSE) © 2026 No AI Chats contributors.

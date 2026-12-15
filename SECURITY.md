# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| `0.1.x` | ✅        |
| `< 0.1` | ❌        |

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Use GitHub's private vulnerability
reporting:

<https://github.com/roalvesrj/no-ia-chats/security/advisories/new>

Include:

- affected version and browser;
- a description of the issue and its impact;
- reproduction steps or a minimal proof of concept;
- any relevant logs, with personal data redacted.

You can expect an initial acknowledgement within a few days. This is a volunteer project, so there is
no bug bounty and no guaranteed SLA.

## Scope

In scope:

- bypasses of the extension's hiding/neutralization logic that expose AI surfaces;
- injection or privilege escalation through the content script, popup or background script;
- unexpected network requests, telemetry or data collection;
- permission creep (new permissions without a documented reason);
- dependency or build-chain compromise.

Out of scope:

- WhatsApp Web itself, Meta AI or Muse vulnerabilities (report those to Meta);
- the fact that a determined user can disable the extension or edit the source;
- cosmetic selector breakage after a WhatsApp update (use a regular bug report);
- screenshots or logs containing your own personal data.

## Privacy model

No AI Chats:

- requests only the `storage` permission;
- runs only on `https://web.whatsapp.com/*`;
- makes no network requests;
- contains no analytics, telemetry, remote code or `eval`;
- stores only extension preferences (`enabled`, surface switches, `showBadge`) and the optional
  allowlist of chat titles the user typed, in browser extension storage. The allowlist is never sent
  to the developer or any third party.

If you observe anything that contradicts this, treat it as a security report.

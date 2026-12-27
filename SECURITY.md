# Security policy

## Report a vulnerability

Use [private vulnerability reporting](https://github.com/dpdpjs/dpdp.js/security/advisories/new) on GitHub. Do not open a public issue.

Include the affected package and version, the steps to reproduce the problem, and what an attacker gains. Use made-up data, never the personal data of real people.

Maintainers aim to answer within 5 working days and to agree a disclosure date with you. These are goals, not guarantees. You get credit in the advisory unless you ask us not to name you.

## Supported versions

Until 1.0, only the latest release gets security fixes.

## In scope

- Reading or changing another person's consent record
- Cross-site scripting through a notice, a purpose or a server response
- Cross-site request forgery against the consent API
- Consent that counts as granted without a server record
- Secrets or personal data in the browser files or in logs

The [threat model](docs/security/threat-model.md) lists known limits.

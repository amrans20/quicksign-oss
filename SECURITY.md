# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.2.x   | Yes       |
| < 1.2.0 | No        |

## Reporting a Vulnerability

If you discover a security vulnerability in QuickSign (such as authentication bypass, path traversal, SSRF, XSS, or PDF/file handling issues), please report it responsibly:

1. **Do not** open a public GitHub issue with exploit details.
2. Use GitHub's **Private Vulnerability Reporting** ("Report a vulnerability" under the Security tab) on this repository.
3. Include a clear description, affected file(s), and reproduction steps.

We aim to acknowledge reports within 72 hours and ship a patched release as quickly as possible.

## Deployment Security Checklist

- Always set a strong, unique `SESSION_SECRET` in `.env` before exposing QuickSign to the internet.
- If using the optional Cloudflare Worker reverse proxy, set a strong random `WORKER_SECRET` in both Cloudflare Worker Secrets and `.env`.
- Run QuickSign behind HTTPS (`NODE_ENV=production`) so session cookies are marked `Secure`.

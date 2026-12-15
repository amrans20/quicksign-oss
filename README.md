# QuickSign ✍️

![QuickSign — Parallel Multi-Party PDF Signing](assets/quicksign-hero.jpg)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![CI](https://github.com/amrans20/quicksign-oss/actions/workflows/ci.yml/badge.svg)](https://github.com/amrans20/quicksign-oss/actions/workflows/ci.yml)

**Self-hosted multi-party parallel PDF signer built with Node.js, Express, SQLite, and pure-JS `pdf-lib`.**

---

## Why QuickSign? (The Problem It Solves)

Imagine you need **3+ clients or teammates (A, B, and C)** to sign a single PDF document.

**Traditional serial signing breaks down fast:**
1. You send the PDF to **A**, wait for them to sign, then forward it to **B**.
2. If **B** is busy or unreachable, the entire approval chain stalls.
3. If you try to save time by sending A's copy straight to **C**, and **B** replies later, you end up with **two conflicting PDFs** — one signed by **A + B** and another signed by **A + C** — instead of a single finalized **A + B + C** document.

**QuickSign solves this cleanly:**
- **Parallel Signing (Default):** Upload the PDF once, optionally pick a target signature page (e.g., Page 12 of 15), and share **one link**. A, B, and C sign **simultaneously** in any order (no accounts required), see real-time occupied badges so they never overlap, and the host seals everyone's signatures into **one authoritative vector PDF** in a single click.
- **Sequential Signing (Optional Mode):** When strict approval order *is* legally or operationally required (e.g., Manager → Legal → Finance), toggle **Sequential Mode** for step-gated handoffs and automatic sealing once the final signer completes.

```mermaid
flowchart LR
    subgraph Serial["Traditional Serial Signing (Broken)"]
        direction LR
        S0["PDF"] --> SA["Signer A"]
        SA -->|"Wait..."| SB["Signer B (Unreachable)"]
        SA -->|"Skip to C"| SC["Signer C"]
        SB -.->|"Replies later"| F1["PDF #1: A + B"]
        SC -.-> F2["PDF #2: A + C (Forked!)"]
    end

    subgraph QuickSign["QuickSign Parallel Flow (1 Link)"]
        direction LR
        Q0["Upload PDF Once"] --> QLink["1 Shareable Link"]
        QLink --> QA["Signer A"]
        QLink --> QB["Signer B"]
        QLink --> QC["Signer C"]
        QA --> QSeal["1 Sealed Vector PDF (A + B + C)"]
        QB --> QSeal
        QC --> QSeal
    end
```

---

## Key Features

- **Parallel Multi-Party Signing:** Eliminate version forks and waiting bottlenecks — everyone signs the same live room from one shareable link.
- **Optional Sequential Mode:** Step-gated signing order with automatic next-signer email invites and auto-sealing when the final signer finishes.
- **1-Tap "Jump to Signature Page":** Built for long multi-page contracts and approval forms so mobile signers land directly on the signature block.
- **Collision-Free Live Ghost Badges:** Existing signatures appear as occupied markers in real time so signers never stamp over each other.
- **Pure JavaScript Vector Stamping:** Powered by `pdf-lib` with zero native OS dependencies (no ImageMagick, Ghostscript, or LibreOffice required).
- **Self-Hosted & Lightweight:** Runs on any Node.js 18+/20+ host with embedded SQLite (`better-sqlite3`).
- **Optional Zero-Domain HTTPS Hosting:** Includes supervisor scripts and an optional Cloudflare Worker + Quick Tunnel guide ([CLOUDFLARE_SETUP.md](CLOUDFLARE_SETUP.md)) for free HTTPS access without buying a domain or static IP.

---

## Quick Start

```bash
git clone https://github.com/amrans20/quicksign-oss.git
cd quicksign-oss
npm install
cp .env.example .env
npm start
```

Open `http://localhost:3000` in your browser.

---

## Configuration

Copy `.env.example` to `.env` and customize as needed:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `PORT` | No | HTTP listening port (default: `3000`) |
| `BASE_URL` | No | Public base URL for generated share links |
| `SESSION_SECRET` | Recommended | Secret key for signing host session cookies |
| `SUPPORT_EMAIL` | No | Support email displayed in UI templates |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | No | Optional SMTP credentials for password-reset OTP emails |
| `WORKER_URL` / `WORKER_SECRET` | No | Optional Cloudflare Worker reverse-proxy sync for VPS tunnel deployments |

---

## Running Tests

QuickSign ships with unit, API, auth, license, PDF stamping, and end-to-end tests powered by Node's built-in test runner (`node:test`):

```bash
npm test
```

---

## Self-Hosting on Ubuntu + Cloudflare Tunnel (Optional)

1. Install Node.js 20+ and `cloudflared` on your Linux host.
2. Clone the repository into `/opt/quicksign`, run `npm ci`, and create `.env` from `.env.example`.
3. Make the supervisor scripts executable:
   ```bash
   chmod +x /opt/quicksign/scripts/*.sh
   ```
4. Add a crontab watchdog (`crontab -e`):
   ```cron
   @reboot /bin/bash /opt/quicksign/scripts/quicksign_web_wrapper.sh >/dev/null 2>&1 &
   * * * * * /bin/bash /opt/quicksign/scripts/quicksign_web_monitor.sh >/dev/null 2>&1
   ```
5. Check the active public URL anytime:
   ```bash
   cat /opt/quicksign/web_app_url.txt
   ```

For a permanent branded subdomain via Cloudflare Workers KV, see [CLOUDFLARE_SETUP.md](CLOUDFLARE_SETUP.md).

---

## Project Structure

```text
quicksign-oss/
├── assets/                           # README visual assets
├── scripts/
│   ├── quicksign_web_wrapper.sh      # Node + Cloudflare Tunnel supervisor
│   ├── quicksign_web_monitor.sh      # Cron process health watchdog
│   └── generate_key.js               # CLI activation key generator
├── src/
│   ├── server.js                     # Express app & REST API routes
│   ├── config.js                     # Env loader & public URL resolver
│   ├── database.js                   # SQLite schema & data models
│   ├── authService.js                # Session auth & password recovery
│   ├── pdfService.js                 # pdf-lib vector coordinate stamping
│   └── public/                       # Host dashboard, signer viewer, signature pad
├── tests/                            # Unit, API, auth, PDF, and E2E tests
├── CLOUDFLARE_SETUP.md               # Optional Cloudflare Worker edge proxy guide
├── CONTRIBUTING.md                   # Contribution guidelines
├── SECURITY.md                       # Security policy & disclosure process
└── LICENSE                           # MIT License
```

---

## Contributing & Security

- Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
- To report a security vulnerability privately, see [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).

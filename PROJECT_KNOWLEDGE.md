# 📋 QuickSignPDF — System Architecture & Knowledge Base

> **Authoritative Technical Reference** for developers & AI agents.  
> **Repository:** `https://github.com/amrans20/quicksign-oss.git` | **Example Server Path:** `/opt/quicksign`  
> **Production URL:** `https://quicksign.example.workers.dev` (Cloudflare Worker Reverse Proxy ➔ Cloudflare Tunnel ➔ VPS)  
> **Supervisor:** `scripts/quicksign_web_wrapper.sh` (**NO PM2** — process self-heals when `node src/server.js` exits).

---

## 1. System Architecture & Core Workflows

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           1. MULTI-PARTY PARALLEL ROOM                           │
│ Host uploads PDF ➔ designated target page ➔ Single public link generated       │
│ Multiple signers open link simultaneously ➔ Place signatures in parallel       │
│ Host reviews live roster on /manage/:id ➔ Finalizes & seals vector PDF         │
├─────────────────────────────────────────────────────────────────────────────────┤
│                           2. SEQUENTIAL SIGNING ROOM                            │
│ Host configures ordered signers (Signer 1 ➔ Signer 2 ➔ Signer N)              │
│ Strict step gating: Signer K can only sign when Signer K-1 finishes            │
│ Automatic email dispatch cascades invite to next signer ➔ Auto-seals at end    │
├─────────────────────────────────────────────────────────────────────────────────┤
│                        3. DIRECT SELF-SIGN STUDIO (/self-sign)                  │
│ Ephemeral client-side multi-page signing ➔ 0 bytes retained on server disk     │
│ In-memory PDF buffer vector stamping via /api/self-sign/stamp ➔ Direct stream  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### High Concurrency & Edge Mechanics
- **Gzip Stream Compression:** Enabled on HTML, JSON API responses, and SVGs (`compression`).
- **Adaptive Polling:** Client throttles from 4s to 25s when browser tab is inactive (`visibilitychange`), stopped immediately on sealed documents.
- **Janitor Service:** Runs every 30 minutes. Free rooms purged after 72h (3 days); Pro rooms purged after 14 days. Expired rooms return `HTTP 410 Gone`.

### Cloudflare Infrastructure & Edge Topology
*(Complete dashboard setup, KV binding, and Worker code documented in [`CLOUDFLARE_SETUP.md`](CLOUDFLARE_SETUP.md))*.
- **2-Tier Architecture:** `cloudflared tunnel` on VPS creates an ephemeral `https://*.trycloudflare.com` tunnel; Cloudflare Worker (`https://quicksign.example.workers.dev`) reverse-proxies all traffic to it.
- **Automated Sync Webhook:** `quicksign_web_wrapper.sh` captures new tunnel URLs and POSTs to `https://quicksign.example.workers.dev/__update_tunnel` with `Bearer WORKER_SECRET`, saving the target to Cloudflare KV (`QUICKSIGN_KV`) and `web_app_url.txt` (`src/config.js` uses this as `BASE_URL`).
- **60-Second Edge Keep-Alive:** Daemon supervisor sends a heartbeat every 60s to keep Cloudflare V8 isolates warm worldwide, eliminating cold-start 502s.
- **Client IP Tracking (`cf-connecting-ip`):** `src/server.js` resolves real visitor IPs via `req.headers['cf-connecting-ip']` $\to$ `x-forwarded-for` $\to$ `socket.remoteAddress` for brute-force rate-limiting (10 failed attempts $\to$ 30-min lockout).
- **Edge Caching vs API Isolation:**
  - *Static Assets:* `Cache-Control: public, max-age=86400` (cached 24h at Cloudflare Edge and browser).
  - *Dynamic APIs (`/api/*`):* `Cache-Control: no-cache, no-store, must-revalidate` (zero stale state during live signing).

---

## 2. Feature-to-File Fast Router & Comprehensive File Map

### 🎯 Feature-to-File Fast Router
*When working on a specific feature, go directly to these files:*
- **Host Room Creation & Dropzone:** `src/public/index.html` ➔ `src/public/js/host.js` ➔ `POST /api/rooms` (`src/server.js`) ➔ `RoomModel` (`src/database.js`).
- **Host Room Management & Sealing:** `src/public/manage.html` ➔ `src/public/js/manage.js` ➔ `POST /api/rooms/:id/finalize` (`src/server.js` ➔ `src/pdfService.js`).
- **Signer Document Viewing & Stamping:** `src/public/sign.html` ➔ `src/public/js/viewer.js` + `src/public/js/signaturePad.js` ➔ `POST /api/rooms/:id/signatures` (`src/server.js`).
- **Direct Self-Signing (Ephemeral):** `src/public/self-sign.html` ➔ `src/public/js/selfSign.js` ➔ `POST /api/self-sign/stamp` (`src/server.js` ➔ `PdfService.stampPdfBuffer`).
- **Auth, Password Recovery & OTP:** `src/public/index.html` (#authModal) ➔ `src/public/js/host.js` ➔ `/api/auth/*` (`src/server.js` ➔ `src/authService.js` + `src/emailService.js` + `UserModel`).
- **Pro Licensing & Quotas:** `src/public/index.html` (#pricingModal) ➔ `src/licenseService.js` (`scripts/generate_key.js`).

---

### Backend Core (`src/`)

| File | Primary Responsibility | Dependencies / Imports | Produces / Exports / Side Effects |
| :--- | :--- | :--- | :--- |
| `src/server.js` | Express app entrypoint, REST routing, error handling, rate-limiting, and janitor timer. | `express`, `compression`, `cookie-parser`, `multer`, `src/config.js`, `src/database.js`, `src/pdfService.js`, `src/emailService.js`, `src/authService.js`, `src/licenseService.js` | Runs HTTP server on `PORT` (default 5000), exposes all `/api/*` and view routes, runs ephemeral cleanup routine. |
| `src/config.js` | Application constants, directory paths, and runtime URL discovery. | `path`, `url`, `dotenv` (manual loader) | Exports `PORT`, `DATA_DIR`, `UPLOADS_DIR`, `BASE_URL`, retention durations, rate limits. |
| `src/database.js` | SQLite connection (WAL mode), schema migrations, and atomic data access models. | `better-sqlite3`, `path`, `fs`, `src/config.js` | Exports SQLite models: `RoomModel`, `SignatureModel`, `UserModel`, `OtpModel`, `LicenseModel`. Creates/manages `data/quicksign.db`. |
| `src/pdfService.js` | Headless PDF vector manipulation, page counting, coordinate inversion, and signature stamping. | `pdf-lib`, `fs` | Exports `PdfService`: `getPageCount()`, `stampPdf(sourcePath, destPath, signatures)`, `stampPdfBuffer(buffer, signatures)`. Produces sealed vector PDFs. |
| `src/emailService.js` | Transactional email delivery via Gmail SMTP with 60-second cooldown rate-limiting. | `nodemailer`, `src/database.js` (`OtpModel`) | Exports `EmailService`: `sendOtpEmail(email, code, purpose)`, `sendRoomOtpEmail()`, `sendNextSignerEmail()`, `sendCompletionEmail()`. Dispatches HTML emails. |
| `src/authService.js` | Stateless session management, password hashing, and cookie issuance. | `bcryptjs`, `crypto`, `src/database.js` (`UserModel`) | Exports `AuthService`: `hashPassword()`, `comparePassword()`, `generateSessionToken()`, `verifySessionToken()`. Manages `qs_session` cookie. |
| `src/licenseService.js` | Pro subscription management, offline license key generation, and quota arithmetic. | `crypto`, `src/database.js` (`LicenseModel`, `UserModel`) | Exports `LicenseService`: `generateKey()`, `redeem()`, `isUserPro()`. Validates 30-day and 365-day stacking Pro licenses. |

---

### Frontend Views & Client Logic (`src/public/`)

| File | Role & Primary Features | External / Internal Deps | Key Elements & Interacted APIs |
| :--- | :--- | :--- | :--- |
| `index.html` | Marketing landing page, upload dropzone, direct self-sign CTA, host dashboard, pricing modal, WhatsApp FAB. | `style.css`, `host.js`, PDF.js CDN | `#pdfDropzone`, `#authModal`, `#forgotStep1-3`, `#roomsListContainer`, `#btnBuyProMailto`. |
| `manage.html` | Room host dashboard with 5-card Bento grid, sequential signer stepper roster, and 1-click finalize trigger. | `style.css`, `manage.js`, QRCode.js CDN | `#roomBentoGrid`, `#sequentialRoster`, `#btnFinalizeRoom`, `#shareLinkInput`. |
| `sign.html` | Signer document viewer with continuous canvas, 48px topbar, mobile zoom HUD, and placement chip overlay. | `style.css`, `viewer.css`, `signaturePad.js`, `viewer.js`, PDF.js CDN | `#pdfViewerContainer`, `#signatureChip`, `#btnConfirmPlacement`, `#zoomHud`, `#btnOpenSigModal`. |
| `self-sign.html` | Ephemeral client-side multi-page signing studio with clean ink locked signatures and direct download. | `style.css`, `viewer.css`, `signaturePad.js`, `selfSign.js`, PDF.js CDN | `#selfSignDropzone`, `#selfSignViewer`, `#btnSelfSignDownload`, `#btnLockPlacement`. |
| `css/style.css` | Global styling, design tokens, Bento grid, buttons, modals, WhatsApp FAB, auth wizard views, and touch targets ($\ge 44\text{px}$). | None (Pure CSS) | Semantic color tokens (`--primary`, `--bg-dark`), responsive breakpoints down to $320\text{px}$. |
| `css/viewer.css` | PDF viewer topbar (48px), signature chip drag handles, mobile placement action bar, and universal image containment. | None (Pure CSS) | `.viewer-layout`, `.active-placement-chip`, `.existing-signature-chip`, `.chip-handle`, `@media (max-width: 640px)`. |
| `js/host.js` | Dropzone drag & drop, client-side page detection, auth modal state machine (`setAuthModalState`), 3-step password recovery, room search. | `index.html`, `/api/rooms`, `/api/auth/*` | Controls `#authForm`, `#forgotStep1-3`, `#forgotOtpCode`, `#forgotResendCountdown`. |
| `js/manage.js` | Room polling, live signer list rendering, sequential stepper updates, QR code generation, document sealing trigger. | `manage.html`, `/api/rooms/:id`, `/api/rooms/:id/finalize` | Controls `#roomBentoGrid`, `#signersList`, `#btnFinalizeRoom`. |
| `js/signaturePad.js` | Signature creation modal: Draw (HTML5 canvas), Type (Cursive font), Upload (smart transparency), ink trimming (`trimCanvas`). | HTML5 Canvas, Google Font *Caveat* | Exports `initSignaturePad()`, generates cleaned PNG data URLs with intrinsic aspect ratios. |
| `js/viewer.js` | Multi-page PDF.js rasterization, zoom HUD (up to 300%), aspect-ratio placement formula, touch & mouse drag/scale handles. | `sign.html`, `PDF.js`, `/api/rooms/:id/signatures` | Controls `#signatureChip`, handles touch drag/scale, responsive button text spans. |
| `js/selfSign.js` | In-memory ephemeral multi-page signing engine, multi-signature placement array, declarative `renderPlacedSignatures()`. | `self-sign.html`, `PDF.js`, `/api/self-sign/stamp` | Option A clean ink rendering, multi-signature state, in-memory PDF download. |

---

### Scripts & Test Suites

| File | Purpose | Execution & Verification |
| :--- | :--- | :--- |
| `scripts/quicksign_web_wrapper.sh` | Production daemon supervisor on Ubuntu VPS. Manages Node.js and Cloudflare Tunnel via `flock`, auto-respawns on process exit, keeps Cloudflare edge warm. | Managed via crontab watchdog; logged to `~/ssh/quicksign_web_wrapper.log`. |
| `scripts/quicksign_web_monitor.sh` | Crontab watchdog checking process health every minute. | Crontab entry: `* * * * * /opt/quicksign/scripts/quicksign_web_monitor.sh`. |
| `scripts/generate_key.js` | CLI utility to generate cryptographically signed Pro license keys (`QS-PRO-365D-XXXX-YYYY`). | `node scripts/generate_key.js --days 365 --tier pro`. |
| `tests/api.test.js` | REST API room lifecycle, signature submissions, and finalization tests. | `node --test tests/api.test.js`. |
| `tests/auth.test.js` | User auth, session tokens, 10-attempt IP lockout, OTP gating, and in-modal 3-step password recovery. | `node --test tests/auth.test.js`. |
| `tests/pdfService.test.js` | Vector page counting, aspect-ratio containment math, and centered 2-line text stamping. | `node --test tests/pdfService.test.js`. |
| `tests/license.test.js` | Lifetime free room quota enforcement, license redemption, and 365-day stacking arithmetic. | `node --test tests/license.test.js`. |
| `tests/browserE2E.test.js` | 10 end-to-end integration tests (HTML DOM contracts, responsive CSS, Gzip headers, Option A clean ink, password recovery). | `node --test tests/browserE2E.test.js`. |

---

## 3. Mathematical Formulas & Vector Invariants

- **Aspect-Ratio Locked Placement (`viewer.js`, `selfSign.js`):** Prevents signature distortion across drag and scale handles:
  $$\text{pageAspect} = \frac{W_{\text{page}}}{H_{\text{page}}}, \quad \text{sigAspect} = \frac{W_{\text{sig}}}{H_{\text{sig}}} \implies \mathbf{\text{heightRatio} = \frac{\text{widthRatio} \times \text{pageAspect}}{\text{sigAspect}}}$$
- **PDF Coordinate Translation (`src/pdfService.js`):** Web origin is **top-left** $(0,0)$; PDF origin is **bottom-left** $(0,0)$:
  $$\mathbf{\text{boxTopPdf} = \text{pageHeight} - (\text{sig.y\_ratio} \times \text{pageHeight})}$$
  Fits image inside bounding box preserving aspect ratio: if (`imgAspect > boxAspect`) scale by width else scale by height; center with `(boxDim - drawDim)/2`. Signatures are never distorted.
- **Ink Auto-Cropping & Transparency (`signaturePad.js`):**
  - `trimCanvas` scans alpha channel for non-transparent bounding box $[x_{\min}, y_{\min}, x_{\max}, y_{\max}]$, adds 6px margin, crops empty space.
  - Smart Transparency: Calculates pixel luminance $\text{lum} = 0.299R + 0.587G + 0.114B$; values $> 220$ become transparent, anti-aliasing edges between $175$ and $220$.

---

## 4. SQLite Database Schema (`data/quicksign.db`)

*Configured in WAL mode (`PRAGMA journal_mode = WAL;`) with foreign keys enabled.*

| Table | Primary Key | Key Columns & Foreign Keys | Notes |
| :--- | :--- | :--- | :--- |
| `rooms` | `id TEXT` | `title`, `original_filename`, `file_path`, `target_page`, `total_pages`, `admin_key`, `is_finalized`, `host_user_id`, `expires_at`, `created_at` | Free: 72h / Pro: 14d expiration |
| `signatures` | `id TEXT` | `room_id (FK -> rooms.id ON DELETE CASCADE)`, `signer_name`, `signer_title`, `page`, `x_ratio`, `y_ratio`, `width_ratio`, `height_ratio`, `signature_data`, `show_name`, `created_at` | Normalized coordinates ($0.0 \le r \le 1.0$) |
| `users` | `id TEXT` | `email (UNIQUE)`, `password_hash`, `role`, `subscription_tier`, `free_rooms_used`, `expires_at`, `created_at`, `updated_at` | Tier: `'free'` or `'pro'` |
| `otp_tokens` | `id TEXT` | `user_id`, `email`, `otp_code`, `purpose ('room_creation'\|'reset_password')`, `expires_at`, `is_used`, `created_at` | Single-use, 10-minute validity |
| `licenses` | `id TEXT` | `key_code (UNIQUE)`, `duration_days`, `tier`, `is_redeemed`, `redeemed_by_user_id`, `redeemed_at`, `created_at` | Stacking duration arithmetic |

---

## 5. REST API Quick Reference

| Method | Endpoint | Description | Auth / Security |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/rooms` | Upload PDF and create signing room | Rate limited; Free accounts require OTP verification. |
| `GET` | `/api/rooms/:id` | Fetch room state & active signatures | Public (Polling throttled dynamically on client). |
| `POST` | `/api/rooms/:id/signatures` | Stamp signer signature onto room | Validates normalized coordinates ($0.0 \le \text{ratio} \le 1.0$). |
| `POST` | `/api/rooms/:id/finalize` | Finalize and seal vector PDF | Admin key protected (`?key=adm_xxx`). |
| `GET` | `/api/rooms/:id/download` | Download sealed vector PDF | Available after room is finalized. |
| `POST` | `/api/self-sign/stamp` | In-memory ephemeral multi-page stamp | Stateless; streams PDF buffer directly with zero disk storage. |
| `POST` | `/api/auth/register` | Register new account | Password hashed with bcrypt (10 rounds). |
| `POST` | `/api/auth/login` | Sign in with email & password | 10 failed attempts triggers 30-min IP lockout (`HTTP 429`). |
| `POST` | `/api/auth/forgot-password` | Request 6-digit password reset code | Anti-enumeration response; 60s cooldown per email. |
| `POST` | `/api/auth/reset-password` | Reset password using OTP & auto-login | Atomically invalidates OTP, updates password, sets `qs_session`. |
| `POST` | `/api/licenses/redeem` | Redeem Pro 30-day or 365-day key | Stacks duration onto user `expires_at`. |

---

## 6. Production Operations (Ubuntu VPS)

```bash
# Update and reload production server
cd /opt/quicksign && git pull origin main && (pkill -f "node src/server.js" || true) && tail -f ~/ssh/quicksign_web_wrapper.log

# Verify test suite (all 25 tests must pass)
npm test
```

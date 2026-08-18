# 📋 QuickSignPDF — Complete Project Knowledge & Architecture Guide (`v1.1.0`)

> **Primary Audience:** AI Agents & Developers working on this codebase in future sessions.  
> **Repository Name:** `QuickSignPDF` (`onlinesignature`)  
> **Current Version:** `v1.1.0` (Git Tags: `v1.0.10`, `v1.1.0`, Branch: `main`, `release/v1.1.0`)  
> **Local Workspace:** `d:\Downloads\chrome\sidehustle\onlinesignature`  
> **Target Ubuntu Server:** `/opt/quicksign`  
> **Daemon Supervisor:** `scripts/quicksign_web_wrapper.sh` (Log: `~/ssh/quicksign_web_wrapper.log`)  
> **Process Manager Notice:** **DO NOT USE PM2.** Node is auto-respawned by the shell wrapper daemon.  
> **Founder / Support:** `support@example.com` | WhatsApp: ``

---

## 1. Project Overview & Core Mission

**QuickSignPDF** is a lightweight, zero-maintenance, self-hosted web application designed to eliminate serial signature bottlenecks on multi-page PDF documents (e.g. 10–30+ pages).

- **The Problem:** Traditional signing tools either require expensive enterprise subscriptions, mandatory account creation for all signers, or serial email routing where Signer 2 must wait for Signer 1 to complete before receiving the document.
- **The QuickSignPDF Solution:**
  1. Host uploads a multi-page PDF and optionally designates a target signature page (or leaves blank to start at Page 1).
  2. A **single public share link** is generated.
  3. Multiple signers can sign the document **in parallel at the exact same time** from mobile or desktop browsers with zero mandatory logins.
  4. Signers can use **3-slot signature presets** (`Slot 1`, `Slot 2`, `Slot 3`) to sign multiple pages continuously without page reloads.
  5. Direct Self-Signing Studio (`/self-sign`) for 1-click in-memory signature stamping with 0 bytes retained on disk.
  6. Floating WhatsApp FAB (`https://example.com`) on marketing/management pages for instant customer support.
  7. High Concurrency Engine: Express Gzip compression, Cloudflare Edge Caching headers (`Cache-Control: public, max-age=86400`), and Page Visibility adaptive polling.
  8. 100% free permanent HTTPS domain via **Cloudflare Worker Reverse Proxy** (`https://quicksign.example.workers.dev`) backed by ephemeral Cloudflare Quick Tunnels.

---

## 2. Tech Stack & Dependencies

| Layer | Technology | Key Details |
| :--- | :--- | :--- |
| **Backend Runtime** | Node.js (ESM Modules, Node v18+) | `src/server.js` handling REST APIs, static assets, dynamic URL resolution, Gzip compression (`compression`), and edge caching headers. |
| **Database** | SQLite via `better-sqlite3` | `src/database.js` configured in WAL mode (`PRAGMA journal_mode = WAL;`) for high-concurrency parallel writes with automatic schema migration. |
| **PDF Manipulation** | `pdf-lib` (v1.17.1) | Headless vector parsing, page counting, coordinate inversion, and PNG stamping. Zero OS-level binary dependencies (no ImageMagick, no Ghostscript). |
| **Client PDF Engine** | PDF.js (v3.11.174 via CDN) | Multi-page continuous canvas rendering with coordinate overlay layers. |
| **Signature Capture** | HTML5 Canvas + Offscreen Rasterizer | `src/public/js/signaturePad.js` supporting Draw, Type (Cursive *Caveat*), and Image File Upload (PNG/JPG/WEBP) with smart background removal and auto-trimming. |
| **DevOps / Daemon** | Bash + `flock` + `cloudflared` | `scripts/quicksign_web_wrapper.sh` managing Node.js and Cloudflare Tunnel lifecycle with auto-healing. |

---

## 3. Repository File Map

```
onlinesignature/
├── package.json                   # Dependencies (express, pdf-lib, better-sqlite3, multer, uuid)
├── PROJECT_KNOWLEDGE.md           # Master documentation & AI handover guide (this file)
├── README.md                      # Human-facing overview and deployment instructions
├── data/
│   └── quicksign.db               # SQLite database file (WAL mode)
├── src/
│   ├── server.js                  # Express application & REST API routes
│   ├── config.js                  # Ports, directories, dynamic base URL resolution
│   ├── database.js                # SQLite models (RoomModel, SignatureModel) & migrations
│   ├── pdfService.js              # Headless PDF page count, vector aspect stamping & sealing
│   └── public/
│       ├── index.html             # Host landing page (drag & drop upload, target page picker)
│       ├── sign.html              # Signer viewer (PDF overlay, 3-tab creation modal, placement chip)
│       ├── manage.html            # Host admin panel (live roster, seal & download)
│       ├── css/
│       │   ├── style.css          # Landing & management UI styling, design tokens
│       │   └── viewer.css         # PDF viewer, chip handles, dropzone, action bar
│       └── js/
│           ├── host.js            # Upload progress, target page validation, room creation
│           ├── viewer.js          # Multi-page PDF.js viewer, placement chip, gesture scaling
│           ├── signaturePad.js    # 3-tab creation modal, canvas draw, type, upload & auto-crop
│           └── manage.js          # Admin dashboard polling & PDF finalize trigger
├── scripts/
│   ├── quicksign_web_wrapper.sh   # Background supervisor daemon (Node + Cloudflare Tunnel)
│   ├── quicksign_web_monitor.sh   # Crontab watchdog monitor
│   └── setup_service.sh           # Systemd installation script
├── tasks/
│   ├── plan.md                    # Implementation plans
│   └── todo.md                    # Task checklists
└── tests/
    ├── api.test.js                # Core room creation & signature API tests
    ├── pdfService.test.js         # PDF page counting & aspect-ratio vector stamping accuracy tests
    └── browserE2E.test.js         # Full end-to-end integration & HTML asset tests
```

---

## 4. Key Invariants & Mathematical Formulas

### A. Aspect-Ratio Locked Placement Formula
To ensure the placement box on the browser screen matches the exact physical aspect ratio of the signature graphic without distortion:
$$\text{pageAspect} = \frac{W_{page}}{H_{page}}$$
$$\text{sigAspect} = \frac{W_{sig}}{H_{sig}}$$
$$\mathbf{\text{heightRatio} = \frac{\text{widthRatio} \times \text{pageAspect}}{\text{sigAspect}}}$$

*This formula is strictly enforced across initial placement, corner drag handles, 2-finger mobile pinch zoom, and 1-tap scaling controls in [`viewer.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/js/viewer.js).*

### B. PDF Coordinate Translation & Aspect-Ratio Containment
- Web coordinates: Origin $(0,0)$ is **top-left**.
- PDF coordinates: Origin $(0,0)$ is **bottom-left**.
- Formula in [`src/pdfService.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/pdfService.js):
  $$\text{boxWidth} = \text{sig.width\_ratio} \times \text{pageWidth}$$
  $$\text{boxHeight} = \text{sig.height\_ratio} \times \text{pageHeight}$$
  $$\text{boxX} = \text{sig.x\_ratio} \times \text{pageWidth}$$
  $$\text{boxTopPdf} = \text{pageHeight} - (\text{sig.y\_ratio} \times \text{pageHeight})$$

To guarantee that the signature image is **never stretched or distorted**, `PdfService` fits the graphic inside the bounding box preserving `imgAspect`:
```javascript
const boxAspect = boxWidth / boxHeight;
let drawWidth = boxWidth;
let drawHeight = boxHeight;

if (imgAspect > boxAspect) {
  drawWidth = boxWidth;
  drawHeight = boxWidth / imgAspect;
} else {
  drawHeight = boxHeight;
  drawWidth = boxHeight * imgAspect;
}

const offsetX = (boxWidth - drawWidth) / 2;
const offsetY = (boxHeight - drawHeight) / 2;

page.drawImage(pngImage, {
  x: Math.max(0, boxX + offsetX),
  y: Math.max(0, (boxTopPdf - boxHeight) + offsetY),
  width: drawWidth,
  height: drawHeight
});
```

### C. Ink Bounding Box Auto-Cropping (`trimCanvas`)
In [`src/public/js/signaturePad.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/js/signaturePad.js):
- Scans canvas alpha pixels to determine $[x_{\min}, y_{\min}, x_{\max}, y_{\max}]$.
- Crops with a 6px margin and calculates the intrinsic `aspectRatio`.
- Eliminates empty transparent padding so the browser chip boundary matches the exact physical ink bounds.

### D. Smart Background Transparency Filter (Upload Mode)
When a user uploads a paper photo/scan (JPG), `processUploadedImage` analyzes luminance:
$$\text{lum} = 0.299R + 0.587G + 0.114B$$
- $\text{lum} > 220 \implies \text{alpha} = 0$ (transparent).
- $\text{lum} \in [175, 220] \implies$ Anti-aliased alpha feathering.
- $\text{lum} \le 175 \implies$ Pure opaque ink preserved.

---

## 5. Database Schema (`quicksign.db`)

```sql
CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  target_page INTEGER,
  total_pages INTEGER NOT NULL DEFAULT 1,
  admin_key TEXT NOT NULL,
  is_finalized INTEGER NOT NULL DEFAULT 0,
  host_user_id TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS signatures (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  signer_name TEXT,
  signer_title TEXT,
  page INTEGER NOT NULL,
  x_ratio REAL NOT NULL,
  y_ratio REAL NOT NULL,
  width_ratio REAL NOT NULL,
  height_ratio REAL NOT NULL,
  signature_data TEXT NOT NULL,
  show_name INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY(room_id) REFERENCES rooms(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_signatures_room_id ON signatures(room_id);
```

---

## 6. REST API Contract Reference

| Method | Route | Description | Request / Body | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/config` | Public base URL discovery | None | `{ baseUrl, port }` |
| `POST` | `/api/rooms` | Create signing room | `multipart/form-data`: `pdf`, `title`, `targetPage` | `{ success, roomId, targetPage, totalPages, adminKey, shareUrl, manageUrl }` |
| `GET` | `/api/rooms/:id` | Room state & signatures | None | `{ id, title, totalPages, isFinalized, signatures: [...] }` |
| `POST` | `/api/rooms/:id/signatures` | Submit signer signature | `{ signerName, signerTitle, page, xRatio, yRatio, widthRatio, heightRatio, showName, signatureData }` | `{ success: true, signature: {...} }` |
| `GET` | `/api/rooms/:id/pdf` | Stream raw source PDF | None | PDF binary stream |
| `POST` | `/api/rooms/:id/finalize` | Seal document | `{ key: "adm_xxx" }` | `{ success: true, downloadUrl }` |
| `GET` | `/api/rooms/:id/download` | Download sealed PDF | None | PDF binary attachment |
| `POST` | `/api/auth/send-room-otp` | Send Free room email OTP | Session cookie | `{ success: true, message }` |

---

## 7. Version 1.0.2 Architecture & Security Features

### A. Cloudflare-Aware 30-Minute IP Lockout for Failed Logins
- **Mechanism:** Inspects `cf-connecting-ip` -> `x-forwarded-for` -> `socket.remoteAddress`.
- **Threshold:** 10 consecutive failed login attempts locks the client IP for 30 minutes with `HTTP 429 Too Many Requests`.
- **Reset:** A single successful login immediately clears the failed attempt counter.

### B. Mobile Signer PDF Zoom & Horizontal Pan
- **Viewport Scalability:** `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes">` enabled.
- **Floating Zoom HUD:** Signers on mobile can zoom in/out (`[-] 100% [+] [Fit] [Width]`) up to 300% to comfortably inspect wide landscape reports and fine print.
- **High-DPI / Retina Canvas Double-Buffering & $2.5\times$ Resolution Floor:** Internal canvas raster buffers are guaranteed a minimum $2.5\times$ resolution floor (`minRenderScale = 2.5`) with GPU subpixel anti-aliasing (`image-rendering: auto`), completely eliminating blur, pixelation, and blocky staircases on small terminal fonts and embedded screenshots.
- **1-Tap Fit Width:** Mobile users can toggle between bird's-eye slide view (`Fit Page`) and full-width reading size (`Fit Width`) with horizontal touch scrolling (`overflow-x: auto; -webkit-overflow-scrolling: touch;`).
- **Normalized Vector Coordinates:** Dragging, placing, and resizing signatures maintains exact mathematical aspect ratio and percentage positioning across all zoom scales.

### C. Clean Ink Rendering for Locked Signatures
- Submitted and locked signatures display seamlessly on the document without dotted borders or backgrounds (`border: none; background: transparent;`), mimicking authentic printed ink.

### D. Free Starter Room Email OTP Verification Gate
- **Free Accounts:** Must verify their email via a 6-digit OTP code before activating their 1 lifetime free starter room.
- **Pro Accounts:** Bypass OTP verification completely when creating rooms.
- **Zero-Friction for Signers:** Document signers (User B) remain 100% login-free and OTP-free.

### E. Zero-Dependency `.env` Loader
- Automatically parses `ROOT_DIR/.env` on server startup into `process.env`.
- `.env` and `*.env` are excluded from git via `.gitignore`.

### F. Concierge Pro Licensing Model ($5/mo, $20/yr) & Founder Support (`v1.0.3`)
- **Pricing Strategy:** Transparent dual pricing ($5 / 30-Day Pass vs. $20 / Annual Pro with 66% discount at $1.67/mo).
- **Manual Concierge Flow:** Zero-API, zero-overhead manual payment workflow. Users click 1-tap smart `mailto:` links pre-populated with their account email and desired plan to contact `support@example.com` for payments via PayPal Personal, Bank Transfer, or e-Wallets.
- **Offline Key Generation:** Admin fulfills orders using `node scripts/generate_key.js --days 365 --tier pro` (or `--days 30`). Keys (`QS-PRO-365D-XXXX-YYYY`) are redeemed in 1 click under My Account.
- **Signer Upsell & Support Touchpoints:** Viral upsell dialog on `sign.html` for signers (User B) converting to Pro hosts, quota exhaustion upgrade prompt on `index.html`, and global support badges (`support@example.com`) across navigation and footers.

---

## 8. Signature Creation Modes in Modal

1. **Draw Mode (`#drawSection`):** High-DPI HTML5 canvas drawing with color selection (`#1e3a8a` Navy, `#0f172a` Slate).
2. **Type Mode (`#typeSection`):** Cursive script rendering using Google Font *Caveat* with live preview.
3. **Upload Image Mode (`#uploadSection`):** Supports PNG, JPG, JPEG, WEBP up to 10MB with drag & drop, file picker, live checkerboard transparency preview, and optional "Remove White Background" toggle.
4. **Saved Signature Mode (`#savedSection`):** Logged-in users can stamp their saved signature with 1 click across any document.

---

## 9. Automated Testing & Verification

Run the built-in Node test suite:
```bash
npm test
# Equivalent to: node --test tests/*.test.js
```

All 5 core suites must pass (100% success rate):
- `tests/api.test.js`: Core lifecycle (Room creation, signatures, finalization).
- `tests/auth.test.js`: Registration, login, session validation, 10-attempt IP rate limiter, and room OTP endpoint.
- `tests/pdfService.test.js`: Headless vector page counting, aspect-ratio containment.
- `tests/license.test.js`: 1 Lifetime free quota, OTP gating, and Pro key redemption.
- `tests/browserE2E.test.js`: Landing page, mobile zoom HUD, 4-tab signer modal, admin panel, parallel signing.

---

## 10. Ubuntu Server Deployment & Management

- **Target Path on Server:** `/opt/quicksign`
- **Supervisor Daemon:** `scripts/quicksign_web_wrapper.sh`
- **Daemon Log File:** `~/ssh/quicksign_web_wrapper.log`
- **Public URL Log:** `/opt/quicksign/web_app_url.txt`
- **Process Manager Notice:** **DO NOT USE PM2.** The system relies on the shell wrapper daemon with `flock` and auto-respawn upon process death.

### Standard Production Deployment (One-Liner):
```bash
cd /opt/quicksign && git pull origin main && pkill -f "node src/server.js" && tail -f ~/ssh/quicksign_web_wrapper.log
```

### Instant Rollback (One-Liner):
```bash
cd /opt/quicksign && git checkout v1.0.10 && pkill -f "node src/server.js" && tail -f ~/ssh/quicksign_web_wrapper.log
```

### Setting up Gmail SMTP in `.env`:
Create `/opt/quicksign/.env`:
```ini
GMAIL_USER=your_email@gmail.com
GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
```

---
*This document serves as the authoritative context for any future AI agent or human engineer maintaining or extending QuickSign.*

# Spec: Parallel Multi-Party PDF Signer ("QuickSign")

## Objective
Build a lightweight, self-hosted web application for Ubuntu servers that allows a document host to upload a multi-page PDF (e.g., 10–30+ pages) and generate a single shareable link. Multiple signers can open the link in parallel, jump directly to the target signature page (e.g., page 12 of 13), draw/type their signature, place their signature chip on the page, and submit. The host can then seal and export the finalized vector PDF with all signatures stamped cleanly in place.

The system natively supports **Cloudflare Quick Tunnels (`*.trycloudflare.com`)** via automated bash wrapper & cron monitors, requiring **zero rented domains**, zero DNS configuration, and zero manual SSL certificates.

---

## Assumptions
1. **Zero Domain / Zero Setup Cost:** Runs seamlessly via free Cloudflare Quick Tunnels (`cloudflared`) or custom domain if provided.
2. **Dynamic Public URL Resolution:** The backend automatically reads `web_app_url.txt` (written by the Cloudflare wrapper) or request host headers so all generated links stay valid across tunnel refreshes.
3. **No User Accounts for Signers:** Signers only need the room link; no sign-in, login, or password wall required.
4. **Visual/Casual Stamp Tier:** Signatures are high-resolution vector/canvas visual stamps + timestamp/name audit chips (no paid PKI eIDAS hardware cryptographic keys required).
5. **Ubuntu Server Deployment:** Single Node.js server (LTS) running on local port `3000`, supervised by background bash wrapper (`quicksign_web_wrapper.sh`) and cron monitor.
6. **Asynchronous Parallel Signing:** Signers do not need to wait for each other. Signatures are saved as page coordinate records in SQLite, preventing race conditions or document locking.

---

## Tech Stack
* **Runtime & Backend:** Node.js (v18+) with Express.js
* **PDF Engine (Server-Side):** `pdf-lib` (pure JavaScript vector PDF manipulation, zero OS binaries required)
* **Frontend:** Vanilla HTML5 / Modern CSS (Vanilla CSS design system) + Client-side `PDF.js` (Mozilla)
* **Storage:** Embedded SQLite (via `better-sqlite3` or `sqlite3`) with file uploads in `uploads/`
* **Tunnel & Network:** Cloudflare Quick Tunnel (`cloudflared`) with dynamic URL auto-detection via `web_app_url.txt`
* **Supervision:** Bash wrapper (`quicksign_web_wrapper.sh`) + cron monitor (`quicksign_web_monitor.sh`)

---

## Commands
```bash
# Install dependencies
npm install

# Start development server with auto-reload
npm run dev

# Start production server on Ubuntu
npm start

# Run automated tests
npm test

# Run Cloudflare tunnel wrapper in background
bash scripts/quicksign_web_wrapper.sh &
```

---

## Project Structure
```text
onlinesignature/
├── docs/
│   └── SPEC.md                       # This specification
├── tasks/
│   ├── plan.md                       # High-level architecture & phase plan
│   └── todo.md                       # Actionable atomic tasks checklist
├── scripts/
│   ├── quicksign_web_wrapper.sh      # Background Node + Cloudflare tunnel manager
│   └── quicksign_web_monitor.sh      # Cron liveness supervisor
├── src/
│   ├── server.js                     # Express app entry & API routes
│   ├── database.js                   # SQLite schema & queries (rooms, signatures)
│   ├── pdfService.js                 # pdf-lib stamp, merge, and export logic
│   └── public/
│       ├── index.html                # Host landing page (Upload PDF, create room)
│       ├── manage.html               # Host management dashboard (live list, seal PDF)
│       ├── sign.html                 # Signer collaborative view (PDF.js viewer & signature placement)
│       ├── css/
│       │   ├── style.css             # Core design tokens, layout & responsive styling
│       │   └── viewer.css            # PDF canvas viewer & draggable signature chips
│       └── js/
│           ├── api.js                # Fetch wrappers & dynamic base URL resolver
│           ├── host.js               # Host room creation script
│           ├── manage.js             # Host management script
│           ├── viewer.js             # PDF.js virtualized page renderer + quick-jump
│           └── signaturePad.js       # High-DPI canvas signature pad & placer
├── uploads/                          # Uploaded source PDFs & generated signed PDFs
├── tests/
│   ├── pdfService.test.js            # Verification of pdf-lib coordinate placement
│   └── api.test.js                   # Room creation and signature submission tests
├── package.json
└── README.md
```

---

## Core User Flows & Architecture

### 1. Tunnel Auto-Detection & Host Room Creation Flow
1. Server starts and detects public URL from `web_app_url.txt` or `BASE_URL` env variable.
2. Host visits `/` -> Uploads `document.pdf`.
3. Host selects default signature page (e.g., Page 12) or allows freeform on all pages.
4. Server saves the PDF to `uploads/<roomId>/source.pdf` and returns:
   * **Shareable Signer Link:** `https://xxxx.trycloudflare.com/sign/<roomId>`
   * **Admin Key / Host Management URL:** `https://xxxx.trycloudflare.com/manage/<roomId>?key=<adminKey>`

### 2. Signer Experience Flow
1. Signer opens `/sign/<roomId>` on desktop or mobile.
2. The viewer initializes with PDF.js:
   * Displays a sticky top/bottom navigation bar with **"🚀 Jump to Signature Page (Page 12)"** button.
   * Only renders visible pages to prevent browser memory lag on 20+ page documents.
3. Signer clicks **"Sign Here"**:
   * Opens high-DPI signature drawing modal (Draw with touch/mouse or Type cursive name).
   * Generates a transparent PNG data URL.
4. Signer taps or drags the signature chip onto the desired location on Page 12.
5. Signer enters their Name/Title and clicks **"Submit Signature"**.
6. Server records the entry in SQLite:
   ```json
   {
     "id": "sig_abc123",
     "roomId": "room_xyz",
     "signerName": "Alice Johnson",
     "page": 12,
     "xRatio": 0.45,
     "yRatio": 0.72,
     "widthRatio": 0.22,
     "heightRatio": 0.08,
     "signatureData": "data:image/png;base64,...",
     "timestamp": "2026-08-15T08:45:00Z"
   }
   ```

### 3. Finalization & PDF Sealing Flow
1. Host clicks **"Finalize & Export PDF"** on the admin management dashboard.
2. `pdfService.js` reads `source.pdf` using `pdf-lib`:
   * Iterates through all submitted signatures.
   * Converts normalized `(xRatio, yRatio, widthRatio, heightRatio)` to exact PDF point coordinates for the target page dimensions.
   * Embeds high-res PNG image into the PDF vector layer.
3. Exports `uploads/<roomId>/final_signed.pdf` and triggers download for the host.

---

## Testing & Verification Strategy
1. **PDF Coordinates Accuracy Test:** Verify that a stamp placed at 50% X, 50% Y renders at exact center in standard A4, Letter, and Legal sized PDFs.
2. **Multi-Signature Concurrency Test:** Simulate 5 concurrent POST requests adding signatures simultaneously to ensure zero database locking or lost updates.
3. **Mobile Viewport Test:** Validate touch events on signature pad (smooth line rendering on iOS/Android).
4. **Tunnel Link Resolution Test:** Validate that `/api/config` accurately returns the live URL from `web_app_url.txt`.

---

## Boundaries & Rules
* **Always:**
  * Use normalized percentage coordinates `(0.0 to 1.0)` on client-side so signature positions remain accurate regardless of screen resolution or client zoom levels.
  * Lock submitted signatures so regular signers cannot delete others' signatures.
  * Gracefully handle tunnel restarts without corrupting stored room/signature data.
* **Ask First:**
  * Before adding paid cloud dependencies (keep everything 100% self-hosted on Ubuntu).
* **Never:**
  * Never block signing if another user has the document open (strict parallel, non-locking architecture).
  * Never execute unvetted client-side JavaScript or store unvalidated file types in `uploads/`.

---

## Success Criteria
- [ ] A 20-page PDF can be uploaded in < 2 seconds on an Ubuntu server.
- [ ] Signer on mobile or desktop can jump directly to Page 12 and stamp their signature in under 15 seconds.
- [ ] 5+ people can sign simultaneously on the same link without errors.
- [ ] System runs 24/7 on Ubuntu with zero domain costs via Cloudflare Tunnel supervisor script.
- [ ] Final exported PDF is crisp, vector-accurate, and opens seamlessly in Adobe Acrobat / browser PDF viewers.

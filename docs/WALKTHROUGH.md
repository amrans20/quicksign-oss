# QuickSign - Execution & Deployment Walkthrough

## Summary of Accomplishments
We have built **QuickSign**, a lightweight, self-hosted web application that allows multiple signers to sign a multi-page PDF in parallel via a single link. It natively supports **Cloudflare Quick Tunnels** without requiring any paid domains or manual SSL configuration.

---

## 🛠️ Architecture & Components Built

1. **Pure JavaScript PDF Vector Engine (`src/pdfService.js`)**
   * Uses `pdf-lib` to read multi-page PDFs and translate client normalized percentages `(xRatio, yRatio, widthRatio, heightRatio)` into native PDF point coordinates.
   * Embeds high-DPI transparent PNG signatures directly into the PDF vector layer without converting pages to blurry raster images.

2. **SQLite Database & Dynamic URL Layer (`src/database.js`, `src/config.js`, `src/server.js`)**
   * High-performance WAL-mode SQLite database for `rooms` and `signatures`.
   * Automatically monitors `web_app_url.txt` written by the Cloudflare wrapper so generated share links are always active and live.

3. **Host Dashboard (`src/public/index.html`, `src/public/manage.html`)**
   * Drag-and-drop PDF upload with instant client-side page detection.
   * Target signature page selector (e.g. Page 12 of 13).
   * 1-Click share link copy + live roster of signers.
   * 1-Click **"Finalize & Download Sealed PDF"** button.

4. **Collaborative Signer View (`src/public/sign.html`, `src/public/js/viewer.js`, `src/public/js/signaturePad.js`)**
   * Mozilla `PDF.js` virtual page renderer for smooth mobile scrolling on large documents.
   * **"🚀 Jump to Signature Page [Page 12]"** sticky shortcut button.
   * High-DPI signature drawing canvas (finger / stylus / mouse) + cursive name generator.
   * Interactive draggable/tappable placement directly on the target document page.
   * Real-time ghost badges showing other signers' signatures to avoid collisions.

5. **Ubuntu Cloudflare Tunnel Supervisor Scripts (`scripts/quicksign_web_wrapper.sh`, `scripts/quicksign_web_monitor.sh`)**
   * Adapted from your proven standard production standard with `flock`, lock-file descriptor safety (`9>&-`), automated Node.js + `cloudflared` tunnel launch, URL extraction, and cron monitoring.

---

## 🧪 Test Verification
Automated test suite (`npm test`) executed and verified:
* `PdfService: page count and signature stamping accuracy`: **PASS**
* `End-to-End Core Lifecycle: Room creation, signature submission, finalization`: **PASS**

---

## 🚀 Step-by-Step Ubuntu Deployment Guide

### 1. Copy Files to Ubuntu Server
```bash
mkdir -p /opt/quicksign
# Copy project folder to /opt/quicksign
```

### 2. Install Dependencies
```bash
cd /opt/quicksign
npm install
```

### 3. Ensure `cloudflared` is Installed
```bash
# Check if installed:
cloudflared --version

# If not installed:
curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared.deb
rm cloudflared.deb
```

### 4. Make Scripts Executable
```bash
chmod +x /opt/quicksign/scripts/*.sh
```

### 5. Setup Crontab
```bash
crontab -e
```
Add:
```bash
@reboot /bin/bash /opt/quicksign/scripts/quicksign_web_wrapper.sh >/dev/null 2>&1 &
* * * * * /bin/bash /opt/quicksign/scripts/quicksign_web_monitor.sh >/dev/null 2>&1
```

### 6. Run Wrapper Immediately
```bash
/bin/bash /opt/quicksign/scripts/quicksign_web_wrapper.sh >/dev/null 2>&1 &
```

Check your generated public link:
```bash
cat /opt/quicksign/web_app_url.txt
```

# QuickSign Release & Launch Runbook 🚀

**Release Version:** `v1.0.0`  
**Deployment Target:** Self-Hosted Ubuntu Server (Internet Access + Cloudflare Quick Tunnel)  
**Status:** **READY TO SHIP**

---

## 1. Pre-Launch Gate Checklist

### Code Quality & Correctness
- [x] All automated unit & integration test suites passing (`npm test` $\rightarrow$ 100% green).
- [x] Vector coordinate translation tested across multi-page PDFs.
- [x] High-DPI canvas touch drawing and cursive generator verified.
- [x] Draggable signature chip memory lifecycle and cleanup verified.

### Security & Hardening
- [x] Zero hardcoded API keys or external secrets in repository.
- [x] SQLite database uses prepared statements (`@param` and `?`) preventing SQL injection.
- [x] XSS protection implemented with input sanitization and safe `.textContent` DOM manipulation.
- [x] 50MB file size ceiling and strict MIME type checking on PDF uploads.
- [x] Cryptographic UUID `admin_key` required for document finalization.

### Performance & Concurrency
- [x] SQLite WAL mode (`journal_mode = WAL`) active for non-blocking concurrent writes.
- [x] PDF.js virtualized page rendering keeps memory usage < 60MB on mobile browsers.
- [x] Pure JavaScript PDF engine (`pdf-lib`) executes with zero external C++ binary dependencies.

---

## 2. Production Deployment Steps (Ubuntu Server)

### Step 1: Copy Codebase to Ubuntu Server
```bash
mkdir -p /opt/quicksign
cd /opt/quicksign
# Copy project files here
```

### Step 2: Install Node.js & Dependencies
```bash
# If Node.js is needed:
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install production dependencies:
npm install --omit=dev
```

### Step 3: Install `cloudflared`
```bash
# Check if cloudflared exists:
if ! command -v cloudflared &> /dev/null; then
  curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
  sudo dpkg -i cloudflared.deb
  rm cloudflared.deb
fi
```

### Step 4: Make Supervisor Scripts Executable
```bash
chmod +x scripts/*.sh
```

### Step 5: Configure 24/7 Crontab Automation
Open the crontab editor:
```bash
crontab -e
```
Add the following entries (matching your standard production setup):
```bash
@reboot /bin/bash /opt/quicksign/scripts/quicksign_web_wrapper.sh >/dev/null 2>&1 &
* * * * * /bin/bash /opt/quicksign/scripts/quicksign_web_monitor.sh >/dev/null 2>&1
```

### Step 6: Trigger Initial Launch
```bash
/bin/bash /opt/quicksign/scripts/quicksign_web_wrapper.sh >/dev/null 2>&1 &
```

---

## 3. Post-Launch Verification

### 1. Check Generated Public Link
```bash
cat /opt/quicksign/web_app_url.txt
```
*Expected Output:* `https://xxxx-xxxx-xxxx.trycloudflare.com`

### 2. Verify Health & Config Endpoint
```bash
curl -s http://localhost:3000/api/config
```
*Expected Output:* `{"baseUrl":"https://xxxx.trycloudflare.com","port":3000}`

### 3. Smoke Test Critical Flows
1. Open the public URL in your browser or smartphone.
2. Upload a sample multi-page PDF (e.g. 10+ pages) and set the signature page to Page 10.
3. Open the generated signer link on a phone:
   * Tap **"🚀 Jump to Signature Page [Page 10]"**.
   * Tap **"Add My Signature"** $\rightarrow$ draw/type signature $\rightarrow$ place on Page 10.
   * Tap **"Submit & Lock Signature"**.
4. In the admin management dashboard, verify the signer's name appears in real time.
5. Click **"Finalize & Download Sealed PDF"** and confirm all signatures appear sharp and crisp.

---

## 4. Monitoring & Logs

Monitor background supervisor and tunnel logs in real-time:
```bash
# Node & Wrapper activity log:
tail -f ~/ssh/quicksign_web_wrapper.log

# Cloudflare tunnel status & reconnection log:
tail -f ~/ssh/quicksign_cloudflared.log

# Cron monitor log:
tail -f ~/ssh/quicksign_web_monitor.log
```

---

## 5. Rollback & Emergency Stop Protocol

If you ever need to stop or restart the service:

### Graceful Restart:
```bash
pkill -f "quicksign_web_wrapper.sh"
pkill -f "node src/server.js"
pkill -f "cloudflared tunnel --url"
/bin/bash /opt/quicksign/scripts/quicksign_web_wrapper.sh >/dev/null 2>&1 &
```

### Emergency Stop:
```bash
pkill -f "quicksign_web_wrapper.sh"
pkill -f "node src/server.js"
pkill -f "cloudflared tunnel --url"
```
*(All PDF files in `uploads/` and signature records in `data/quicksign.db` remain safe and persistent).*

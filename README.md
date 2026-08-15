# QuickSign ✍️
### Multi-Party Parallel PDF Signer (Self-Hosted on Ubuntu Server with Free Cloudflare Tunnel)

QuickSign is a self-hosted web tool that allows you to upload any multi-page PDF (e.g. 10–30+ pages), set a target signature page (e.g. Page 12 of 13), and generate a **single shareable link**. Multiple people can sign the document **in parallel at the exact same time** without circulating it serially or registering user accounts.

When everyone is done, the host seals the document with one click and downloads the finalized vector PDF.

---

## 🌟 Key Features

1. **Parallel Collaborative Signing:** No more waiting for Signer 1 to email Signer 2. Everyone gets the same link and can sign simultaneously.
2. **"🚀 Jump to Signature Page" Quick Navigation:** Built specifically for multi-page documents (Page 12 of 13, Page 19 of 20) so mobile users can jump directly to the signature block in 1 tap.
3. **High-DPI Signature Pad:** Touch/stylus drawing or cursive name typing with instant preview and draggable/tappable placement.
4. **Collision-Free Ghost Badges:** Existing signatures appear as occupied indicators in real time to prevent signers from stamping over each other.
5. **Zero Domain Costs (Cloudflare Quick Tunnel):** Automated supervisor scripts launch a free HTTPS `trycloudflare.com` tunnel and dynamically update your share links.
6. **Pure JavaScript Vector Stamping:** Uses `pdf-lib` to bake crisp vector signatures into the native PDF without OS dependencies like ImageMagick or Ghostscript.

---

## 🚀 Ubuntu Server Deployment Guide

Follow these simple steps on your Ubuntu server:

### Step 1: Clone or Copy the Repository
```bash
# Example directory on Ubuntu:
mkdir -p /opt/quicksign
cd /opt/quicksign

# Copy the project files here
```

### Step 2: Install Node.js (v18 or v20+) & Dependencies
```bash
# If Node.js is not already installed:
sudo apt update && sudo apt install -y curl
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install project dependencies:
cd /opt/quicksign
npm install
```

### Step 3: Ensure `cloudflared` is Installed
```bash
# If cloudflared is not already installed:
curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared.deb
rm cloudflared.deb
```

### Step 4: Make Supervisor Scripts Executable
```bash
chmod +x /opt/quicksign/scripts/*.sh
```

### Step 5: Add Crontab for 24/7 Uptime
Open your crontab editor:
```bash
crontab -e
```

Add these two lines at the bottom:
```bash
@reboot /bin/bash /opt/quicksign/scripts/quicksign_web_wrapper.sh >/dev/null 2>&1 &
* * * * * /bin/bash /opt/quicksign/scripts/quicksign_web_monitor.sh >/dev/null 2>&1
```

### Step 6: Start Immediately (Manual 1st Run)
```bash
/bin/bash /opt/quicksign/scripts/quicksign_web_wrapper.sh >/dev/null 2>&1 &
```

Check your generated public Cloudflare link anytime:
```bash
cat /opt/quicksign/web_app_url.txt
```
Example output: `https://swift-signature-demo.trycloudflare.com`

---

## 🧪 Testing Locally

To run the automated test suite:
```bash
npm test
```

To run the local development server:
```bash
npm start
# Open http://localhost:3000 in your browser
```

---

## 📁 Project Structure

```text
onlinesignature/
├── docs/
│   └── SPEC.md                       # Full technical specification
├── tasks/
│   ├── plan.md                       # High-level architecture plan
│   └── todo.md                       # Atomic task checklist
├── scripts/
│   ├── quicksign_web_wrapper.sh      # Background Node + Cloudflare tunnel manager
│   └── quicksign_web_monitor.sh      # Cron supervisor script
├── src/
│   ├── server.js                     # Express app entry & API routes
│   ├── config.js                     # Dynamic public URL resolver
│   ├── database.js                   # SQLite schema & models (rooms, signatures)
│   ├── pdfService.js                 # pdf-lib vector coordinate stamping
│   └── public/
│       ├── index.html                # Host PDF upload landing page
│       ├── manage.html               # Host management & live signer dashboard
│       ├── sign.html                 # Signer collaborative view & PDF.js viewer
│       ├── css/
│       │   ├── style.css             # Main styling & design tokens
│       │   └── viewer.css            # PDF canvas & signature overlay styling
│       └── js/
│           ├── host.js               # Upload & room creation handler
│           ├── manage.js             # Real-time roster polling & seal trigger
│           ├── viewer.js             # PDF.js virtualized page renderer + quick-jump
│           └── signaturePad.js       # Touch canvas signature drawing & cursive font generator
├── uploads/                          # Stored source & signed finalized PDFs
└── package.json
```

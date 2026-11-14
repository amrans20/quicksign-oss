# ☁️ Cloudflare Worker & KV Reverse Proxy Setup Guide

> **Project:** QuickSignPDF (`onlinesignature`)  
> **Production Subdomain:** `https://quicksign.example.workers.dev`  
> **Purpose:** Provides a 100% free, permanent, branded HTTPS URL fronting the Ubuntu VPS's ephemeral Cloudflare Quick Tunnel (`trycloudflare.com`), with zero domain purchase or static IP required.

---

## 🏗️ Architecture Overview

```
User Browser 
    │  (https://quicksign.example.workers.dev)
    ▼
Cloudflare Worker (Global Edge V8)
    │  Reads target from KV: QUICKSIGN_KV.get("TUNNEL_URL")
    ▼
Cloudflare Quick Tunnel (Ephemeral https://*.trycloudflare.com)
    │  cloudflared process on VPS
    ▼
Ubuntu VPS Node.js Server (http://localhost:3000 or 5000)
```

Whenever the Ubuntu VPS boots or restarts, `scripts/quicksign_web_wrapper.sh` captures the newly generated `trycloudflare.com` URL and posts it via an authenticated webhook (`/__update_tunnel`) to the Worker, which saves it in Cloudflare KV.

---

## 📋 Step-by-Step Configuration in Cloudflare Dashboard

### Step 1: Create the Cloudflare KV Namespace
1. Log in to your [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. In the left navigation, go to **Compute (Workers) ➔ KV**.
3. Click **Create a namespace**:
   - **Namespace Name:** `QUICKSIGN_KV`
4. Click **Add**.

---

### Step 2: Create the Cloudflare Worker
1. In the left navigation, go to **Compute (Workers) ➔ Workers & Pages**.
2. Click **Create application** ➔ select **Worker** ➔ click **Create Worker**.
3. Name your worker:
   - Name: `quick` *(if your account subdomain is `example.workers.dev`, the final URL will be `https://quicksign.example.workers.dev`)*.
4. Click **Deploy**.

---

### Step 3: Configure Bindings & Secrets
1. In the Worker page, click the **Settings** tab.
2. Select **Bindings** (or **Variables and Secrets**):
   - **KV Namespace Bindings:**
     - Click **Add binding** ➔ choose **KV Namespace**.
     - Variable Name: `QUICKSIGN_KV` *(must be exact uppercase)*.
     - KV Namespace: Select `QUICKSIGN_KV` from the dropdown.
   - **Environment Variables / Secrets:**
     - Click **Add** under Environment Variables (or Secrets).
     - Variable Name: `WORKER_SECRET`
     - Value: `CHANGE_ME_WORKER_SECRET` *(or your custom secret key)*.
     - Encrypt as secret: **Yes**.
3. Click **Save and Deploy**.

---

### Step 4: Add the Worker Code (`worker.js`)
1. Click **Edit code** in the top-right corner of the Worker page.
2. Replace all existing template code with the production script below:

```javascript
/**
 * QuickSignPDF Cloudflare Reverse Proxy Worker
 * Dynamic KV-backed proxy fronting ephemeral Cloudflare Quick Tunnels.
 */

// In-memory cache to minimize KV read latency and request costs
let cachedTunnelUrl = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 15000; // 15 seconds in-memory cache

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // =========================================================================
    // 1. Webhook Endpoint: Update Active Tunnel URL from VPS Supervisor
    // =========================================================================
    if (url.pathname === '/__update_tunnel' && request.method === 'POST') {
      const authHeader = request.headers.get('Authorization') || '';
      const expectedSecret = env.WORKER_SECRET || 'CHANGE_ME_WORKER_SECRET';

      if (authHeader !== `Bearer ${expectedSecret}`) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      try {
        const body = await request.json();
        const targetUrl = (body.url || '').trim();

        // Validate trycloudflare URL format
        if (!targetUrl.match(/^https:\/\/[a-zA-Z0-9.-]+\.trycloudflare\.com$/)) {
          return new Response(JSON.stringify({ error: 'Invalid tunnel URL format' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
          });
        }

        // Persist to Cloudflare KV & update local memory cache
        await env.QUICKSIGN_KV.put('TUNNEL_URL', targetUrl);
        cachedTunnelUrl = targetUrl;
        lastCacheTime = Date.now();

        return new Response(JSON.stringify({ success: true, url: targetUrl }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: 'Failed to parse payload' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    // =========================================================================
    // 2. Fetch Active Tunnel URL (Memory Cache -> KV)
    // =========================================================================
    let targetTunnel = cachedTunnelUrl;
    const now = Date.now();

    if (!targetTunnel || (now - lastCacheTime > CACHE_TTL_MS)) {
      targetTunnel = await env.QUICKSIGN_KV.get('TUNNEL_URL');
      if (targetTunnel) {
        cachedTunnelUrl = targetTunnel;
        lastCacheTime = now;
      }
    }

    // Fallback if tunnel has not been synced yet
    if (!targetTunnel) {
      return new Response(
        `<!DOCTYPE html>
        <html>
        <head><title>QuickSignPDF Starting...</title></head>
        <body style="font-family:sans-serif;text-align:center;padding:50px;background:#0f172a;color:#f8fafc;">
          <h2>✍️ QuickSignPDF Server Starting Up</h2>
          <p>The tunnel connection has not reported yet. Please wait a few seconds and refresh.</p>
          <script>setTimeout(() => location.reload(), 5000);</script>
        </body>
        </html>`,
        {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        }
      );
    }

    // =========================================================================
    // 3. Reverse Proxy Traffic to the Ubuntu VPS
    // =========================================================================
    const originUrl = new URL(targetTunnel);
    const forwardUrl = new URL(url.pathname + url.search, originUrl.origin);

    const forwardHeaders = new Headers(request.headers);
    forwardHeaders.set('X-Forwarded-Host', url.host);
    forwardHeaders.set('X-Forwarded-Proto', url.protocol.replace(':', ''));

    try {
      const response = await fetch(forwardUrl.toString(), {
        method: request.method,
        headers: forwardHeaders,
        body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
        redirect: 'manual'
      });

      return response;
    } catch (err) {
      return new Response(
        `<!DOCTYPE html>
        <html>
        <head><title>QuickSignPDF - Gateway Offline</title></head>
        <body style="font-family:sans-serif;text-align:center;padding:50px;background:#0f172a;color:#f8fafc;">
          <h2>✍️ QuickSignPDF Gateway Offline (502)</h2>
          <p>The Ubuntu backend server tunnel is reconnecting. Refreshing in 3 seconds...</p>
          <script>setTimeout(() => location.reload(), 3000);</script>
        </body>
        </html>`,
        {
          status: 502,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        }
      );
    }
  }
};
```
3. Click **Deploy**.

---

## 🖥️ Step 5: VPS Daemon Verification

On your Ubuntu VPS, the wrapper script (`scripts/quicksign_web_wrapper.sh`) is already pre-configured to communicate with this worker:

1. Confirm `scripts/quicksign_web_wrapper.sh` settings:
   ```bash
   WORKER_URL="https://quicksign.example.workers.dev"
   WORKER_SECRET="CHANGE_ME_WORKER_SECRET"
   ```
2. Test the sync handshake manually from your VPS terminal:
   ```bash
   curl -s -X POST "https://quicksign.example.workers.dev/__update_tunnel" \
     -H "Authorization: Bearer CHANGE_ME_WORKER_SECRET" \
     -H "Content-Type: application/json" \
     -d '{"url":"https://test-subdomain.trycloudflare.com"}'
   ```
   **Expected Response:** `{"success":true,"url":"https://test-subdomain.trycloudflare.com"}`

3. Inspect the live supervisor log:
   ```bash
   tail -f ~/ssh/quicksign_web_wrapper.log
   ```
   Look for:
   ```
   Syncing tunnel to Cloudflare Worker https://quicksign.example.workers.dev...
   Worker sync response: {"success":true,"url":"https://xyz.trycloudflare.com"}
   [Heartbeat] Cloudflare sync ok: {"success":true,"url":"https://xyz.trycloudflare.com"}
   ```

---

## ⚡ Free Tier Limits & Invariants

* **Worker Invocations:** Free tier includes **100,000 requests/day** (far above typical room signing volume).
* **KV Operations:** Free tier includes **100,000 reads/day** and **1,000 writes/day**.
  * The in-memory cache (`CACHE_TTL_MS = 15000`) reduces KV reads by $>95\%$.
  * Tunnel updates only write to KV when `cloudflared` restarts or during the 60s keep-alive heartbeat.

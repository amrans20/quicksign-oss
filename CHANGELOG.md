# Changelog

All notable changes to **QuickSign** are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.0] - 2026-08-20

### Added
- **In-Modal 3-Step Password Recovery with Smart Auto-Login (`src/server.js`, `src/emailService.js`, `src/public/js/host.js`, `src/public/css/style.css`, `src/public/index.html`):**
  - Implemented secure password recovery workflow directly inside `#authModal` with zero page reload.
  - **Step 1 (Request Reset Code):** User inputs their email address $\to$ Backend generates 6-digit OTP (`purpose: 'reset_password'`, 10-minute validity) with anti-enumeration protection and 60-second cooldown rate limiting.
  - **Step 2 (Verify OTP):** High-contrast, letter-spaced 6-digit verification input (`inputmode="numeric"`, `autocomplete="one-time-code"`) with a live 60-second cooldown timer, dynamic resend button, and inline `(Edit)` email link.
  - **Step 3 (Set New Password):** Real-time password confirmation matching validator with visual feedback (`.password-match-hint.match` / `.mismatch`), password visibility toggles (`👁️` / `🙈`), and minimum 6-character enforcement.
  - **Smart Auto-Login:** Upon successful password reset, the backend automatically issues the signed HMAC-SHA256 session cookie (`qs_session`), seamlessly authenticating the user and loading their dashboard immediately with zero redundant manual sign-in.
  - **WCAG 2.1 AA Accessibility & Responsive Ergonomics:** Added autofocus management on step changes, `role="alert"` / `aria-live="polite"` error handling, $\ge 44\times 44\text{px}$ touch targets, and mobile-first layouts supporting screens down to $320\text{px}$.
- **Test Suite Expansion:**
  - Added REST integration tests for OTP dispatch, 60s cooldown enforcement, replay protection, atomic reset, and session auto-login verification (`tests/auth.test.js`).
  - Added `Browser Test 10` for DOM elements, input modes, accessibility attributes, and step transitions (`tests/browserE2E.test.js`).
  - Native test suite expanded to **25 / 25 Passing (100% Green)**.
- **Release Versioning & Cache-Busting:**
  - Upgraded package version to `1.2.0` and refreshed asset query strings `?v=1.2.0` across all HTML templates.

---

## [1.1.7] - 2026-08-19

### Added
- **Direct Self-Sign Locked Placement Hardening & Option A Clean Ink (`viewer.css`, `selfSign.js`):**
  - Resolved signature image blowout defect where locking a placed signature caused the raster image to expand across the entire mobile/desktop screen at full intrinsic resolution.
  - Implemented universal image containment CSS (`.existing-signature-img, .active-signature-img, .existing-signature-chip img, .active-placement-chip img { width: 100%; height: 100%; object-fit: contain; display: block; }`), guaranteeing image bounds remain strictly constrained regardless of class transitions.
  - Replaced inline DOM class mutation with declarative `renderPlacedSignatures()` rendering engine matching the Signing Room architecture.
  - **Option A Clean Ink:** Removed lingering red 'X' button (`.chip-cancel-btn`) on locked signatures in Direct Self-Sign mode; locked signatures now render as clean, authentic ink on paper (`.existing-signature-chip` with `pointer-events: none`).
  - Added centered typography label support (`.existing-signature-label`, `.existing-signature-name`, `.existing-signature-title`) for Direct Self-Sign.
  - Added Browser Test 9 covering universal containment CSS and Option A clean ink DOM structure (23/23 tests green).
- **Release Versioning & Cache-Busting:**
  - Upgraded package version to `1.1.7` and refreshed asset query strings `?v=1.1.7` across all HTML templates.

---

## [1.1.6] - 2026-08-19

### Added
- **Mobile Viewport Placement Action Bar & Option A Streamlined Toolbar (`viewer.css`, `viewer.js`, `selfSign.js`):**
  - Resolved mobile horizontal clipping defect where the primary confirmation button (`#btnConfirmPlacement` - "Lock on Page" / "Submit & Lock Signature") was pushed off-screen during signature placement mode on screens $\le 640\text{px}$.
  - Implemented Option A mobile toolbar architecture: hid verbose instructional text (`#placementGuideText`) in the bottom pill on small viewports, reclaiming $\approx 190\text{px}$ of horizontal space and leaving dedicated room for compact scale controls, cancel, and the primary lock button.
  - Added adaptive responsive text spans (`.desktop-text-inline` and `.mobile-text-inline`) across signing buttons:
    - Room Signer: `✓ Submit & Lock Signature` on desktop $\to$ `✓ Lock Signature` on mobile.
    - Direct Self-Sign: `✓ Lock on Page` on desktop $\to$ `✓ Lock` on mobile.
    - Self-Sign Dual Action State: `Add Another Signature` + `Download Signed PDF (N)` gracefully transforms to `✍️ Add More` + `📥 Download (N)` on mobile, fitting effortlessly within $\le 360\text{px}$ viewports.
  - Repositioned mobile Zoom HUD (`.viewer-zoom-hud`) to `bottom: 4.6rem; right: 0.75rem;` to prevent visual collisions with the floating action bar.
- **Release Versioning & Cache-Busting:**
  - Upgraded package version to `1.1.6` and refreshed asset query strings `?v=1.1.6` across all HTML templates.

---

## [1.1.5] - 2026-08-19

### Added
- **Cloudflare Edge Keep-Alive Supervisor (`scripts/quicksign_web_wrapper.sh`):**
  - Implemented 60-second periodic keep-alive sync routine in the daemon supervisor loop, ensuring all Cloudflare Worker V8 edge isolates remain warm worldwide and eliminating cold-start 502 fallback screens.
  - Added `--max-time 10 --connect-timeout 5` network timeout guards to `curl` to prevent hanging daemon loops during edge latency or TCP stalls.
  - Added URL regex sanity validation (`^https://[a-zA-Z0-9.-]+\.trycloudflare\.com$`) to protect the Cloudflare Worker endpoint against malformed payloads.
  - Differentiated initial/restart sync verbose logs from compact 1-line periodic heartbeat logs (`[Heartbeat] Cloudflare sync ok: ...`), preventing supervisor log file bloat in `$HOME/ssh/quicksign_web_wrapper.log`.
- **Release Versioning & Cache-Busting:**
  - Upgraded package version to `1.1.5` and bumped asset query strings `?v=1.1.5` across all HTML templates.

---

## [1.1.4] - 2026-08-19

### Added
- **Mobile Header Option A & Zero Horizontal Overflow (`style.css`, `index.html`):**
  - Added global `overflow-x: hidden; max-width: 100vw;` guard on root containers.
  - Implemented Option A responsive header tokens: hides "PDF" brand suffix on small viewports and applies responsive text spans (`Create Account` on desktop, `Sign Up` on mobile), ensuring all header actions fit neatly in $\le 360\text{px}$ viewports without button clipping or horizontal scrolling.
- **Mobile Hero Ergonomics & Parallel Feature Highlights (`style.css`, `index.html`):**
  - Hid heavy Neumorphic glass tablet preview (`.hero-right`) on mobile devices ($\le 768\text{px}$), pulling the upload dropzone and Direct Self-Sign studio directly into the first viewport (above the fold).
  - Transformed `.mini-features-row` into a parallel 2-column side-by-side grid (`1fr 1fr`) on mobile devices with squircle icons and snug typography, matching the Image-3 layout.
- **Release Versioning & Cache-Busting:**
  - Upgraded package version to `1.1.4` and bumped asset query strings `?v=1.1.4` across all HTML templates.

---

## [1.1.3] - 2026-08-19

### Added
- **Manage Room Visual Polish & 5-Item Bento Grid (`manage.html`, `manage.js`, `style.css`):**
  - Added squircle room category icons, streamlined metadata pill row, and 5-item Bento metric cards for Sequential Rooms (`PDF Document`, `Document Length`, `Signing Scope`, `Signing Order`, `Expiration Date`).
  - Dedicated "Share This Single Link With All Signers" card with integrated 1-click copy feedback.
  - Dynamic avatar initial circles (`signer-avatar`) with soft color coding for signer rosters.
  - Reassurance bottom sealing bar with shield reassurance icon, delete room outline, and solid emerald seal button.
- **Unified Sequential Routing Roster Engine (`manage.js`, `manage.html`):**
  - Resolved table desynchronization bug by unifying sequential step recipients into a single cohesive roster table with step numbers, avatars, contact info, target page badges, timestamps, status badges (`✓ Signed`, `✍️ Current Turn`, `⏸️ Queued`), and 1-click private signer link copy.
  - Clean illustrated empty state with pen and document art when no signatures exist.
- **Modern Light Theme Signature Pill Button (`sign.html`, `self-sign.html`, `viewer.css`):**
  - Implemented high-contrast modern light theme floating signature button (`.modern-light-sign-btn`) with white background, subtle sky-blue border (`#dbeafe`), ambient elevated shadow, golden quill wave icon, and trailing chevron.
  - Guaranteed pristine contrast over white PDF pages and dark background canvas alike.
- **Option C: Hybrid Ultra-Compact 48px Viewer Header & Mobile Landing Polish (`sign.html`, `viewer.css`, `style.css`):**
  - Snug 48px fixed viewer topbar preventing vertical screen consumption on mobile devices. Truncates long document titles with ellipsis and keeps controls compact (`🎯 Pg: 29` + `👤 Sign In`).
  - Responsive landing page header optimizations preventing button wrapping and horizontal scroll on $\le 400\text{px}$ viewports.
- **Version Bump & Cache-Busting:**
  - Upgraded package version to `1.1.3` and bumped asset query strings `?v=1.1.3` across all 4 HTML templates (`index.html`, `sign.html`, `manage.html`, `self-sign.html`).

---

## [1.1.2] - 2026-08-19

### Changed
- Expanded 1280px Hero container and optimized above-the-fold viewport ergonomics.

---

## [1.1.1] - 2026-08-19

### Added
- Document Rooms dashboard redesign with client-side live search filtering and centered site footer.

---

## [1.1.0] - 2026-08-19

### Added
- Sequential turn-based signing engine and ephemeral in-memory direct self-signing studio.

---



### Added
- **Floating Action Button (FAB) for WhatsApp Customer Support & Sales (`index.html`, `manage.html`, `style.css`):**
  - Added a non-intrusive floating WhatsApp widget at the bottom-right of the Landing Page and Host Management Dashboard linking directly to `https://example.com` with automated pre-filled message (`"Hi QuickSign, I have a question about the platform"`).
  - Features official brand green (`#25D366`), crisp vector SVG icon, subtle elevation hover physics, expandable tooltip on desktop, and clean mobile positioning.
  - **Distraction-Free Signing Isolation:** Strictly excluded from document signer screens (`sign.html` and `self-sign.html`) to preserve 100% focus during contract execution.
- **High Concurrency Scalability Engine (`server.js`, `package.json`):**
  - **Express Gzip Stream Compression (`compression`):** Compresses HTML, JSON APIs, and SVG streams on the fly, reducing network payload sizes by up to 85%.
  - **Cloudflare Edge Caching Headers (`Cache-Control: public, max-age=86400`):** Heavy PDF.js dependencies (`pdf.min.js`, `pdf.worker.min.js`), CSS stylesheets, and icons are cached for 24 hours at the browser and Cloudflare CDN edge, offloading over 90% of static asset bandwidth from the VPS tunnel.
  - **Dynamic API Cache Isolation:** `/api/*` endpoints enforce `Cache-Control: no-cache, no-store, must-revalidate` to guarantee zero stale data during parallel signing.
- **Smart Adaptive Polling & Auto-Stop Lifecycle Guards (`viewer.js`, `manage.js`):**
  - **Page Visibility API (`document.hidden`):** Inactive or background browser tabs dynamically throttle room polling from 4–5s down to 25s, reducing unnecessary Cloudflare Worker requests by >80%.
  - **Auto-Stop on Finalize:** Polling timers immediately execute `clearInterval` once a room is sealed or finalized, eliminating background request lingering.

---

## [1.0.8] - 2026-08-18

### Added
- **Ephemeral Auto-Purge Lifecycle Engine:**
  - Automated document room retention policies: Free-tier starter rooms are auto-purged **72 hours (3 days)** after creation; Pro-tier rooms are auto-purged **14 days** after creation.
  - Background Janitor Service (`runJanitorCleanup`) running on server startup and every 30 minutes, recursively deleting expired physical directories (`uploads/room_<id>/`) and cascading database records to prevent disk exhaustion.
  - Roster cleanliness: Expired rooms are automatically pruned from the host's dashboard roster, maintaining an uncluttered interface while preserving the host's lifetime quota count.
- **Graceful Expired Room Error Handling (HTTP 410 Gone):**
  - REST endpoints (`GET /api/rooms/:id`, `POST /api/rooms/:id/signatures`, `POST /api/rooms/:id/finalize`, `GET /api/rooms/:id/pdf`, `GET /api/rooms/:id/download`) return HTTP 410 Gone with: `"This signing room has reached its retention limit and all associated documents were permanently deleted."`
  - Browser page routes (`/sign/:id` and `/manage/:id`) render a dedicated, clean card with the exact expired notice and a `"🏠 Back to QuickSign Home"` button.
- **Document Overview Availability Badge (`manage.html`, `manage.js`):**
  - Added a calm, static metadata chip displaying the exact expiration deadline (e.g. `⏳ Available until Aug 21, 2026`) without noisy real-time ticking timers.

### Changed
- **Pricing Modal Copy Polish (`index.html`, `manage.html`):**
  - Removed misleading `"Permanent Document Room Storage"` claim from the Pro feature list for high transparency and trust.
  - Cleaned up features stack to focus on 3 core pillars: Unlimited Document Rooms, Unlimited Parallel Signers, and Multi-Page Vector Signature Stamping.

---

## [1.0.7] - 2026-08-18

### Added
- **Direct Self-Signing Workflow ("⚡ Direct Self-Sign & Download"):**
  - Added a dedicated direct self-signing button on the Landing Page (`index.html`) below "Create Signing Room" for users who just need to sign a PDF themselves without creating a shared multi-party room.
  - Open to everyone: Guest visitors (no login required), free-tier accounts, and Pro users.
  - Dedicated **Self-Sign Studio** (`/self-sign`, `self-sign.html`, `selfSign.js`) featuring crystal-sharp double-buffered Canvas 2D multi-page PDF navigation, zoom HUD controls, and signature placement.
  - Multi-page signature placement: Users can draw, type, or upload their signature and position multiple signatures across any page of the PDF with full scale and fine-tuning controls.
  - Instant direct download: Clicking "📥 Download Signed PDF" immediately stamps all signatures via `pdf-lib` and triggers a browser file download.
  - **Zero Server Retention / Ephemeral Privacy:** PDF buffers and signatures are processed in-memory (`POST /api/self-sign/stamp`), resulting in **0 bytes retained on server disk**.
  - **Clear Post-Download Dialog:** Clean modal informing the user `"Download in Progress! Your signed document is downloading. You can close this page."` with quick navigation back to `"🏠 Back to QuickSign Home"`.

### Changed
- **Signer Document Viewer Header Clean-up (`sign.html`, `viewer.js`):**
  - Removed promotional `"⭐ Pricing"` and `"💬 Contact Support"` buttons from the top bar of the document signer view to eliminate distraction and ensure full signer focus on contracts.
  - Shortened target page jump indicator: Changed `"Jump to Signature page (page XX)"` to concise `"🎯 Signature Page: XX"`.
  - Top navigation bar in signer view now exclusively displays the document title, shortened target page badge, and optional user profile state.
- **Pricing Modal Copy Refinement (`index.html`, `manage.html`):**
  - Cleaned up obsolete claims from the Pro pricing modal: removed `"Founder Concierge"`, `"3-Slot Permanent Cloud Sync"`, `"Zero OTP Gate on Rooms"`, `"Priority Founder Support"`, and `"High-DPI Vector Export"`.
  - Focused features stack on core value: Unlimited Document Rooms, Unlimited Signers per Document, Multi-Page Vector Signature Stamping, and Permanent Document Room Storage.

---

## [1.0.6] - 2026-08-17

### Added
- **Global Header "⭐ Pricing" CTA & Direct Modal Access:** Added a high-converting "⭐ Pricing" button next to "Contact Support" across the Host Landing Page (`index.html`), Host Management Dashboard (`manage.html`), and Signer Viewer (`sign.html`) for guest users and free-tier hosts.
- **Dual-Currency Strikethrough Pricing Modal ($20/yr & Rp 250.000/yr):**
  - **USD:** <del style="color:#94a3b8;">$25/yr</del> $\to$ **$20/year** (Save 20% / $1.67/mo)
  - **IDR:** <del style="color:#94a3b8;">Rp 356.000/yr</del> $\to$ **Rp 250.000/year** (Diskon 30% / ~Rp 20.800/bln)
  - Interactive currency selector (`🇺🇸 USD ($)` vs `🇮🇩 IDR (Rp)`) with dynamic localized discount badges and pricing tiers.
  - Direct founder contact CTA (`mailto:support@example.com`) with automated plan pre-fill and 1-click "📋 Copy Email Address" action.
  - Integrated license key redemption box (`QS-PRO-...`) allowing instantaneous Pro activation without leaving the modal.
- **Redesigned Host Management Dashboard (`manage.html`, `manage.js`):**
  - **Authenticated Account State:** Header integrates host email, `FREE`/`PRO` plan pill, quick link to "📁 My Rooms", and "Logout" action.
  - **Document Overview Metadata Chips:** Displayed as structured badge chips (`📄 <filename>`, `📑 <total> Pages`, `🎯 Designated Signature: Page X`, `📅 Created <date>`).
  - **1-Click Share Box Copy Transition:** Added instant visual feedback (`✓ Copied!`) with emerald button state transition on clipboard copy.
  - **Modern Styled Signatures Roster Table:** Enhanced `.roster-table` with clean column spacing, distinct header backgrounds (`#f8fafc`), row hover transitions, bold signer names, secondary roles, blue `Page X` chips, and emerald `✓ Stamped` badges.

---

## [1.0.5] - 2026-08-17

### Added
- **High-DPI Anti-Aliased Image Smoothing:** Enforced Canvas 2D bicubic image resampling (`context.imageSmoothingEnabled = true`, `context.imageSmoothingQuality = 'high'`) across all PDF.js document render passes and zoom operations.
- **Hardware-Accelerated Canvas Compositing:** Added GPU layer promotion (`transform: translateZ(0)`, `backface-visibility: hidden`) and CSS image-rendering tokens (`image-rendering: high-quality; -webkit-optimize-contrast;`) to `.pdf-canvas`, eliminating square pixel aliasing on embedded PowerPoint screenshots and pasted slide images.
- **Micro Semi-Transparent Page Badge Tracker:** Redesigned the `.page-badge` overlay with a ~50% smaller footprint (`font-size: 0.62rem`, `padding: 2px 5px`, `top: 6px; left: 6px`) and 50% opacity (`rgba(15, 23, 42, 0.45)`, `opacity: 0.55`) with smooth hover focus (`opacity: 0.9`). Underlying document headers, titles, and logos are now 100% visible and unobstructed on mobile viewports.

---

## [1.0.4] - 2026-08-17

### Added
- **Rebranding to QuickSignPDF:** Updated brand name to **QuickSignPDF** across all user interfaces, email notifications, browser titles, and footers.
- **3-Slot Multi-Signature Preset Management:** Users can now store, switch between, and manage up to 3 saved signatures (`Slot 1`, `Slot 2`, `Slot 3`) in SQLite (`users.saved_signatures`) with `localStorage` persistence for guest signers.
- **Continuous Multi-Page Signing Workflow:** Signers can immediately continue signing multiple pages in long documents via the `"✍️ Sign Another Page"` action without reloading the page.
- **Smart Pro Reassurance Modal:** Automatically hides upsell pitches for authenticated Pro users upon signature completion, providing a clean confirmation with quick navigation back to the host dashboard.
- **Optional Designated Signature Page:** Room creation now defaults to full-document mode (starting at Page 1) if no specific target page is specified by the host.
- **Centered 2-Line Name & Role under Signature:** When enabled, the signer's name (bold) and optional role/title (regular) are dynamically centered directly beneath the signature in both the live web viewer overlay and the finalized PDF.
- **Crystal-Sharp 1:1 Pixel-Grid PDF Rendering:** Switched to native hardware `window.devicePixelRatio` subpixel vector rendering with `image-rendering: -webkit-optimize-contrast; crisp-edges;`, eliminating fractional downsampling blur on standard DPI displays.
- **Dual 1-Tap Cancel Signature Placement:** Added both an action bar `[ ✕ Cancel ]` button and a floating on-chip `✕` delete handle to easily discard active placement without refreshing the page.

### Fixed
- **Canvas Drawing Tab Switch Lifecycle Bug:** Fixed hidden canvas dimension collapse ($0\times 0$) and 2D transform corruption when switching to the Draw tab from the Saved signature tab.
- **Mobile Header Navigation Collision:** Redesigned `.app-header` on mobile viewports ($\le 640\text{px}$) with clean horizontal flex alignment for `"💬 Contact Support"`, eliminating line wrapping and element overlap.
- **Locked Signature Name Visibility:** Restored visibility and centered positioning for name & role labels on locked signatures in the live web document viewer.

### Removed
- Removed unused legacy `sample-tele/` directory from repository.

---

## [1.0.3] - 2026-08-16

### Added
- **Concierge Pro Licensing Model ($5/mo, $20/yr):** Introduced transparent dual pricing comparison ($5 for 30-Day pass vs. $20 for Annual Pro with 66% savings) powered by direct founder email concierge (`support@example.com`) for manual payment processing via PayPal, Bank Transfer, or e-Wallets.
- **Smart Dynamic `mailto:` Pre-Fill:** Integrated dynamic email link generation in the Host Dashboard and Quota dialogs that automatically detects the authenticated user's email, selected plan, and pre-populates the order request message.
- **Quota Limit Pro Upgrade Interception:** When a free user uses their 1 lifetime starter room, a dedicated upgrade prompt provides direct 1-tap ordering and key redemption actions.
- **Signer Viral Upsell & Global Support Links:** Updated the signer completion dialog with Pro hosting upsell and added global support contact badges (`support@example.com`) across navigation and footer components.
- **365-Day License Arithmetic & Automated Tests:** Validated annual 365-day Pro license generation (`node scripts/generate_key.js --days 365 --tier pro`) and instant redemption.

---

## [1.0.2] - 2026-08-16

### Added
- **High-DPI / Retina Crisp PDF Rendering:** Upgraded the PDF.js rendering pipeline with a double-buffered viewport architecture that guarantees a $2.5\times$ minimum physical resolution floor (`minRenderScale = 2.5`) with GPU subpixel anti-aliasing (`image-rendering: auto`), completely eliminating blur, pixelation, and blocky staircases on small terminal fonts and embedded screenshots.
- **Mobile PDF Viewer Zoom Controls, Fit Width & Touch Panning:** Added a floating Zoom HUD (`[-] 100% [+] [Fit] [Width]`) allowing signers on phones to toggle between bird's-eye slide view and full-width reading scale with smooth horizontal touch panning (`overflow-x: auto; -webkit-overflow-scrolling: touch;`).
- **Mobile Pinch-to-Zoom Viewport Support:** Updated `<meta name="viewport">` in `sign.html` to `maximum-scale=3.0, user-scalable=yes`.
- **Cloudflare-Aware 30-Minute IP Lockout:** Defends against brute-force login attempts by tracking failed logins per client IP (`cf-connecting-ip` / `x-forwarded-for`). Blocks IP for 30 minutes (`HTTP 429 Too Many Requests`) after 10 consecutive failed attempts. Cleared immediately on successful login.
- **Free Starter Room Email OTP Verification Gate:** Prevents throwaway bot accounts from churning free starter rooms by requiring a 1-time 6-digit email OTP verification before creating the 1st free room. Pro license holders bypass OTP checks completely.
- **Zero-Dependency `.env` Loader:** Automatically reads `ROOT_DIR/.env` on server startup into `process.env`. Added `.env` and `*.env` to `.gitignore`.

### Changed
- **Authentic Ink Signature Rendering:** Removed dashed borders and backgrounds from submitted/locked signatures (`border: none; background: transparent;`) so signatures look seamless and natural like real printed ink.
- **Brand Header Polish:** Removed the "Self-Hosted" pill badge from `index.html` for a clean SaaS appearance.

---

## [1.0.1] - 2026-08-15

### Added
- **Dual-Role Authentication Model:** Signers (User B) sign 100% login-free with optional instant registration to unlock "⭐ My Saved Signature". Hosts (User A) require account to upload documents.
- **Offline Cryptographic License Keys:** Stackable duration voucher generator (`QS-PRO-30D-XXXX-YYYY`) via `scripts/generate_key.js`.
- **1 Lifetime Free Starter Room:** Free accounts get 1 lifetime starter room. Permanent deletion cleans disk files while preserving spent quota.
- **Reassuring Completion Modal:** Informs signers their signature is safely placed and it is safe to close the tab.

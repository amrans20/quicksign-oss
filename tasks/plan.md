# Implementation Plan: QuickSignPDF v1.0.7 - UI Cleanup & Direct Self-Signing Workflow

## 1. Overview
Version 1.0.7 focuses on two primary areas:
1. **UI/UX Refinement & Distraction Removal:** Clean up the Signer Document Viewer top navigation by removing promotional/support CTA buttons, shortening the target page jump button to `"Signature Page: XX"`, and cleaning up the Pricing Modal by removing 5 obsolete/confusing feature claims.
2. **Instant Self-Signing Workflow ("⚡ Direct Self-Sign & Download"):** Provide a fast, privacy-first direct signing path where guests, free users, and pro users can upload a PDF, place signatures across any page, and immediately download the stamped PDF with zero-retention server cleanup (ephemeral processing) and a clean "You Can Close this Page" status dialog.

---

## 2. Architecture & Design Decisions

### A. Signer Viewer Header Optimization (`sign.html` & `viewer.js`)
- **Action:** Remove `⭐ Pricing` and `💬 Contact Support` buttons from the signer top bar.
- **Shortened Badge:** Change `"Jump to Signature page (page 29)"` to **`"🎯 Signature Page: 29"`** (concise, mobile-friendly).
- **Pricing CTA Visibility Rules:**
  - `index.html` (Landing): Visible for Guests and Free accounts; hidden for Pro accounts (`is_pro === 1`).
  - `manage.html` (Dashboard): Visible for Free accounts; hidden for Pro accounts.
  - `sign.html` (Signer Viewer): Completely removed for all users.

### B. Pricing Modal Copy Clean-Up
- **Action:** Remove these 5 items across `index.html` and `manage.html`:
  - ❌ `Founder Concierge` (top right subtitle)
  - ❌ `3-Slot Permanent Cloud Sync`
  - ❌ `Zero OTP Gate on Rooms`
  - ❌ `Priority Founder Support`
  - ❌ `High-DPI Vector Export`
- **Resulting Features Stack:**
  - `✓ Unlimited Document Rooms`
  - `✓ Unlimited Parallel Signers`
  - `✓ Multi-Page Vector Signature Stamping`
  - `✓ Permanent Document Room Storage`

### C. Direct Self-Signing ("⚡ Direct Self-Sign & Download")
- **Landing Page CTA (`index.html`):**
  - Add secondary button below `"🚀 Create Signing Room"`:
    `"⚡ Direct Self-Sign & Download"`
    *Subtitle: "Just need your own signature? Sign & download instantly without creating a room."*
- **Viewer Component (`src/public/self-sign.html` or unified viewer mode):**
  - Uses the same high-resolution double-buffered Canvas 2D PDF.js engine (`imageSmoothingQuality = 'high'`, crisp vector rendering, zero blurriness).
  - Allows drawing, typing, or uploading signatures.
  - Allows placing multiple signatures across any page of the PDF.
  - Features a prominent `"📥 Download Signed PDF"` button in the action bar.
- **Backend Ephemeral Engine (`/api/self-sign/stamp` in `src/server.js`):**
  - Accepts `multipart/form-data` with PDF file + JSON signature coordinates and base64 signatures.
  - Stamped via `pdfService.js` using `pdf-lib`.
  - Streams binary PDF directly as `Content-Disposition: attachment; filename="signed_[name].pdf"`.
  - Guarantees immediate cleanup (`fs.rmSync(tempDir, { recursive: true, force: true })` in a `try...finally` block).
- **Success Modal Dialog:**
  - `✅ Download in Progress!`
  - `Your signed document is downloading. You can close this page.`
  - `[ 🏠 Back to QuickSign Home ]` and `[ ✕ Close ]`.

---

## 3. Risk & Mitigation Analysis
| Risk | Severity | Mitigation |
|---|---|---|
| Large PDF memory footprint during direct stamping | Low | Use streamed disk handling with deterministic cleanup in `finally` blocks. |
| Mobile layout crowding on self-sign action bar | Low | Apply existing mobile HUD styling and sticky floating bottom action bar. |
| Temporary file leakage if client disconnects | Low | Immediate cleanup on stream completion + periodic 15-minute sweep of stale `temp_selfsign_*` directories. |

---

## 4. Phase Verification Checkpoints
- **Checkpoint 1:** Signer header and pricing modal cleanups verified in browser and passing unit/E2E tests.
- **Checkpoint 2:** Direct Self-Sign workflow operational end-to-end (upload $\to$ multi-page sign $\to$ stamp $\to$ download $\to$ ephemeral disk purged).
- **Checkpoint 3:** Full 100% pass rate across test suite, version bump to `v1.0.7`, and CHANGELOG documentation.

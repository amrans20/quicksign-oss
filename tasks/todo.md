# Task List: QuickSignPDF v1.0.7

## Phase 1: Signer Header & Pricing Modal Cleanups (UI/UX)
- [x] **Task 1.1: Signer View Header Clean-up**
  - **Files:** `src/public/sign.html`, `src/public/js/viewer.js`, `src/public/css/viewer.css`
  - **Acceptance:** Remove 'Pricing' and 'Contact Support' buttons from `sign.html`. Change target page text to `"🎯 Signature Page: XX"`. Ensure header fits cleanly on mobile.
  - **Verify:** `npm test` + browser inspection on `sign.html`.

- [x] **Task 1.2: Pricing Modal Copy & Visibility Refinement**
  - **Files:** `src/public/index.html`, `src/public/manage.html`, `src/public/js/host.js`, `src/public/js/manage.js`
  - **Acceptance:** Remove `'Founder Concierge'`, `'3-Slot Permanent Cloud Sync'`, `'Zero OTP Gate on Rooms'`, `'Priority Founder Support'`, `'High-DPI Vector Export'`. Ensure Pricing button displays for Guests/Free and hides for active Pro accounts.
  - **Verify:** Open modal in `index.html` and `manage.html`; verify clean list and Pro account auth toggle.

---

## Phase 2: Direct Self-Signing Workflow Backend & Ephemeral Engine
- [x] **Task 2.1: Implement `/api/self-sign/stamp` Endpoint**
  - **Files:** `src/server.js`, `src/services/pdfService.js`
  - **Acceptance:** Accepts source PDF and signature array; renders high-precision vector stamps using `pdfService`; streams download directly to client; immediately removes ephemeral temporary files in `finally` block with 0 leftover disk footprint.
  - **Verify:** Automated test in `tests/api.test.js` exercising the `/api/self-sign/stamp` endpoint.

---

## Phase 3: Direct Self-Signing Frontend & Success Modal
- [x] **Task 3.1: Homepage "⚡ Direct Self-Sign & Download" Button**
  - **Files:** `src/public/index.html`, `src/public/js/host.js`, `src/public/css/style.css`
  - **Acceptance:** Render secondary button below "Create Signing Room" with subtitle badge. When clicked with selected PDF, seamlessly transitions to Self-Sign Studio.
  - **Verify:** Click button on landing page; verify navigation into Self-Sign Studio.

- [x] **Task 3.2: Self-Sign Studio & High-DPI Canvas Interaction**
  - **Files:** `src/public/self-sign.html`, `src/public/js/selfSign.js`, `src/public/css/viewer.css`
  - **Acceptance:** PDF rendered with high-DPI crisp Canvas 2D; user can draw/type/upload signature and place across multiple pages; prominent "📥 Download Signed PDF" button.
  - **Verify:** Test placing signatures on multiple pages and zooming.

- [x] **Task 3.3: Post-Download Success Modal & Redirect**
  - **Files:** `src/public/self-sign.html`, `src/public/js/selfSign.js`
  - **Acceptance:** On clicking download, show "✅ Download in Progress! Your signed document is downloading. You can close this page." modal with "🏠 Back to QuickSign Home" button.
  - **Verify:** Download triggers file save and modal renders correctly.

---

## Phase 4: Verification, Version Bump & Documentation
- [x] **Task 4.1: Automated Test Suite Expansion**
  - **Files:** `tests/api.test.js`, `tests/browserE2E.test.js`
  - **Acceptance:** Add test cases for direct self-signing, header button removals, and pricing modal updates. Ensure 100% test pass rate.
  - **Verify:** Run `npm test`.

- [x] **Task 4.2: Release Bump & Documentation**
  - **Files:** `package.json`, `CHANGELOG.md`
  - **Acceptance:** Bump version to `1.0.7`, write detailed CHANGELOG notes following Keep-a-Changelog standard.
  - **Verify:** Verify `package.json` version and changelog formatting.

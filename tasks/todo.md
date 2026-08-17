# QuickSignPDF v1.0.4 Task Checklist

## Phase 1: Storage Layer, Backend API & Repository Cleanup
- [x] **Task 1: Database Migration & 3-Slot Signature Support**
  - Acceptance: `users.saved_signatures` (JSON array of 3 slots) in `database.js`, `rooms.target_page` is optional/nullable.
  - Verify: Database unit tests pass.
  - Files: `src/database.js`
- [x] **Task 2: API Endpoints, Version Bump (v1.0.4) & `sample-tele` Folder Removal**
  - Acceptance: `package.json` and `CHANGELOG.md` bumped to `v1.0.4`. `/api/auth/saved-signature` supports slots 1-3. `/api/rooms` accepts optional `targetPage`. Email sender updated to `QuickSignPDF`. `sample-tele/` folder deleted.
  - Verify: Test endpoints via `node --test tests/api.test.js`.
  - Files: `package.json`, `CHANGELOG.md`, `src/server.js`, `src/emailService.js`

## Checkpoint 1: Storage & Backend Foundation Complete

## Phase 2: Canvas Bug Fix & 3-Slot Signature Pad UI
- [x] **Task 3: Canvas Drawing Bug Fix**
  - Acceptance: Canvas drawing works reliably after viewing saved signature tab; dimension collapse and scale transform bugs eliminated.
  - Verify: Open modal in saved tab, switch to draw tab, draw stroke.
  - Files: `src/public/js/signaturePad.js`
- [x] **Task 4: 3-Slot Multi-Signature UI Component**
  - Acceptance: "Saved" tab displays Slot 1, Slot 2, Slot 3 cards with thumbnail preview, 1-click select, active borders, and replace/delete options.
  - Verify: Save signatures to slots 1, 2, 3 and verify switching.
  - Files: `src/public/sign.html`, `src/public/js/signaturePad.js`, `src/public/css/viewer.css`

## Checkpoint 2: Signature Pad & Canvas Complete

## Phase 3: Signer Experience, Continuous Signing & Optional Target Page
- [x] **Task 5: Smart Signer Completion Modal & Continuous Signing**
  - Acceptance: Pro users do not see upsell pitch on completion. "✍️ Sign Another Page" restores signature placement bar without page refresh. Optional target page starts document at Page 1.
  - Verify: Test signing multiple pages continuously; test Pro vs Free user completion modals.
  - Files: `src/public/sign.html`, `src/public/js/viewer.js`, `src/public/css/viewer.css`
- [x] **Task 6: Host Room Creation Form & Dashboard**
  - Acceptance: Designated signature page input is optional with empty default. Dashboard displays room page details correctly.
  - Verify: Upload PDF without specifying page number and verify creation.
  - Files: `src/public/index.html`, `src/public/js/host.js`

## Checkpoint 3: Signer & Host Workflows Complete

## Phase 4: Mobile Header Overhaul & Global Rebranding
- [x] **Task 7: Mobile Header Overhaul & QuickSignPDF Brand UI**
  - Acceptance: Brand updated to `QuickSignPDF`. Header displays "💬 Contact Support" without line wrapping collisions on mobile screens ($\le 640\text{px}$).
  - Verify: Test mobile viewport ($360\text{px} - 400\text{px}$) in DevTools.
  - Files: `src/public/index.html`, `src/public/sign.html`, `src/public/manage.html`, `src/public/css/style.css`

## Checkpoint 4: UI & Mobile Polish Complete

## Phase 5: Automated Testing & Verification
- [x] **Task 8: Test Suite Updates & Regression Testing**
  - Acceptance: All test suites updated for QuickSignPDF v1.0.4 and passing at 100%. `PROJECT_KNOWLEDGE.md` updated to `v1.0.4`.
  - Verify: `npm test` passes 100%.
  - Files: `tests/*.test.js`, `PROJECT_KNOWLEDGE.md`

## Checkpoint 5: Release Verification Complete
- [x] All 8 tasks complete
- [x] Test suites passing (100% - 11/11 tests)

# Centered 2-Line Name & Role Task Checklist

## Phase 1: PDF Vector Engine (pdfService.js)
- [x] **Task 1: Exact Mathematical Text Centering & 2-Line Layout in PDF**
  - Acceptance: Name is centered on Line 1 (Helvetica-Bold, 8.5pt); Role is centered on Line 2 (Helvetica, 7.5pt, if present).
  - Verify: Run `node --test tests/pdfService.test.js`
  - Files: `src/pdfService.js`

## Checkpoint 1: PDF Engine Verification

## Phase 2: Live Signing Viewer Overlay (viewer.js & viewer.css)
- [x] **Task 2: Web Viewer Live Overlay Mirroring & CSS Centering**
  - Acceptance: `.existing-signature-label` renders centered 2-line text below locked signatures; `.active-placement-chip` renders centered 2-line placement badge.
  - Verify: Test live overlay in browser viewer.
  - Files: `src/public/js/viewer.js`, `src/public/css/viewer.css`

## Checkpoint 2: Web Viewer Verification

## Phase 3: Modal UI & Automated Testing
- [x] **Task 3: Signature Modal Label Polish & Automated Test Suite**
  - Acceptance: Modal label updated to "Print Name & Role text under signature"; automated tests pass 100%.
  - Verify: Run `npm test`
  - Files: `src/public/sign.html`, `tests/pdfService.test.js`

## Checkpoint 3: Complete Verification
- [x] All tasks completed
- [x] Test suites passing (100% - 12/12 tests)

# Implementation Plan: Centered 2-Line Name & Role Under Signature

## Overview
Ensure that when a signer enables "Print Name & Role text under signature", their name and role appear centered directly below the signature graphic in both the generated PDF and the live web signing viewer.

## Task List

### Phase 1: PDF Vector Engine (pdfService.js)
- [ ] **Task 1: Exact Mathematical Text Centering & 2-Line Layout in PDF**
  - Acceptance: Name is centered on Line 1 (Helvetica-Bold, 8.5pt); Role is centered on Line 2 (Helvetica, 7.5pt, if present). Clean when unchecked.
  - Files: `src/pdfService.js`

### Checkpoint: PDF Stamping Math
- [ ] Run `node --test tests/pdfService.test.js`

### Phase 2: Live Signing Viewer Overlay (viewer.js & viewer.css)
- [ ] **Task 2: Web Viewer Live Overlay Mirroring & CSS Centering**
  - Acceptance: `.existing-signature-label` renders centered 2-line text below locked signatures; `.active-placement-chip` renders centered 2-line placement badge.
  - Files: `src/public/js/viewer.js`, `src/public/css/viewer.css`

### Phase 3: Modal UI & Automated Testing
- [ ] **Task 3: Signature Modal Label Polish & Automated Test Suite**
  - Acceptance: Modal label updated to "Print Name & Role text under signature"; automated tests pass 100%.
  - Files: `src/public/sign.html`, `tests/pdfService.test.js`

### Checkpoint: Release Verification
- [ ] All test suites pass (100%)

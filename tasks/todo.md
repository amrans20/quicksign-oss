# PDF Sharpness & Cancel Placement Task Checklist

## Phase 1: High-Fidelity PDF.js 1:1 Rendering (viewer.js & viewer.css)
- [x] **Task 1: Exact Native Pixel-Grid PDF Rendering**
  - Acceptance: Use native `outputScale = window.devicePixelRatio || 1` with PDF.js transform matrix; apply contrast-optimized CSS rules to `.pdf-canvas`.
  - Verify: Test sharpness at 100%, 125%, 150%, 200% zoom levels.
  - Files: `src/public/js/viewer.js`, `src/public/css/viewer.css`

## Checkpoint 1: PDF Viewer Sharpness

## Phase 2: Cancel Placement Flow (sign.html, viewer.css, viewer.js)
- [x] **Task 2: Action Bar & On-Chip Cancel Implementation**
  - Acceptance: `#btnCancelPlacement` and `.chip-cancel-btn` allow canceling placement and immediately restore `"✍️ Add My Signature"`.
  - Verify: Test cancellation from both action bar and on-chip handle.
  - Files: `src/public/sign.html`, `src/public/css/viewer.css`, `src/public/js/viewer.js`

## Checkpoint 2: Release Verification
- [x] All tasks completed
- [x] Test suites passing (100% - 12/12 tests)

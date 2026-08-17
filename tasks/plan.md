# Implementation Plan: Crystal-Sharp PDF Rendering & Cancel Placement Flow

## Overview
Eliminate fractional downsampling blur in the PDF viewer with exact 1:1 physical pixel grid rendering, and introduce a 1-tap cancel mechanism before signature submission.

## Task List

### Phase 1: High-Fidelity PDF.js 1:1 Rendering (viewer.js & viewer.css)
- [ ] **Task 1: Exact Native Pixel-Grid PDF Rendering**
  - Acceptance: Use native `outputScale = window.devicePixelRatio || 1` with PDF.js transform matrix; apply contrast-optimized CSS rules to `.pdf-canvas`.
  - Files: `src/public/js/viewer.js`, `src/public/css/viewer.css`

### Checkpoint 1: PDF Viewer Sharpness
- [ ] Run automated tests and verify rendering logic.

### Phase 2: Cancel Placement Flow (sign.html, viewer.css, viewer.js)
- [ ] **Task 2: Action Bar & On-Chip Cancel Implementation**
  - Acceptance: `#btnCancelPlacement` and `.chip-cancel-btn` allow canceling placement and immediately restore `"✍️ Add My Signature"`.
  - Files: `src/public/sign.html`, `src/public/css/viewer.css`, `src/public/js/viewer.js`

### Checkpoint 2: Release Verification
- [ ] Run full test suite (`npm test`).

# Implementation Plan: Restore v1.0.3 Crystal-Sharp 2.5x PDF Viewer Pipeline

## Overview
Restore the exact High-DPI 2.5x resolution floor architecture from v1.0.3 into the PDF viewer to guarantee razor-sharp text clarity.

## Task List

### Phase 1: Restore High-DPI 2.5x Pipeline (viewer.js & viewer.css)
- [ ] **Task 1: Restore 2.5x `renderViewport` & Clean Canvas CSS**
  - Acceptance: `renderViewport` uses `minRenderScale = 2.5` and `dpr = Math.max(window.devicePixelRatio || 1, 2)`; `.pdf-canvas` uses standard clean CSS without `crisp-edges`.
  - Files: `src/public/js/viewer.js`, `src/public/css/viewer.css`

### Checkpoint 1: Visual Sharpness
- [ ] Verify test suite passes with `renderViewport` restored.

### Phase 2: Automated Test Verification
- [ ] **Task 2: Test Suite Verification**
  - Acceptance: Update `tests/browserE2E.test.js`; verify 100% test pass rate.
  - Files: `tests/browserE2E.test.js`

### Checkpoint 2: Release Verification
- [ ] All test suites pass (100%)

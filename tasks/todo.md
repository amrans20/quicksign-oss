# Restore v1.0.3 PDF Sharpness Task Checklist

## Phase 1: Restore High-DPI 2.5x Pipeline (viewer.js & viewer.css)
- [x] **Task 1: Restore 2.5x `renderViewport` & Clean Canvas CSS**
  - Acceptance: `renderViewport` uses `minRenderScale = 2.5` and `dpr = Math.max(window.devicePixelRatio || 1, 2)`; `.pdf-canvas` uses clean CSS without `crisp-edges`.
  - Verify: Run `npm test`
  - Files: `src/public/js/viewer.js`, `src/public/css/viewer.css`

## Checkpoint 1: Visual Sharpness

## Phase 2: Automated Test Verification
- [x] **Task 2: Test Suite Verification**
  - Acceptance: Update `tests/browserE2E.test.js`; verify 100% test pass rate.
  - Verify: Run `npm test`
  - Files: `tests/browserE2E.test.js`

## Checkpoint 2: Release Verification
- [x] All tasks completed
- [x] Test suites passing (100% - 12/12 tests)

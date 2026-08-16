# Implementation Plan: Ultra-Crisp High-Fidelity PDF & Mobile Readability

Eliminate blocky pixelation (from nearest-neighbor sampling) and resolution loss on landscape slides (from low baseScale compression) by establishing a minimum $2.5\times$ hardware rasterization floor, restoring GPU subpixel anti-aliasing, and adding a 1-tap "Fit Width" mobile reading preset.

## User Review Required

> [!NOTE]
> - **Anti-Aliasing Restoration:** Removing `image-rendering: crisp-edges` fixes the blocky pixelation and jagged staircase edges shown in Image 2.
> - **Resolution Floor (2.5x Minimum):** Guarantees that embedded terminal screenshots, small monospace fonts, and tables retain 100% native vector detail even when compressed into a 360px mobile viewport (Image 3).
> - **Fit Width Preset:** Adds a convenient 1-tap toggle for mobile signers to immediately expand wide landscape slides to full reading width with smooth horizontal panning.

---

## Proposed Changes

### Phase 1: Canvas Pipeline & Anti-Aliasing Fix

#### [MODIFY] [`src/public/css/viewer.css`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/css/viewer.css)
- Remove `image-rendering: -webkit-optimize-contrast` and `crisp-edges` from `.pdf-canvas` to restore GPU bicubic downsampling and eliminate blocky pixel artifacts.
- Update `.viewer-zoom-hud` styles to accommodate `Fit Page` and `Fit Width` controls cleanly on mobile.

#### [MODIFY] [`src/public/js/viewer.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/js/viewer.js)
- Implement `minRenderScale = 2.5` resolution floor in `renderDocumentPages()` and `applyZoom()`.
- Add `btnZoomFitWidth` listener to snap landscape slides to natural 100% reading scale.
- Maintain exact mathematical coordinate tracking on `cssViewport` for signature placement.

#### [MODIFY] [`src/public/sign.html`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/sign.html)
- Add `btnZoomFitWidth` ("Width") button to floating Zoom HUD.

---

### Phase 2: Automated Testing & Documentation

#### [MODIFY] [`tests/browserE2E.test.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/tests/browserE2E.test.js)
- Update test assertions for enhanced Zoom HUD and high-res rendering pipeline.
- Run `npm test` and verify 100% pass rate (9/9 suites).

#### [MODIFY] [`PROJECT_KNOWLEDGE.md`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/PROJECT_KNOWLEDGE.md) & [`CHANGELOG.md`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/CHANGELOG.md)
- Update architecture documentation and changelog.

---

## Verification Plan

### Automated Tests
- Execute full test runner:
  ```powershell
  npm test
  ```
- All 9 test suites must pass (100%).

### Visual / Manual Verification
- Compare rendering output against Image-1:
  1. Terminal font edges are smooth, dark navy background is clean, text has no pixel blocks.
  2. Mobile viewport at "Fit Width" renders text at readable size with smooth horizontal pan.
  3. Signature placement is accurate across all zoom levels.

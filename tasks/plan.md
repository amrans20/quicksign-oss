# Implementation Plan: High-DPI / Retina Crisp PDF Rendering

Eliminate PDF blurring on mobile and desktop by upgrading the PDF.js canvas rendering pipeline in QuickSign with a High-DPI (Retina/DPR) double-buffered viewport architecture.

## User Review Required

> [!NOTE]
> - **Zero Distortion:** Canvas dimensions are decoupled into internal hardware bitmap resolution (`cssViewport * DPR`) and CSS display size (`cssViewport`).
> - **Performance Balance:** Device Pixel Ratio is smartly capped between `2.0` and `2.5` to prevent excess GPU RAM usage on ultra-high-density mobile screens while ensuring 100% crisp vector sharpness.
> - **Coordinate Precision:** All signer coordinate calculations (`x%`, `y%`, `width%`, `height%`) remain based on CSS layout dimensions and are completely unaffected by internal DPR scaling.

---

## Proposed Changes

### Phase 1: High-DPI Canvas Rendering Engine

#### [MODIFY] [`src/public/js/viewer.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/js/viewer.js)
- Implement HiDPI resolution scaling in `renderDocumentPages()` and `applyZoom()`:
  - Calculate `dpr = Math.min(Math.max(window.devicePixelRatio || 1, 2), 2.5)`.
  - Decouple `renderViewport` (`scale * dpr`) for canvas drawing from `cssViewport` for DOM dimensions.
  - Set `canvas.width = renderViewport.width` and `canvas.height = renderViewport.height`.
  - Set `canvas.style.width = cssViewport.width + 'px'` and `canvas.style.height = cssViewport.height + 'px'`.
  - Pass `renderViewport` to `page.render({ canvasContext: context, viewport: renderViewport })`.

#### [MODIFY] [`src/public/css/viewer.css`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/css/viewer.css)
- Add canvas rendering optimizations (`image-rendering: -webkit-optimize-contrast; image-rendering: crisp-edges;`) for sharp downsampling.

---

### Phase 2: Automated Testing & Verification

#### [MODIFY] [`tests/browserE2E.test.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/tests/browserE2E.test.js)
- Verify HiDPI canvas properties and CSS styles.
- Run full test suite with `npm test` to ensure 100% pass rate.

#### [MODIFY] [`PROJECT_KNOWLEDGE.md`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/PROJECT_KNOWLEDGE.md) & [`CHANGELOG.md`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/CHANGELOG.md)
- Document High-DPI canvas rendering architecture.

---

## Verification Plan

### Automated Tests
- Run complete test suite:
  ```powershell
  npm test
  ```
- All 9 test suites must pass (100%).

### Manual Verification
- Open `/sign/room_xxx` in Chrome DevTools using mobile device emulation (e.g. Pixel 7 / iPhone 14 Pro with DPR 3.0).
- Zoom in to 150% and 200%.
- Inspect small text, tables, and signatures to confirm crystal-clear, razor-sharp vector curves without any blur.

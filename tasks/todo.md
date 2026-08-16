# Task List: High-DPI Crisp PDF Rendering

## Phase 1: High-DPI Canvas Rendering Engine
- [x] **Task 1.1**: Update `src/public/js/viewer.js` with HiDPI double-buffered rendering pipeline (`dpr`, `renderViewport`, `cssViewport`) in both initial render and zoom re-render
- [x] **Task 1.2**: Update `src/public/css/viewer.css` with canvas sharpness rules (`image-rendering`)

## Phase 2: Testing & Verification
- [x] **Task 2.1**: Update `tests/browserE2E.test.js` to assert HiDPI canvas properties
- [x] **Task 2.2**: Run `npm test` and ensure all 9 test suites pass (100%)
- [x] **Task 2.3**: Update documentation (`PROJECT_KNOWLEDGE.md`, `CHANGELOG.md`)

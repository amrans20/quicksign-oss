# Task List: Ultra-Crisp PDF & Mobile Readability

## Phase 1: Rendering Pipeline & Anti-Aliasing Fix
- [x] **Task 1.1**: Update `src/public/css/viewer.css` to remove `image-rendering: crisp-edges` (eliminating pixel blocks) and style new HUD controls
- [x] **Task 1.2**: Update `src/public/sign.html` to add `btnZoomFitWidth` to the Zoom HUD
- [x] **Task 1.3**: Update `src/public/js/viewer.js` with $2.5\times$ minimum resolution floor and `Fit Width` zoom handler

## Phase 2: Automated Testing & Verification
- [x] **Task 2.1**: Update `tests/browserE2E.test.js` with new HUD and rendering assertions
- [x] **Task 2.2**: Run `npm test` and verify 100% pass rate (9/9 suites)
- [x] **Task 2.3**: Update documentation (`PROJECT_KNOWLEDGE.md`, `CHANGELOG.md`)

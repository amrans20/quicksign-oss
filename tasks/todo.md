# Task List: Signature Image File Upload (PNG/JPG/WEBP)

## Phase 1: Modal UI & Upload Dropzone Component
- [x] **Task 1: Add Upload Tab & Dropzone in `src/public/sign.html` & `src/public/css/viewer.css`**
  - **Acceptance Criteria:**
    - Modal renders 3 tabs: `Draw`, `Type`, and `Upload Image`.
    - `#uploadSection` displays a clean drag-and-drop dropzone with file input accepting `.png, .jpg, .jpeg, .webp`.
    - Image preview area displays the loaded signature with transparent checkerboard background and remove/replace controls.
    - Includes a toggle option for "Remove White Background" for scanned paper signatures.
  - **Verification:** UI renders cleanly across desktop and mobile without breaking existing tabs. ✔️

## Phase 2: Client Image Processing & Controller
- [x] **Task 2: Implement File Loading, Transparency Filter & Auto-Crop in `src/public/js/signaturePad.js`**
  - **Acceptance Criteria:**
    - Supports both drag & drop and file picker selection with type and file size validation (max 10MB).
    - Offscreen canvas converts JPG/opaque images to crisp transparent PNG when white background removal is active.
    - `trimCanvas` auto-crops bounding box to exact ink bounds and computes natural `aspectRatio`.
    - Emits standard signature payload to `onSignatureReady` without altering downstream placement or API logic.
  - **Verification:** Uploaded signature is placed on PDF overlay with correct aspect ratio and transparent background. ✔️

## Phase 3: Testing & Verification
- [x] **Task 3: Automated E2E Tests & Stamping Verification**
  - **Acceptance Criteria:**
    - `tests/browserE2E.test.js` verifies the 3 tabs, upload dropzone elements, and upload flow.
    - All tests in `npm test` pass with 100% success rate.
  - **Verification:** `npm test` runs with 0 errors (5/5 tests passed). ✔️

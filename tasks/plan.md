# Implementation Plan: Signature Image File Upload (PNG/JPG/WEBP)

## Overview
Enable document signers to upload pre-existing signature image files (PNG, JPG, JPEG, WEBP) in addition to drawing or typing cursive text, with automatic ink-trimming and smart background transparency.

## Architecture Decisions
1. **Zero Backend / Database Impact:**
   - Image reading, format conversion (JPG -> PNG), white-background transparency filtering, and auto-cropping happen in the client-side offscreen canvas.
   - The output emitted is a standard cropped PNG Data URL with exact `aspectRatio`.
2. **Three-Tab Modal Navigation:**
   - `[ Draw Signature ] [ Type Signature ] [ Upload Image ]`
3. **Smart White-Background Transparency Filter:**
   - Converts photo/scan white pixels to transparent alpha while keeping dark ink crisp and clear.
4. **Auto-Cropping (`trimCanvas`):**
   - Automatically removes surrounding whitespace around the signature graphic to lock exact bounding box aspect ratio.

---

## Task Breakdown

### Phase 1: Modal UI & Upload Dropzone Component
- [ ] **Task 1: Add Upload Tab & Dropzone in `src/public/sign.html` & `src/public/css/viewer.css`**
  - Add 3rd tab `#tabUpload` and `#uploadSection`.
  - Style drag-and-drop dropzone, file input, image preview container, and transparency toggle.

### Phase 2: Client Image Processing & Controller
- [ ] **Task 2: Implement File Reader, Transparency Filter & Auto-Crop in `src/public/js/signaturePad.js`**
  - Handle drag-and-drop & file selection for PNG, JPG, JPEG, WEBP.
  - Offscreen canvas rasterization with smart luminance threshold transparency filter.
  - Run `trimCanvas` on uploaded image and emit standard PNG Data URL + `aspectRatio`.

### Phase 3: Testing & Verification
- [ ] **Task 3: Automated E2E Tests & Stamping Verification**
  - Update `tests/browserE2E.test.js` to test 3-tab modal and image upload pipeline.
  - Run `npm test` to ensure 100% test pass rate.

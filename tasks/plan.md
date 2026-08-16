# Implementation Plan: QuickSign v1.0.2

Enhance QuickSign with Cloudflare-aware 30-minute IP rate limiting for failed logins, mobile PDF viewer zoom controls & pan for signers, clean natural rendering for locked signatures, Free room OTP verification gating (Pro bypass), and UI branding refinements.

## User Review Required

> [!NOTE]
> - **IP Lockout Threshold:** 10 consecutive failed login attempts locks the IP for 30 minutes (`HTTP 429`). Successful login instantly clears the counter.
> - **Zero-Friction for Signers & Pro Users:** Document signers (User B) remain 100% login-free and OTP-free. Pro license holders bypass OTP verification when creating rooms. Free users verify their email via OTP once before creating their 1 starter free room.
> - **Gmail Configuration:** Environment variables `GMAIL_USER` and `GMAIL_APP_PASSWORD` are loaded automatically from `.env` in the root folder, and `.env` is ignored by `.gitignore`.

## Proposed Changes

---

### Phase 1: Environment, Config & Security Foundation

#### [MODIFY] [`.gitignore`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/.gitignore)
- Ensure `.env` and `*.env` are ignored.

#### [MODIFY] [`src/config.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/config.js)
- Add zero-dependency `.env` file loader from project `ROOT_DIR` into `process.env`.

#### [MODIFY] [`package.json`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/package.json)
- Bump version from `1.0.1` to `1.0.2`.

#### [MODIFY] [`src/server.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/server.js)
- Add Cloudflare-aware IP rate limiting logic:
  - Extract real IP from `cf-connecting-ip`, `x-forwarded-for`, or `socket.remoteAddress`.
  - Block IP for 30 minutes after 10 failed login attempts with `429 Too Many Requests`.
  - Reset counter on successful login.
- Add OTP requirement for Free users creating a room:
  - Check if user is on `free` tier and `is_email_verified === 0`.
  - Provide `/api/auth/send-room-otp` and verify OTP during room creation.
  - Pro users (`isProActive === true`) create rooms directly with zero OTP check.

---

### Phase 2: Signer PDF Viewer Mobile Zoom & Clean Signature Display

#### [MODIFY] [`src/public/sign.html`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/sign.html)
- Allow viewport scaling: `maximum-scale=3.0, user-scalable=yes`.
- Add floating / topbar Zoom controls: `[-]`, `Zoom %`, `[+]`, `[Fit Width]`.

#### [MODIFY] [`src/public/css/viewer.css`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/css/viewer.css)
- Enable smooth horizontal and vertical scrolling/panning in `.pdf-container`.
- Remove green dashed box and background on `.existing-signature-chip` (`border: none; background: transparent;`) so locked signatures render as clean authentic ink.
- Add styling for the Mobile Zoom HUD toolbar.

#### [MODIFY] [`src/public/js/viewer.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/js/viewer.js)
- Implement zoom level controller (`Fit`, `100%`, `125%`, `150%`, `200%`).
- Re-scale / re-render canvas or apply zoom transform while preserving exact normalized `x%`, `y%` coordinates.

---

### Phase 3: Host UI & Branding Refinements

#### [MODIFY] [`src/public/index.html`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/index.html)
- Remove `<span class="brand-badge">Self-Hosted</span>` pill from the top-left header.
- Add OTP verification modal for Free tier room creation if user's email is not yet verified.

#### [MODIFY] [`src/public/js/host.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/src/public/js/host.js)
- Handle Free room OTP challenge seamlessly if server returns `{ requiresEmailVerification: true }`.

---

### Phase 4: Automated Testing & Verification

#### [MODIFY] [`tests/core.test.js`](file:///d:/Downloads/chrome/sidehustle/onlinesignature/tests/core.test.js) & new/updated test suites
- Test IP lockout: 10 failed logins -> 429 Too Many Requests -> reset on valid login.
- Test Free user OTP gate vs Pro user direct room creation.
- Test aspect ratio and coordinate precision across viewer zooms.

---

## Verification Plan

### Automated Tests
- Run full test suite:
  ```powershell
  npm test
  ```
- All tests must pass (100%).

### Manual Verification
- **Mobile Viewport & Zoom**: Open `/sign/room_xxx` in mobile emulation mode (Chrome DevTools), zoom in to 150%/200%, pan horizontally, place signature, and lock. Verify signature appears without dashed borders.
- **Header Branding**: Verify "Self-Hosted" badge is gone on `index.html`.
- **IP Lockout**: Simulate 10 failed logins with wrong password, verify 30-minute lockout HTTP 429 response.

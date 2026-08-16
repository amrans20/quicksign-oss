# Task List: QuickSign v1.0.2

## Phase 1: Environment, Config & Security Foundation
- [x] **Task 1.1**: Update `.gitignore` and implement zero-dependency `.env` loader in `src/config.js`
- [x] **Task 1.2**: Implement Cloudflare-aware 30-minute IP Lockout for 10 failed logins in `src/server.js`
- [x] **Task 1.3**: Implement Free Room Creation Email OTP Verification Gate in `src/server.js` (Pro users bypass)

## Phase 2: Signer Mobile Zoom & Signature Clean Render
- [x] **Task 2.1**: Update `src/public/sign.html` viewport meta tag to enable pinch-zoom (`maximum-scale=3.0, user-scalable=yes`) and add Zoom HUD controls
- [x] **Task 2.2**: Update `src/public/css/viewer.css` for horizontal/vertical pan support, Zoom HUD styling, and seamless borderless locked signatures
- [x] **Task 2.3**: Update `src/public/js/viewer.js` with dynamic zoom engine (Fit, 100%, 125%, 150%, 200%) preserving coordinate accuracy

## Phase 3: Host UI & Branding Refinements
- [x] **Task 3.1**: Remove "Self-Hosted" badge in `src/public/index.html`
- [x] **Task 3.2**: Add OTP confirmation modal in `src/public/index.html` & `src/public/js/host.js` for Free user room creation

## Phase 4: Automated Testing & Version Bump
- [x] **Task 4.1**: Bump version to `1.0.2` in `package.json`
- [x] **Task 4.2**: Add unit and integration tests for IP lockout, OTP gating, and mobile zoom
- [x] **Task 4.3**: Run `npm test` and verify 100% test pass rate (9/9 passing)
- [x] **Task 4.4**: Update documentation (`PROJECT_KNOWLEDGE.md`, `README.md`, `CHANGELOG.md`)

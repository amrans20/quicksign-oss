# Task Checklist: QuickSign v1.0.1

## Phase 1: Foundation & Data Layer
- [ ] Task 1: Dependencies & Database Schema Migration (`package.json`, `src/database.js`)
- [ ] Task 2: Core Auth, Email & License Services (`src/authService.js`, `src/emailService.js`, `src/licenseService.js`)
- [ ] Checkpoint 1: Foundation verification (schema, password hashing, key generation)

## Phase 2: API Endpoints & Quota Middleware
- [ ] Task 3: Auth & OTP API Endpoints (`/api/auth/*` routes in `src/server.js`)
- [ ] Task 4: License Redemption, Quota Enforcement & Saved Signatures (`/api/license/*`, `checkUploadQuota`)
- [ ] Checkpoint 2: API verification (auth cookies, quota enforcement, key redemption)

## Phase 3: Frontend UI & Signer Viral Loop
- [ ] Task 5: Auth Dialogs & Navigation Bar (`src/public/index.html`, `src/public/css/style.css`, `src/public/js/host.js`)
- [ ] Task 6: Signer Reusable Signature Tab & Viral Completion Screen (`src/public/sign.html`, `src/public/js/signaturePad.js`, `src/public/js/viewer.js`)
- [ ] Task 7: Host Management Dashboard & Room History (`src/public/manage.html`, `src/public/js/manage.js`)
- [ ] Checkpoint 3: UI & UX verification (1-click saved signature, reassuring post-sign copy, license modal)

## Phase 4: Admin Tools & Testing
- [ ] Task 8: License Key Generator CLI Tool (`scripts/generate_key.js`)
- [ ] Task 9: Automated Test Suite & Regression Verification (`tests/auth.test.js`, `tests/license.test.js`, `npm test`)
- [ ] Final Checkpoint: All 9 tasks verified, 100% tests passing, ready for merge to main

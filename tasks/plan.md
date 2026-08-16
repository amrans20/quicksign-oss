# Implementation Plan: QuickSign v1.0.1 (Auth, Dual-Role SaaS & License Monetization)

## Overview
Transform QuickSign from an unauthenticated single-tenant tool into a multi-tier SaaS platform. Signers (User B) remain 100% frictionless with zero login required to sign documents (plus an optional free account to save & stamp signatures in 1 click). Document Hosts (User A) have authenticated accounts with optional email OTP verification, 1 lifetime free starter room, and instant account upgrades via stackable license/voucher codes (`expires_at`).

---

## Architecture Decisions
1. **Zero-C++ Auth Dependencies:** Use `bcryptjs` and native Node `crypto` to guarantee 100% cross-platform compatibility across Windows and Ubuntu without native compile toolchain issues.
2. **Session Security:** Use signed `httpOnly` cookies (`cookie-parser`) with server-side session/token verification to prevent XSS credential theft.
3. **Frictionless Signer Growth Loop:** Signers (User B) never hit a login wall. Post-signing screen offers instant signature saving and displays clear reassurance copy: *"Your signature has been securely placed on the document. You're all done — it is completely safe to close this page."*
4. **Lifetime Free Quota Model:** Free accounts get 1 lifetime starter room (`lifetime_rooms_used < 1`). Deleting the room cleans up VPS disk space, but lifetime counter remains spent to prevent infinite free churn.
5. **License Key Monetization Engine:** Custom offline-capable voucher system (`QS-PRO-30D-XXXX-YYYY`) that adds days to `users.expires_at`, enabling immediate payment collection via Bank Transfer, PayPal, or QRIS before integrating heavy payment gateways.
6. **Lightweight OTP Delivery:** Gmail SMTP via `nodemailer` with a 60-second frontend resend cooldown and 10-minute code expiry (used only when user explicitly enables 2FA in settings or requests password reset).

---

## Dependency Graph
```
Database Schema (users, license_keys, otp_tokens)
    │
    ├── Backend Services (authService, emailService, licenseService)
    │       │
    │       ├── Auth & License REST Endpoints (/api/auth/*, /api/license/*, /api/rooms/*)
    │       │       │
    │       │       ├── Express Auth & Room Quota Middleware (requireAuth, checkUploadQuota)
    │       │       │       │
    │       │       │       └── Frontend UI Integration (index.html, sign.html, manage.html)
    │       │       │
    │       │       └── CLI Tools (scripts/generate_key.js)
    │       │
    │       └── Test Suites (tests/auth.test.js, tests/license.test.js)
```

---

## Detailed Task Breakdown

### Phase 1: Foundation & Data Layer

#### Task 1: Dependencies & Database Schema Migration
**Description:** Install pure-JS auth/session/mailer dependencies and extend the SQLite database schema with tables for users, license keys, OTP tokens, and room ownership.
**Acceptance criteria:**
- [ ] `bcryptjs`, `cookie-parser`, and `nodemailer` are installed in `package.json`.
- [ ] SQLite tables `users`, `license_keys`, `otp_tokens` exist with WAL mode.
- [ ] `rooms` table includes `host_user_id` and `UserModel`, `LicenseModel`, `OtpModel` methods are exported in `src/database.js`.
**Verification:**
- [ ] `node -e "import('./src/database.js').then(m => console.log(m.UserModel ? 'DB OK' : 'DB FAIL'))"`
**Dependencies:** None
**Files likely touched:**
- `package.json`
- `src/database.js`
**Estimated scope:** Small (2 files)

---

#### Task 2: Core Auth, Email & License Services
**Description:** Build modular backend services for password hashing/verification, session cookie tokens, email OTP generation via Nodemailer, and stackable license key generation/redemption.
**Acceptance criteria:**
- [ ] `authService.js` safely hashes passwords with `bcryptjs` and signs/verifies session tokens.
- [ ] `emailService.js` formats and sends 6-digit OTP emails (with console fallback when SMTP is unconfigured).
- [ ] `licenseService.js` generates cryptographically secure keys and calculates stackable `expires_at` dates.
**Verification:**
- [ ] Service unit verification script executes without errors.
**Dependencies:** Task 1
**Files likely touched:**
- `src/authService.js`
- `src/emailService.js`
- `src/licenseService.js`
**Estimated scope:** Medium (3 files)

---

### 🔍 Checkpoint: Foundation
- [ ] Database tables initialize cleanly with WAL mode.
- [ ] Password hashing, OTP generation, and key redemption functions pass isolated unit checks.

---

### Phase 2: API Endpoints & Quota Middleware

#### Task 3: Auth & OTP API Endpoints
**Description:** Implement Express authentication endpoints for instant registration (User B without OTP), Google OAuth, login, logout, session check (`/api/auth/me`), and optional OTP 2FA toggles.
**Acceptance criteria:**
- [ ] `POST /api/auth/register` creates free user account and sets 30-day `httpOnly` session cookie.
- [ ] `POST /api/auth/login` authenticates user and sets session cookie.
- [ ] `GET /api/auth/me` returns sanitized user profile (id, email, tier, expires_at, lifetime_rooms_used, saved_signature).
- [ ] `POST /api/auth/logout` clears session cookie.
**Verification:**
- [ ] `tests/auth.test.js` passes registration, login, session inspection, and logout tests.
**Dependencies:** Task 1, Task 2
**Files likely touched:**
- `src/server.js`
- `tests/auth.test.js`
**Estimated scope:** Medium (2 files)

---

#### Task 4: License Redemption, Room Quota & Deletion Middleware
**Description:** Implement endpoints for redeeming license keys, saving reusable signer signatures, enforcing the 1-lifetime-room quota, and permanent room deletion with disk file scrubbing.
**Acceptance criteria:**
- [ ] `POST /api/license/redeem` validates key code, extends `users.expires_at`, and marks key redeemed.
- [ ] `POST /api/auth/saved-signature` saves base64/PNG signature raster for 1-click stamping.
- [ ] `POST /api/rooms` enforces 1 lifetime free room (`lifetime_rooms_used < 1`) or active Pro license (`expires_at > NOW()`).
- [ ] `GET /api/rooms/my-rooms` returns the logged-in host's created rooms.
- [ ] `DELETE /api/rooms/:id` permanently deletes uploaded PDFs, signatures, and DB rows for the room owner.
**Verification:**
- [ ] `tests/license.test.js` passes quota blocking, license redemption, and room deletion tests.
**Dependencies:** Task 3
**Files likely touched:**
- `src/server.js`
- `src/database.js`
- `tests/license.test.js`
**Estimated scope:** Medium (3 files)

---

### 🔍 Checkpoint: API & Quotas
- [ ] Auth endpoints issue secure cookies and return user profiles.
- [ ] 1-free-room quota is enforced strictly for free accounts; active license codes unlock unlimited uploads.
- [ ] Deleting rooms permanently scrubs files from VPS disk.

---

### Phase 3: Frontend UI & Signer Viral Loop

#### Task 5: Auth Dialogs & Navigation Bar (`index.html`)
**Description:** Integrate a modern header navigation bar with user avatar / status badge, and an accessible modal for Login, Sign Up, Google OAuth, and License Key redemption.
**Acceptance criteria:**
- [ ] Top bar displays `[ Sign In / Sign Up ]` for guests, and `[ 👤 Account (Free / Pro) | Logout ]` when logged in.
- [ ] Auth modal allows switching between Login, Registration, and License Key redemption.
- [ ] Quota alert displays remaining status (1 Free Room Left / Pro Active / Upgrade Required).
**Verification:**
- [ ] Browser rendering verified: modal opens smoothly, handles inputs, and updates navbar state.
**Dependencies:** Task 3, Task 4
**Files likely touched:**
- `src/public/index.html`
- `src/public/css/style.css`
- `src/public/js/host.js`
**Estimated scope:** Medium (3 files)

---

#### Task 6: Signer Reusable Signature Tab & Reassuring Completion Screen (`sign.html`)
**Description:** Enhance `sign.html` with a 4th signature modal tab (`⭐ My Saved Signature`), a top bar sign-in shortcut, and an updated reassuring completion screen with a viral hosting CTA.
**Acceptance criteria:**
- [ ] Anonymous signers can sign with zero obstacles.
- [ ] Logged-in signers see `⭐ My Saved Signature` tab with their pre-saved signature ready for 1-click placement.
- [ ] Completion overlay displays reassuring copy:
  > *"Your signature has been securely placed on the document. You're all done — it is completely safe to close this page."*
- [ ] Viral CTA button `[ 🚀 Create Free Document Room ]` appears below the completion message.
**Verification:**
- [ ] End-to-end browser check on `sign.html` for both guest signer and authenticated signer.
**Dependencies:** Task 3, Task 4
**Files likely touched:**
- `src/public/sign.html`
- `src/public/css/viewer.css`
- `src/public/js/signaturePad.js`
- `src/public/js/viewer.js`
**Estimated scope:** Medium (4 files)

---

#### Task 7: Host Document Dashboard & Secure Room Deletion (`index.html` & `manage.html`)
**Description:** Display the host's active and sealed documents with live signer counts, 1-click link copying, manager shortcuts, and permanent deletion with confirmation.
**Acceptance criteria:**
- [ ] "My Document Rooms" list renders all host rooms with status pills (Draft, In Progress, Sealed).
- [ ] `[ 📋 Copy Link ]` copies signer URL to clipboard with visual tooltip feedback.
- [ ] `[ 🗑️ Delete Room ]` opens confirmation dialog and cleanly deletes files from disk and list.
**Verification:**
- [ ] Manual check: Create room, verify it appears in dashboard, delete it, confirm server files are gone.
**Dependencies:** Task 4, Task 5
**Files likely touched:**
- `src/public/index.html`
- `src/public/manage.html`
- `src/public/js/host.js`
- `src/public/js/manage.js`
**Estimated scope:** Medium (4 files)

---

### 🔍 Checkpoint: UI & User Experience
- [ ] Signers can sign without logging in OR sign in to stamp saved signature with 1 click.
- [ ] Post-signing screen displays reassuring copy and viral CTA.
- [ ] Hosts can manage documents, copy links, and delete rooms with 0 leftover server files.

---

### Phase 4: Admin Tools & Testing

#### Task 8: License Key Generator CLI Tool
**Description:** Provide a server-side CLI utility for generating batches of formatted activation codes to distribute to paying customers.
**Acceptance criteria:**
- [ ] `node scripts/generate_key.js --days 30 --count 5 --tier pro` outputs valid, ready-to-redeem key codes.
- [ ] Keys are stored in `license_keys` table with status `available`.
**Verification:**
- [ ] Generate a test key from CLI, redeem it via API, and verify account expiration is extended.
**Dependencies:** Task 1, Task 2
**Files likely touched:**
- `scripts/generate_key.js`
**Estimated scope:** Small (1 file)

---

#### Task 9: Automated Test Suite & Regression Verification
**Description:** Consolidate comprehensive automated tests covering authentication, session cookies, OTP, quota enforcement, key redemption, and PDF multi-user signing without regressions.
**Acceptance criteria:**
- [ ] All test files (`tests/api.test.js`, `tests/pdfService.test.js`, `tests/auth.test.js`, `tests/license.test.js`, `tests/browserE2E.test.js`) pass 100%.
- [ ] Zero lint/runtime errors.
**Verification:**
- [ ] `npm test` runs all suites and exits with code 0.
**Dependencies:** Tasks 1 through 8
**Files likely touched:**
- `tests/auth.test.js`
- `tests/license.test.js`
- `package.json`
**Estimated scope:** Medium (3 files)

---

## Risks and Mitigations
| Risk | Impact | Mitigation |
| :--- | :---: | :--- |
| **Email Deliverability Failure** | Med | If Gmail SMTP credentials are not configured in `.env`, fallback to mock OTP in development/test logs so testing never blocks. |
| **Native Dependency Compile Issues** | High | Use pure JS `bcryptjs` instead of native C++ `bcrypt` to prevent `node-gyp` compile errors on Windows/Ubuntu. |
| **Signer Drop-off from Login Walls** | High | Signing remains 100% login-free; auth is strictly optional for signers. |

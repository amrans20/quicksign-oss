# Implementation Plan: QuickSign v1.0.1 (Auth, Dual-Role SaaS & License Monetization)

## Overview
Transform QuickSign from an unauthenticated single-tenant tool into a multi-tier SaaS platform. Signers (User B) remain 100% frictionless with zero login required to sign documents (plus an optional free account to save & stamp signatures in 1 click). Document Hosts (User A) have authenticated accounts with email OTP verification, 1 free starter room, and instant account upgrades via stackable license/voucher codes (`expires_at`).

---

## Architecture Decisions
1. **Zero-C++ Auth Dependencies:** Use `bcryptjs` and native Node `crypto` to guarantee 100% cross-platform compatibility across Windows and Ubuntu without native compile toolchain issues.
2. **Session Security:** Use signed `httpOnly` cookies (`cookie-parser`) with server-side session/token verification to prevent XSS credential theft.
3. **Frictionless Signer Growth Loop:** Signers (User B) never hit a login wall. Post-signing screen offers instant signature saving and displays clear reassurance copy: *"Your signature has been securely placed on the document. You're all done — it is completely safe to close this page."*
4. **License Key Monetization Engine:** Custom offline-capable voucher system (`QS-PRO-30D-XXXX-YYYY`) that adds days to `users.expires_at`, enabling immediate payment collection via Bank Transfer, PayPal, or QRIS before integrating heavy payment gateways.
5. **Lightweight OTP Delivery:** Gmail SMTP via `nodemailer` with a 60-second frontend resend cooldown and 10-minute code expiry.

---

## Dependency Graph
```
Database Schema (users, license_keys, otp_tokens)
    │
    ├── Backend Services (authService, emailService, licenseService)
    │       │
    │       ├── Auth & License REST Endpoints (/api/auth/*, /api/license/*)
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

## Task Breakdown

### Phase 1: Foundation & Data Layer
- [ ] **Task 1: Dependencies & Database Schema Migration**
  - Add `bcryptjs`, `cookie-parser`, `nodemailer` to `package.json`.
  - Extend `src/database.js` with `users`, `license_keys`, `otp_tokens` tables and add `host_user_id` to `rooms`.
  - Add SQLite helper models: `UserModel`, `LicenseModel`, `OtpModel`.
- [ ] **Task 2: Core Auth, Email & License Services**
  - Implement `src/authService.js` (password hashing, session tokens, user validation).
  - Implement `src/emailService.js` (nodemailer Gmail transport, OTP generation & formatting).
  - Implement `src/licenseService.js` (key generation, validation, and expiration date calculation).

### 🔍 Checkpoint: Foundation
- [ ] Database tables initialize cleanly with WAL mode.
- [ ] Password hashing, OTP generation, and key redemption functions pass isolated unit checks.

---

### Phase 2: API Endpoints & Quota Middleware
- [ ] **Task 3: Auth & OTP API Endpoints**
  - `POST /api/auth/register` (Instant Email + Password, creates free User B without OTP).
  - `POST /api/auth/google` (1-click Google Sign-In with auto-verified email).
  - `POST /api/auth/login` (Verifies password, issues httpOnly session cookie).
  - `POST /api/auth/logout` (Clears session cookie).
  - `GET /api/auth/me` (Returns current user, role, verified status, expiration date, and saved signature).
  - `POST /api/auth/send-otp` & `POST /api/auth/verify-otp` (Progressive email verification triggered only when a user initiates hosting/uploading).
- [ ] **Task 4: License Redemption, Quota Enforcement & Saved Signatures**
  - `POST /api/license/redeem` (Redeems key and extends `expires_at`).
  - `POST /api/auth/saved-signature` (Save/update user's reusable signature).
  - Update `POST /api/rooms` with `checkUploadQuota` middleware:
    - Check verification: Prompt OTP if user signed up via email+password and enabled OTP.
    - Free Tier Quota: Allows **1 Lifetime Free Room** (`lifetime_rooms_used < 1`). Deleting the room deletes files from server, but lifetime quota remains spent.
    - Pro users (`expires_at > NOW()`) get unlimited rooms.

### 🔍 Checkpoint: API & Quotas
- [ ] Auth endpoints issue secure cookies and return user profiles.
- [ ] 1-free-room quota is enforced strictly for free accounts; active license codes unlock unlimited uploads.

---

### Phase 3: Frontend UI & Signer Viral Loop
- [ ] **Task 5: Auth Dialogs & Navigation Bar (`index.html`)**
  - Add clean, modern top navigation bar: `[ Sign In / Sign Up ]` ➔ `[ 👤 My Account (Pro / Free) | Logout ]`.
  - Build responsive Auth Modal (Login / Sign Up / OTP Verification / Redeem License Key tabs).
  - Add Quota Banner on Host page showing remaining free rooms or Pro expiration countdown.
- [ ] **Task 6: Signer Reusable Signature Tab & Viral Completion Screen (`sign.html`)**
  - Add top bar: `[ 👤 Sign in to use saved signature ]`.
  - In `signaturePad.js`, add 4th tab: **`⭐ My Saved Signature`** (auto-loaded when logged in).
  - Update completion screen with reassuring copy:
    > *"Your signature has been securely placed on the document. You're all done — it is completely safe to close this page."*
  - Add viral CTA below completion screen: *"Need to collect signatures on your own multi-page PDF? [🚀 Create Free Document Room]"*.
- [ ] **Task 7: Host Management Dashboard & Room History (`manage.html` & `index.html`)**
  - Display list of host's created rooms with live status badges (`Draft`, `In Progress`, `Sealed`).
  - Add "Redeem License Key" modal accessible from account settings.

### 🔍 Checkpoint: UI & User Experience
- [ ] Signers can sign without logging in OR sign in to stamp saved signature with 1 click.
- [ ] Post-signing screen displays reassuring copy and viral CTA.
- [ ] Hosts can redeem license keys to extend active subscription dates.

---

### Phase 4: Admin Tools & Testing
- [ ] **Task 8: License Key Generator CLI Tool**
  - Create `scripts/generate_key.js` allowing the host to run `node scripts/generate_key.js --days 30 --count 5` to output ready-to-sell activation codes.
- [ ] **Task 9: Automated Test Suite & Regression Verification**
  - Write comprehensive automated tests in `tests/auth.test.js` and `tests/license.test.js`.
  - Run full test suite (`npm test`) ensuring 100% pass rate.

---

## Risks and Mitigations
| Risk | Impact | Mitigation |
| :--- | :---: | :--- |
| **Email Deliverability Failure** | Med | If Gmail SMTP credentials are not configured in `.env`, fallback to mock OTP in development/test logs so testing never blocks. |
| **Native Dependency Compile Issues** | High | Use pure JS `bcryptjs` instead of native C++ `bcrypt` to prevent `node-gyp` compile errors on Windows/Ubuntu. |
| **Signer Drop-off from Login Walls** | High | Signing remains 100% login-free; auth is strictly optional for signers. |

# Implementation Plan: QuickSign v1.0.3 — Concierge Pro Licensing ($5/mo, $20/yr) & Founder Support

Provide a seamless manual monetization and founder support channel for QuickSign, introducing transparent dual pricing ($5/month vs. $20/year with 66% savings), smart pre-filled `mailto:` links to `support@example.com` with user account details, quota limit upgrade prompts, and full 365-day offline Pro key redemption.

---

## Architecture Decisions

1. **Zero-API Manual Concierge Model:** Avoids complex PayPal Business REST API overhead and merchant tax requirements. Relies on direct email communication with `support@example.com` for payments via PayPal Personal / Bank Transfer / e-Wallets.
2. **Offline Key Generation as Single Source of Truth:** Uses the existing cryptographic key generator (`scripts/generate_key.js`) for both 30-day (`QS-PRO-30D-...`) and 365-day (`QS-PRO-365D-...`) Pro vouchers.
3. **Smart `mailto:` Dynamic Pre-Fill:** Detects user account email and plan choice ($5/mo or $20/yr) in the client JS and generates URL-encoded email links to streamline ordering.
4. **Preserved Invariants:** Zero changes to Document Signer (User B) 100% login-free & OTP-free signing experience.

---

## Task Breakdown

### Phase 1: Foundation & Design Tokens

#### Task 1: Version Bump & Centralized Configuration (v1.0.3)
- **Description:** Bump project version to `1.0.3` in `package.json`, update `CHANGELOG.md`, and add centralized constants (`SUPPORT_EMAIL`, `PRICE_MONTHLY`, `PRICE_ANNUAL`) in `src/config.js`.
- **Acceptance Criteria:**
  - `package.json` has `"version": "1.0.3"`.
  - `src/config.js` exports `SUPPORT_EMAIL = 'support@example.com'`, `PRICE_MONTHLY = 5`, `PRICE_ANNUAL = 20`.
  - `CHANGELOG.md` contains a curated `[1.0.3]` section.
- **Verification:** `npm test` runs cleanly.
- **Dependencies:** None
- **Files touched:**
  - `package.json`
  - `CHANGELOG.md`
  - `src/config.js`
- **Estimated Scope:** XS (3 files)

#### Task 2: Pricing Cards & Support Badge CSS Tokens
- **Description:** Implement responsive, accessible CSS styling for the Pro pricing comparison card, best-value ribbon, tier toggle, and support badges in `src/public/css/style.css`.
- **Acceptance Criteria:**
  - Responsive layout for `.pricing-card-container`, `.pricing-tiers`, `.pricing-tier-option.recommended`, `.tier-ribbon`.
  - Clean styling for `.support-badge` and pre-filled email button.
- **Verification:** Inspect styling across mobile and desktop viewport sizes.
- **Dependencies:** Task 1
- **Files touched:**
  - `src/public/css/style.css`
- **Estimated Scope:** S (1 file)

---

### Checkpoint 1: Foundation Complete
- [ ] Version `1.0.3` configured in `package.json` and `CHANGELOG.md`.
- [ ] CSS tokens and layout classes ready.
- [ ] Automated tests pass (`npm test`).

---

### Phase 2: Host Dashboard & Quota Interception

#### Task 3: Host Dashboard "My Account" Pricing UI & Smart Mailto
- **Description:** Add the Pro pricing comparison card ($5/mo vs $20/yr) inside the "My Account" modal (`#accountModal`) in `src/public/index.html` and wire `src/public/js/host.js` to dynamically generate pre-filled `mailto:` links containing the logged-in user's email and chosen plan.
- **Acceptance Criteria:**
  - "My Account" modal shows the dual pricing card ($5/mo vs $20/yr with "Save 66%" badge).
  - Clicking "Get Pro License" opens pre-filled email to `support@example.com` with user's QuickSign email and plan selection.
  - License key redemption input is retained directly underneath for code entry.
- **Verification:** Open `index.html`, log in, open Account modal, test clicking the button and switching plan options.
- **Dependencies:** Task 2
- **Files touched:**
  - `src/public/index.html`
  - `src/public/js/host.js`
- **Estimated Scope:** S (2 files)

#### Task 4: Quota Limit Interception & Global Support Links
- **Description:** Enhance the room creation quota error handling in `src/public/js/host.js` and `src/public/index.html` so when a free host exhausts their 1 starter room, they receive an actionable Pro upgrade prompt linking to the contact form. Add global support links to navbar and footer.
- **Acceptance Criteria:**
  - Exhausted quota error presents direct CTA to upgrade or contact `support@example.com`.
  - Header and footer include a clean `Need Help? Contact support@example.com` link.
- **Verification:** Attempt creating a 2nd room on a free account and verify upgrade prompt appears.
- **Dependencies:** Task 3
- **Files touched:**
  - `src/public/index.html`
  - `src/public/js/host.js`
- **Estimated Scope:** S (2 files)

---

### Checkpoint 2: Host Dashboard & Quota Flow Complete
- [ ] Account modal has pricing comparison card with dynamic email pre-fill.
- [ ] Quota exhaustion shows upgrade prompt instead of a dead end.
- [ ] Header and footer display founder support contact.

---

### Phase 3: Signer Upsell & Document Management

#### Task 5: Signer Completion Modal Upsell & Support Contact
- **Description:** Update the completion dialog in `src/public/sign.html` to inform signers (User B) that their signature is safe, with an upsell option to start hosting with 1 free starter room or get Pro at $20/year via founder email. Add support contact link to `src/public/manage.html`.
- **Acceptance Criteria:**
  - `sign.html` completion modal offers "Start with 1 Free Document" and "Contact for Pro ($20/yr)".
  - `manage.html` header/footer includes support contact link.
- **Verification:** Open `/sign/:roomId`, submit a signature, and verify completion modal content and support links.
- **Dependencies:** Task 4
- **Files touched:**
  - `src/public/sign.html`
  - `src/public/manage.html`
- **Estimated Scope:** S (2 files)

---

### Phase 4: Automated Testing & Verification

#### Task 6: 365-Day License Arithmetic & E2E Browser Tests
- **Description:** Update `tests/license.test.js` to verify 365-day Pro license generation (`--days 365`) and redemption arithmetic. Update `tests/browserE2E.test.js` to test presence of pricing cards, mailto URL formats, and support contact links.
- **Acceptance Criteria:**
  - `tests/license.test.js` verifies 365-day key redemption sets `expires_at` ~1 year into future and unlocks room creation.
  - `tests/browserE2E.test.js` verifies pricing tiers ($5/mo, $20/yr) and support links on `index.html`, `sign.html`, and `manage.html`.
  - Full test suite passes: `npm test` (100% pass rate).
- **Verification:** Run `npm test` and ensure all test suites pass.
- **Dependencies:** Task 5
- **Files touched:**
  - `tests/license.test.js`
  - `tests/browserE2E.test.js`
  - `PROJECT_KNOWLEDGE.md`
- **Estimated Scope:** M (3 files)

---

## Checkpoint: Final Release Verification (v1.0.3)
- [ ] All 6 atomic tasks completed.
- [ ] `npm test` runs with 100% pass rate.
- [ ] Git status clean, ready for release tagging `v1.0.3`.

# QuickSign v1.0.3 Task Checklist: Concierge Pro Licensing & Support

## Phase 1: Foundation & Design Tokens
- [x] **Task 1: Version Bump & Centralized Configuration (v1.0.3)**
  - Acceptance: `package.json` bumped to `1.0.3`, `src/config.js` defines `SUPPORT_EMAIL`, `PRICE_MONTHLY`, `PRICE_ANNUAL`, `CHANGELOG.md` updated.
  - Verify: `node -e "import('./src/config.js').then(c => console.log(c.CONFIG.SUPPORT_EMAIL))"` prints `support@example.com`.
  - Files: `package.json`, `CHANGELOG.md`, `src/config.js`
- [x] **Task 2: Pricing Cards & Support Badge CSS Tokens**
  - Acceptance: Clean responsive CSS for `.pricing-card-container`, `.pricing-tiers`, `.pricing-tier-option.recommended`, `.tier-ribbon`, and `.support-badge`.
  - Verify: CSS loads without syntax errors.
  - Files: `src/public/css/style.css`

## Checkpoint 1: Foundation Complete

## Phase 2: Host Dashboard & Quota Interception
- [x] **Task 3: Host Dashboard "My Account" Pricing UI & Smart Mailto**
  - Acceptance: "My Account" modal shows $5/mo and $20/yr cards with 1-click dynamic mailto link to `support@example.com` with user's account email.
  - Verify: Click "Get Pro License" in Account modal; check generated URL.
  - Files: `src/public/index.html`, `src/public/js/host.js`
- [x] **Task 4: Quota Limit Interception & Global Support Links**
  - Acceptance: Reaching 1-room limit presents actionable Pro upgrade prompt. Header/footer display support link.
  - Verify: Creating 2nd room on free account displays upgrade prompt.
  - Files: `src/public/index.html`, `src/public/js/host.js`

## Checkpoint 2: Host Dashboard & Quota Complete

## Phase 3: Signer Upsell & Document Management
- [x] **Task 5: Signer Completion Modal Upsell & Support Contact**
  - Acceptance: `sign.html` completion modal offers "Start with 1 Free Document" and "Contact for Pro ($20/yr)". `manage.html` includes support link.
  - Verify: Submit signature, verify completion modal content.
  - Files: `src/public/sign.html`, `src/public/manage.html`

## Phase 4: Automated Testing & Verification
- [x] **Task 6: 365-Day License Arithmetic & E2E Browser Tests**
  - Acceptance: `tests/license.test.js` tests 365D keys. `tests/browserE2E.test.js` tests pricing UI, mailto links, and support badges. `PROJECT_KNOWLEDGE.md` updated to `v1.0.3`.
  - Verify: `npm test` runs with 100% pass rate (10/10 tests pass).
  - Files: `tests/license.test.js`, `tests/browserE2E.test.js`, `PROJECT_KNOWLEDGE.md`

## Checkpoint: Final Release Verification (v1.0.3)
- [x] All 6 tasks complete
- [x] 10/10 test suites passing (100%)

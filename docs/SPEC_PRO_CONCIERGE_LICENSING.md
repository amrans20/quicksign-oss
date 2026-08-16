# Spec: Concierge Pro Licensing, Pricing ($5/mo, $20/yr), & Support Integration

## 1. Assumptions

```text
ASSUMPTIONS:
1. Payments are handled via Personal PayPal / Bank Transfer / e-Wallets via direct email concierge (support@example.com).
2. No third-party payment SDK or PayPal Business API is required at this stage (zero external API dependencies).
3. The existing cryptographic offline license generator (scripts/generate_key.js) is the single source of truth for key issuance.
4. Pricing is fixed at $5 / Month (30-Day Pro key) and $20 / Year (365-Day Pro key, saving 66%).
5. Document Signers (User B) maintain 100% login-free & OTP-free access to sign documents.
6. The application runs on Node.js (ESM), Express, SQLite (better-sqlite3), and Vanilla HTML5/CSS3.
```

---

## 2. Objective

Provide a high-converting, professional, and zero-maintenance monetization and customer support interface for **QuickSign**:
1. **Clear Pricing Hierarchy:** Introduce transparent pricing tiers ($5/Month for temporary needs, $20/Year for best value).
2. **Frictionless Founder Concierge:** Connect users directly to the founder (`support@example.com`) via smart, pre-filled `mailto:` links with their account email and desired plan pre-populated.
3. **Multi-Touchpoint Conversion Funnels:**
   - **Host Account Modal:** Visual Pro tier card with pricing and 1-tap contact button.
   - **Quota Exhaustion Alert:** Actionable upgrade prompt when a free user reaches the 1-room limit.
   - **Signer Completion Modal:** Upsell banner allowing signers (User B) to become Pro hosts.
   - **Global Support Badges:** Clean, accessible support contact link in navigation and footers.
4. **Offline Key Distribution:** Founder generates keys via `scripts/generate_key.js` upon payment receipt, which users redeem instantly via the existing `/api/license/redeem` endpoint.

---

## 3. Tech Stack

* **Runtime & Backend:** Node.js (v20+ LTS) with Express (ESM).
* **Database:** SQLite (`better-sqlite3` in WAL mode).
* **Frontend:** Vanilla HTML5, Vanilla CSS3 (Design Tokens), Vanilla JavaScript (ES6+).
* **PDF Vector Engine:** `pdf-lib` & `PDF.js` (`3.11.174`).
* **Test Suite:** Native Node.js test runner (`node --test tests/*.test.js`).

---

## 4. Commands

```bash
# Start development server
npm run dev

# Run automated test suite
npm test

# Generate a 30-Day Pro Key ($5 Tier)
node scripts/generate_key.js --days 30 --tier pro

# Generate a 365-Day Pro Key ($20 Annual Tier - Best Value)
node scripts/generate_key.js --days 365 --tier pro

# Generate a batch of 5 Annual Keys for bulk distribution
node scripts/generate_key.js --days 365 --count 5 --tier pro
```

---

## 5. Project Structure & Touchpoints

```text
onlinesignature/
├── docs/
│   └── SPEC_PRO_CONCIERGE_LICENSING.md # (This Specification)
├── scripts/
│   └── generate_key.js                # Offline key generator (30D / 365D)
├── src/
│   ├── config.js                      # Centralized support email & pricing constants
│   ├── public/
│   │   ├── index.html                 # Host landing page, Pricing Card, Quota prompt, Support footer
│   │   ├── sign.html                  # Signer viewer, completion modal with Pro upsell & support
│   │   ├── manage.html                # Host document management, Pro status & support link
│   │   ├── css/
│   │   │   ├── style.css              # Pricing card, badge, and modal styles
│   │   │   └── viewer.css             # Signer completion modal styling
│   │   └── js/
│   │       ├── host.js                # Smart mailto builder & quota handler
│   │       └── viewer.js              # Signer modal actions
└── tests/
    ├── browserE2E.test.js             # E2E validation of pricing UI, support links & smart mailto
    └── license.test.js                # 30D and 365D key redemption validation
```

---

## 6. Detailed UX & UI Architecture

### A. Pricing Card Component (Host Dashboard Modal & Quota Warning)
A clean, modern SaaS pricing card rendered above/beside the license key input in `index.html`:

```html
<div class="pricing-card-container">
  <div class="pricing-badge">⭐ QuickSign Pro</div>
  <div class="pricing-tiers">
    <div class="pricing-tier-option">
      <div class="tier-name">Monthly Pass</div>
      <div class="tier-price"><span class="currency">$</span>5<span class="period"> / 30 days</span></div>
      <div class="tier-desc">Ideal for short-term projects</div>
    </div>
    <div class="pricing-tier-option recommended">
      <div class="tier-ribbon">BEST VALUE • SAVE 66%</div>
      <div class="tier-name">Annual Pro</div>
      <div class="tier-price"><span class="currency">$</span>20<span class="period"> / year</span></div>
      <div class="tier-desc">Unlimited documents all year ($1.67/mo)</div>
    </div>
  </div>
  <div class="pricing-features">
    <div>✓ Unlimited Multi-Page Document Rooms</div>
    <div>✓ Unlimited Parallel Signers per Document</div>
    <div>✓ Razor-Sharp High-DPI Vector Export</div>
    <div>✓ Zero OTP verification required for rooms</div>
  </div>
  <a href="mailto:support@example.com?..." class="btn btn-success btn-block" id="btnBuyProMailto">
    <span>📧 Get Pro License (PayPal / Transfer)</span>
  </a>
</div>
```

### B. Smart Pre-Filled `mailto:` Dynamic Constructor
In `src/public/js/host.js`, when generating the `mailto:` URL, dynamically inject the authenticated user's email:

```javascript
function generateProMailtoUrl(userEmail, selectedTier = 'annual') {
  const subject = encodeURIComponent('[QuickSign Pro] License Key Order');
  const planText = selectedTier === 'annual' 
    ? 'Annual Pro ($20 / Year - 365 Days)' 
    : 'Monthly Pro ($5 / 30 Days)';
    
  const body = encodeURIComponent(
`Hi Amran,

I would like to upgrade to QuickSign Pro:
- Selected Plan: ${planText}
- My QuickSign Account Email: ${userEmail || '(Enter your QuickSign account email)'}
- Preferred Payment: PayPal / Bank Transfer

Please send me the payment details so I can complete the transfer and receive my activation key.

Thank you!`
  );

  return `mailto:support@example.com?subject=${subject}&body=${body}`;
}
```

### C. Quota Exhaustion Prompt (`index.html`)
When a free user who already used their 1 starter room attempts to upload a second document:
* Replace the generic error message with a dedicated **Upgrade to Pro modal banner**:
  * Title: *"1 Free Starter Room Used"*
  * Message: *"Free starter accounts include 1 lifetime document room. Upgrade to Pro for unlimited multi-page rooms at $20/year or $5/month."*
  * Direct CTA: `[📧 Contact for Pro Key ($20/yr)]` and `[🔑 Redeem License Key]`.

### D. Signer Completion Modal (`sign.html`)
Update the viral completion box after a signer finishes:
```html
<div class="signer-upsell-box">
  <div class="upsell-title">📄 Need to collect signatures on your own PDF?</div>
  <div class="upsell-subtitle">Host 1 free starter room, or get Unlimited Pro for only $20/year.</div>
  <div class="upsell-actions">
    <a href="/" class="btn btn-primary btn-block">🚀 Start with 1 Free Document</a>
    <a href="mailto:support@example.com?subject=QuickSign%20Pro%20Inquiry" class="btn btn-outline btn-block btn-sm">💬 Contact Founder for Pro / Custom Invoice</a>
  </div>
</div>
```

### E. Global Support Contact Badges
* **Navigation / Header:** Unobtrusive `Need Help? Contact support@example.com` link.
* **Footer:** Clean copyright and founder support link.

---

## 7. Boundaries

| Category | Rules |
| :--- | :--- |
| **Always** | • Maintain 100% login-free & OTP-free experience for Document Signers (User B).<br>• Use URL encoding for all `mailto:` parameters.<br>• Support both 30-day (`QS-PRO-30D-...`) and 365-day (`QS-PRO-365D-...`) keys.<br>• Run the full test suite (`npm test`) before and after changes. |
| **Ask First** | • Adding external payment SDKs or merchant gateway libraries.<br>• Changing SQLite database schemas or user authentication flows.<br>• Altering pricing numbers ($5/mo and $20/yr). |
| **Never** | • Never break existing 9/9 passing tests.<br>• Never expose API secrets or hardcode payment gateway test tokens.<br>• Never block free users from redeeming valid voucher keys. |

---

## 8. Success Criteria

1. **Host Dashboard:** "My Account" modal displays the dual pricing comparison ($5/mo vs. $20/yr with "Save 66%" badge) and a 1-click `mailto:` CTA to `support@example.com`.
2. **Smart Mailto:** Clicking the contact button opens the user's default email client with recipient `support@example.com`, pre-filled subject, and user's QuickSign account email in the body.
3. **Quota Interception:** When a free user creates a 2nd room, the error UI gracefully offers the upgrade CTA and direct email link instead of a dead end.
4. **Signer Success Modal:** User B sees clear options to create 1 free document room or contact support for Pro access.
5. **Key Redemption:** Keys generated with `--days 365` grant 365 full days of Pro access and seamlessly unlock room creation without OTP.
6. **Test Suite:** `npm test` runs with **100% pass rate (all test suites passing)**.

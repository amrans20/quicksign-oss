# Implementation Plan: QuickSignPDF v1.0.4 — Rebranding, Multi-Signature Slots, Continuous Signing & Mobile UI Overhaul

Evolve QuickSign into **QuickSignPDF (`v1.0.4`)** with 3-slot signature management, canvas drawing bug fix, optional designated signature page, smart Pro signer completion flow with continuous multi-page signing, mobile header UI overhaul, and repository cleanup.

---

## Architecture Decisions

1. **Version Target:** `v1.0.4` (bumped from `v1.0.3`).
2. **Git Save Point & Freeze:** Existing `v1.0.3` is frozen at tag `v1.0.3` and dedicated archive branch `v1.0.3`.
3. **Rebranding Scope:** Update brand name to **QuickSignPDF** across all HTML documents, email notifications, metadata, and UI components. Maintain cryptographic key compatibility with `QS-PRO-...` prefix.
4. **3-Slot Multi-Signature Storage:** Store JSON array of 3 slots (`Slot 1`, `Slot 2`, `Slot 3`) in SQLite for authenticated users, backed by `localStorage` (`quicksign_saved_signatures_v1`) for anonymous guest signers.
5. **Optional Target Page:** Make `targetPage` optional on room creation; when omitted/empty, rooms start at Page 1 with no auto-jump banner.
6. **Continuous Signing Flow:** Closing the completion modal or clicking `"✍️ Sign Another Page"` restores the `"✍️ Add Another Signature"` button in the bottom action bar so signers can sign multiple pages in one session without reloading.
7. **Canvas Lifecycle Fix:** Reset 2D context transforms and re-trigger `resizeCanvas()` when switching to the Draw tab to eliminate the 0x0 hidden canvas dimension bug.
8. **Mobile Header Polish:** Responsive flex layout for header elements with text `"💬 Contact Support"`, avoiding line wrapping collisions on mobile screens ($\le 640\text{px}$).
9. **Clean Repository:** Remove unused `sample-tele/` folder from disk and git tracking.

---

## Task Breakdown

### Phase 1: Storage Layer, Backend API & Repository Cleanup
- **Task 1:** Database Migration & 3-Slot Signature Support (`src/database.js`)
- **Task 2:** API Endpoints, Version Bump (v1.0.4) & `sample-tele` Folder Removal (`src/server.js`, `src/emailService.js`, `package.json`, `CHANGELOG.md`)

### Phase 2: Canvas Bug Fix & 3-Slot Signature Pad UI
- **Task 3:** Canvas Drawing Bug Fix (`src/public/js/signaturePad.js`)
- **Task 4:** 3-Slot Multi-Signature UI Component (`src/public/sign.html`, `src/public/js/signaturePad.js`, `src/public/css/viewer.css`)

### Phase 3: Signer Experience, Continuous Signing & Optional Target Page
- **Task 5:** Smart Signer Completion Modal & Continuous Signing (`src/public/sign.html`, `src/public/js/viewer.js`, `src/public/css/viewer.css`)
- **Task 6:** Host Room Creation Form & Dashboard (`src/public/index.html`, `src/public/js/host.js`)

### Phase 4: Mobile Header Overhaul & Global Rebranding
- **Task 7:** Mobile Header Overhaul & QuickSignPDF Brand UI (`src/public/index.html`, `src/public/sign.html`, `src/public/manage.html`, `src/public/css/style.css`)

### Phase 5: Automated Testing & Verification
- **Task 8:** Test Suite Updates & Regression Testing (`tests/*.test.js`, `PROJECT_KNOWLEDGE.md`)

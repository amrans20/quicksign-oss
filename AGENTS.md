# 🤖 AGENTS.md — AI Agent Operating Doctrine

> **Project:** QuickSignPDF (`onlinesignature`)  
> **Repository:** `https://github.com/amrans20/quicksign.git`  
> **Live Production:** `https://quicksign.example.workers.dev` (Cloudflare Tunnel ➔ Ubuntu VPS)  
> **Target Path on Server:** `/opt/quicksign`

---

## ⚡ 1. Prime Directives (Non-Negotiable)

1. **Pure Vanilla Architecture — Zero Build Tooling:**
   - Backend: Node.js (ESM `"type": "module"`, Node 18+), Express, SQLite (`better-sqlite3`, WAL mode), `pdf-lib`.
   - Frontend: Vanilla JavaScript and CSS in `src/public/`, PDF.js via CDN.
   - **Do NOT** install or introduce frontend bundlers, compilers, or frameworks (No Vite, Webpack, React, TypeScript, Tailwind CLI, etc.).
2. **Process Lifecycle — DO NOT USE PM2:**
   - Production process lifecycle is handled by `scripts/quicksign_web_wrapper.sh` with `flock`.
   - Killing Node (`pkill -f "node src/server.js"`) triggers an automatic self-healing restart in $\approx 1\text{s}$.
3. **Aspect-Ratio & Coordinate Invariance:**
   - Web canvas origin is **top-left** $(0,0)$; PDF coordinate origin is **bottom-left** $(0,0)$.
   - Invert coordinates using: $\text{boxTopPdf} = \text{pageHeight} - (\text{sig.y\_ratio} \times \text{pageHeight})$.
   - Signatures must **never** stretch or distort. Always calculate aspect ratio and letterbox/center inside the bounding box.
4. **Cache-Busting Synchronization:**
   - Cloudflare caches static assets for 24h (`Cache-Control: public, max-age=86400`).
   - Any modification to `style.css`, `viewer.css`, or frontend JS files requires updating query strings (`?v=X.X.X`) across all 4 HTML templates (`index.html`, `manage.html`, `sign.html`, `self-sign.html`) and test files.
5. **Continuous Test Integrity:**
   - Run `npm test` before starting work and after any modification. All 25+ tests must pass green (100% success rate).
6. **Selective File Access (Zero Token Waste):**
   - **Do NOT** recursively scan or read all source files on startup.
   - Use the **File Map** in `PROJECT_KNOWLEDGE.md` to identify and open **ONLY** the 1–3 specific files relevant to the current user prompt.
   - **Continuing Work:** Read `tasks/` (`plan.md`, `todo.md`) or `specs/` **only** if the user explicitly mentions an ongoing task or active plan. Never load specs unnecessarily.

---

## 🔄 2. Standard Workflow for Any Task

1. **Verify Baseline:** Run `npm test` to ensure zero existing regressions.
2. **Consult Reference:** Look up the target module in `PROJECT_KNOWLEDGE.md` to identify its exact dependencies and contracts. Read only that file.
3. **Implement Surgically:** Keep changes localized and atomic. Avoid modifying unrelated files.
4. **Verify Syntax & Tests:** Run `node -c <file>` for syntax checks, then `npm test`.
5. **Version & Git Tag Release:** When introducing features or fixes, bump version in `package.json`, update `?v=X.X.X` query parameters across HTML templates, and document release highlights directly in the annotated git tag (`git tag -a vX.X.X -m "..."`) and git commit (zero file token bloat).

---

## 🚀 3. Production Deployment Commands (Ubuntu VPS)

```bash
# Update and hot-reload production server
cd /opt/quicksign && git pull origin main && (pkill -f "node src/server.js" || true) && tail -f ~/ssh/quicksign_web_wrapper.log
```

# Task 244 — Dirty Worktree Classification & Preservation Plan

**Decision: COMPLETE**  
**Mode:** Read-only audit (no modify / delete / move / commit / push / deploy)  
**Generated:** 2026-12-01  
**Inventory JSON:** `reports/worktree-consolidation/TASK-244-DIRTY-INVENTORY.json`  
**Ops residual JSON:** `reports/worktree-consolidation/TASK-244-OPS-RESIDUAL.json`

---

## 1. Executive Summary

Canonical probe worktree matches expectations (`feature/credit-cycle-probe` @ `1a8b132c`, porcelain dirty **350**). Directory-collapsed porcelain expands to **968** concrete files for classification.

| Metric | Value |
|---|---|
| Porcelain dirty (git status lines) | **350** |
| Expanded file inventory | **968** |
| Modified tracked | 83 |
| Deleted tracked | 1 (`.vercel/README.txt`) |
| Untracked (expanded) | 884 |
| CORE engine live files | **114** |
| PRE-3 engine SHA match | **114 / 114** |
| Group A (commit candidate) | 29 |
| Group B (keep uncommitted) | 938 |
| Group C (preservation only) | 1 |
| Unclassified (explicit) | 100 |
| Ops residual dirty | 25 (intentionally unmerged) |

**Preservation verdict:** CORE 114-file engine is intact vs PRE-3; Task 243 integration deltas are the only PRE-3 SHA mismatches (13 files, expected). No cleanup performed. Git porcelain remains **350**.

---

## 2. Canonical Environment

| Check | Expected | Actual | Status |
|---|---|---|---|
| Worktree | `yds-web-wt-credit-cycle-probe` | match | OK |
| Branch | `feature/credit-cycle-probe` | match | OK |
| HEAD | `1a8b132c` | `1a8b132c7f7eb7a2b10dade015818d4be266e2b8` | OK |
| Dirty porcelain | 350 | 350 | OK |
| Local URL | `http://127.0.0.1:5199/` | (not altered this task) | OK |
| PRE-3 backup | `_yds-preservation/PRE-3-20261130` | present (905 files) | OK |

**HOLD criteria:** not triggered.

Ops donor (not canonical): `yds web` @ `990e2f7f` / `ops/remove-temporary-owner-pro-preview`, dirty **25**.

---

## 3. Dirty File Inventory

### 3.1 Counting model

Git porcelain collapses untracked directories (e.g. `?? src/yds-credit-cycle-engine/` → 1 line for 114 files). Task 244 inventory **expands** those trees so every file is classifiable.

| Layer | Count | Notes |
|---|---|---|
| Porcelain lines | 350 | Canonical dirty metric (stable through Task 243–244) |
| Expanded files | 968 | Used for area / priority / group matrices |
| Renamed / copied | 0 | None in porcelain |

### 3.2 Status breakdown (expanded)

| Status | Count |
|---|---|
| Modified (` M` / similar) | 83 |
| Deleted | 1 |
| Untracked (`??`) | 884 |

### 3.3 Artifact classes (high level)

| Class | Approx / notes |
|---|---|
| API & engines | CORE engine 114 + PANIC/DBB/Auth handlers + drafts |
| UI & CSS | Shell nav, panic/credit/home CSS, layout |
| Tests & fixtures | Domain tests + engine fixtures |
| Research / reports | Research_9/10 docs, Task 231–243 reports, market-data-ops\* |
| Config / env | `.gitignore`, vite config, manifests, `.env.example` (secrets not read) |
| Cache / temp | `.cache/credit-cycle`, `.cache/dbb-hist-233`, patch scripts |

Full per-file rows (path, status, size, area, priority, group, HEAD presence, PRE-3 bak, Ops overlap) live in `TASK-244-DIRTY-INVENTORY.json`.

---

## 4. Functional Classification

Expanded 968 files by area:

| Area | Count | Tracked dirty | Untracked |
|---|---:|---:|---:|
| CORE | 467 | 22 | 445 |
| RESEARCH | 222 | 0 | 222 |
| UNCLASSIFIED | 100 | 15 | 85 |
| PANIC | 67 | 11 | 56 |
| DBB | 62 | 10 | 52 |
| UI | 20 | 11 | 9 |
| AUTH | 11 | 11 | 0 |
| PORTFOLIO | 11 | 0 | 11 |
| INFRA | 8 | 4 | 4 |
| **Total** | **968** | **84** | **884** |

### CORE sub-buckets (within 467)

| Sub-bucket | Count |
|---|---:|
| `src/yds-credit-cycle-engine/**` | 114 |
| `.cache/credit-cycle/**` | 113 |
| Evidence / Research10-ish docs under CORE tags | 146 |
| Credit-cycle UI / adapters / public JSON | 89 |
| Scripts / other | 5 |

---

## 5. P0 / P1 / P2 / P3 Preservation Matrix

| Priority | Count | Meaning |
|---|---:|---|
| **P0** | 456 | Loss damages core product/research (engine, tip PIT gates, key Auth/PANIC/DBB/Portfolio) |
| **P1** | 162 | Major service surfaces & data structures |
| **P2** | 250 | UI polish, infra, research/ops reports |
| **P3** | 100 | Unclassified / cache-adjacent / unclear — **not** deletion-approved |

| Area / Priority | P0 | P1 | P2 | P3 |
|---|---:|---:|---:|---:|
| CORE | 445 | 22 | — | — |
| PANIC | 5 | 62 | — | — |
| DBB | 1 | 61 | — | — |
| AUTH | 4 | 7 | — | — |
| PORTFOLIO | 1 | 10 | — | — |
| UI | — | — | 20 | — |
| INFRA | — | — | 8 | — |
| RESEARCH | — | — | 222 | — |
| UNCLASSIFIED | — | — | — | 100 |

**P0 CORE engine list (114):** entire `src/yds-credit-cycle-engine/**` — see §6.  
**P3 ≠ deletable.** Any deletion requires separate explicit approval.

---

## 6. CORE 114-file Preservation Audit

### 6.1 Engine inventory

| Check | Result |
|---|---|
| Live files under `src/yds-credit-cycle-engine/` | **114** |
| PRE-3 `probe/untracked/src/yds-credit-cycle-engine/` | **114** |
| SHA256 match live ↔ PRE-3 | **114 / 114** |
| SHA mismatch | **0** |
| Missing in backup | **0** |
| Missing in live | **0** |
| Present in HEAD | **none** (all untracked vs `1a8b132c`) |
| Dirty rows for engine path | **114** (all `??`) |

### 6.2 PIT / promotion posture (preserved in working tree)

| Flag | Status |
|---|---|
| `NON_STRICT_PIT` | **Maintained** across feeds, adapters, explain, calibration readiness |
| `STRICT_PIT_BLOCKED` | **Maintained** in `promotion/coreReleaseMetadataGovernance.js` (+ tests) |

Do **not** force-commit engine tip onto HEAD in Task 245 without an explicit CORE commit boundary design.

### 6.3 Tip vs history materials

| Kind | Examples | Commit posture |
|---|---|---|
| Tip engine (P0) | `engine/`, `scoring/`, `domains/`, `state/`, `promotion/` | Group **B** — keep uncommitted until CORE boundary |
| History / calibration | `research-calibration/`, board history evidence adapters | Group **B** |
| Cache / ALFRED as-of JSON | `.cache/credit-cycle/alfred/**` | Group **B** / preserve; not a product commit unit |
| Evidence docs | `docs/credit-cycle-evidence/`, Research10 | Group **B** / Research |

### 6.4 P0 preservation list (engine)

All 114 paths under `src/yds-credit-cycle-engine/` are **P0 + Group B**. Representative layout:

- `adapters/` — Board CI / H.8 / SLOOS / release-date evidence  
- `analysis/`, `catalog/`, `domains/`, `engine/`, `explain/`  
- `feeds/` — tip + gov reference collectors  
- `fixtures/` — HTML/XML samples  
- `insight/`, `integration/`, `ops/`, `product/`  
- `promotion/` — gates, freeze, `STRICT_PIT_BLOCKED`  
- `quality/`, `research-calibration/`, `schema/`, `scoring/`  
- `state/` — soft-state phases A/B/C  
- `strategy/`, `tests/`, root `index.js` + engine test  

Full absolute listing is in inventory JSON (`core_engine` + rows where `path` contains `yds-credit-cycle-engine`).

---

## 7. PANIC / DBB / Auth / Portfolio Classification

### 7.1 PANIC (67)

| Priority | Paths (notable) |
|---|---|
| P0 | `api/_lib/panicServeMeta.js`, `api/_lib/usEquitySession.js`, `api/_lib/usEquitySessionFreshness.js`, `YdsPanicIndexCenter.jsx`, `panicCoreSessionFreshness.js` |
| P1 | Handlers/pipeline/scores/store, secondary panel, freshness utils, staging guards, ops reports, tests |

**Group A subset:** session freshness triad + serve meta + panic center + CSS + freshness tests (Task 243 integration complete).  
**Keep B:** broader panic pipeline / staging ops scripts / historical verify JSON.

### 7.2 DBB / DCA (62)

| Priority | Notable |
|---|---|
| P0 | `vite-project/src/content/ydsDailyBottomBuyEngine.js` |
| P1 | Handler, ETF quality helpers, Panic DCA signal, pages/APIs, hist cache `.cache/dbb-hist-233/**`, integrity test |

**Group A:** engine + `ydsDbbIntegrity177.test.js`.  
**Keep B:** handler/pages/API + cache dumps (not commit-ready as one blob).

### 7.3 Auth (11)

All tracked modifications. P0: `requireProMembership.js`, `userMembership.js`, `meMembershipHandler.js`, `requireProMembership.test.js`.  
**Group B** for all Auth — Task 243 Auth audit was keep-probe / no Claims write; commit boundary still needs Claims-safety review in Task 245.

### 7.4 Portfolio (11)

All untracked investment adapters/panels.  
**P0:** `portfolioInvestmentAdapter.js` (incomplete-quote / null MTM).  
**Group A:** adapter + `investmentAdapters.test.js` + `PortfolioInvestmentPanel.jsx`.  
**Group B:** home/watchlist/split-buy/symbol panels & adapters.

---

## 8. UI / Infrastructure Classification

### 8.1 UI (20) — all P2

| Status | Notable |
|---|---|
| Modified | `MarketShellNav.jsx`, `ydsShellNavConfig.js` (+ tests), sidebars, home page, navy/home/credit CSS |
| Untracked | Home insight mounts, additional feature CSS |

**Group A:** shell nav config + nav component + tests (Task 243 UI integration).  
**Group B:** remaining layout/CSS/home insight.

### 8.2 Infrastructure (8)

| Path | Notes |
|---|---|
| `.gitignore` | Modified |
| `.vercel/README.txt` | **Deleted** tracked (only deletion) |
| `vite.config.js`, `supabaseRest.js` | Modified |
| `coreLatestProGate.draft.*`, `yds-market-data-collect.draft.js` | Untracked drafts |
| `reports/.../pipeline-audit.json` | Ops audit artifact |

---

## 9. Research / Reports Classification

**222 files — all untracked, P2, mostly Group B** (Task 243/244 consolidation reports tagged Group A).

Buckets:

- `docs/research10-credit-architecture/**`, `docs/research9-etf-proxy/**`
- `docs/credit-cycle-*.md`, `docs/credit-cycle-evidence/**`, ADR, design mocks
- `reports/credit-cycle-*`, `reports/market-data-ops-{165..243}/**`
- `reports/worktree-consolidation/TASK-243-*.md` + Task 244 inventory (**Group A**)
- `research/**`

These are preservation assets; bulk-commit of ops report trees is **not** recommended as a single boundary.

---

## 10. Commit Candidate GROUP A (29)

Criteria used: Task 243 integration-complete slices with clear tests / docs; **not** committed in this task.

| Domain | Paths |
|---|---|
| PANIC freshness | `api/_lib/usEquitySession.js`, `usEquitySessionFreshness.js`, `panicServeMeta.js`, `panicCoreSessionFreshness.js`, `YdsPanicIndexCenter.jsx`, `yds-panic-premium.css`, freshness tests |
| DBB | `ydsDailyBottomBuyEngine.js`, `ydsDbbIntegrity177.test.js` |
| Portfolio quote | `portfolioInvestmentAdapter.js`, `investmentAdapters.test.js`, `PortfolioInvestmentPanel.jsx` |
| UI nav | `MarketShellNav.jsx`, `ydsShellNavConfig.js`, `ydsShellNavConfig.test.js` |
| Audit docs | All `TASK-243-*.md` under worktree-consolidation + `TASK-244-DIRTY-INVENTORY.json` |

**Caveat for Task 245:** Group A paths still share working-tree coupling with Group B neighbors (e.g. panic CSS vs other panic files). Boundary design must stage carefully — do not `git add` whole directories.

---

## 11. Keep Uncommitted GROUP B (938)

Majority of dirty tree. Includes:

- **Entire CORE engine 114** + credit-cycle UI/adapters/public JSON + Alfred cache  
- Auth membership stack (Claims-sensitive)  
- PANIC/DBB handlers & staging ops not in Group A  
- Research10/9 + market-data-ops report corpus  
- Most UI layout/CSS beyond nav  
- Unclassified home / market-composite / history collectors  

**Rule:** Preserve 100%. No reset/clean/restore. Commit only after Task 245 boundary design.

---

## 12. Preservation Only GROUP C (1)

| Path | Reason |
|---|---|
| `.vercel/README.txt` | Tracked deletion residue; not a product feature commit |

Additional **preservation-minded** items currently scored Group B (not C) but should stay out of product commits until reviewed: `.cache/**`, `vite-project/dist-rc` (Ops-only), `__pycache__` (Ops), draft `*.draft.js`.

**P3 / cache candidates are still preservation-first — deletion requires separate approval.**

---

## 13. Ops Donor Residual Inventory

Ops worktree: `yds web` @ `990e2f7f`, branch `ops/remove-temporary-owner-pro-preview`, dirty **25**.

| Comparison vs Probe | Count |
|---|---:|
| `CONTENT_DIFF` (same path, different SHA) | 16 |
| `OPS_ONLY` (file not on probe path) | 7 |
| `OPS_DIR_UNTRACKED` | 2 (`supabase/drafts`, `vite-project/dist-rc`) |

### 13.1 Content-diff (do not overwrite probe)

- `api/_lib/usEquitySession.js`
- `MarketShellNav.jsx`, `YdsPanicIndexCenter.jsx`
- `ydsDailyBottomBuyEngine.js`, `ydsShellNavConfig.js` (+ test)
- `yds-navy-system.css`, `yds-panic-premium.css`
- `CreditCyclePage.jsx`, `ydsRecommendMarketDate.js`
- public manifests / build-version / client-env-manifest
- `docs/release-plan.md`
- `__pycache__/update_data.cpython-314.pyc`

### 13.2 Ops-only residual (unmerged by design)

- `docs/yds-etf-phase-g-pro-free-verification.md`
- `scripts/phase-j-compare-snapshot.mjs`
- `scripts/phase-k-validate-snapshot-prep.mjs`
- `scripts/set-owner-operator-claim.mjs` (**Claims-adjacent — do not run**)
- `scripts/verify-preview-auth-domain.mjs`
- `scripts/verify-prod-deploy.mjs`
- `supabase/sql/staging-yds-market-data-history-167.sql`
- dirs: `supabase/drafts/`, `vite-project/dist-rc/`

Probe↔Ops overlapping dirty files in inventory: **58 present on Ops, 0 identical SHA** (probe kept divergent integrated content).

---

## 14. Temp Worktree Inventory

Registered / observed worktrees (read-only survey):

| Path | HEAD | Branch | Dirty (porcelain) |
|---|---|---|---:|
| `yds-web-wt-credit-cycle-probe` (**canonical**) | `1a8b132c` | `feature/credit-cycle-probe` | **350** |
| `yds web` (Ops) | `990e2f7f` | `ops/remove-temporary-owner-pro-preview` | 25 |
| `Temp/yds-deploy-nav-p2` | `a32213d9` | `deploy/nav-sidebar-account` | ~1506 |
| `Temp/yds-deploy-navy-p3` | `56220d3e` | `deploy/deep-navy-surfaces` | ~1506 |
| `Temp/yds-deploy-panic-p5` | `379fed21` | `deploy/panic-core-three` | ~1511 |
| `Temp/yds-deploy-pf-incomplete` | `6c44765f` | `deploy/portfolio-incomplete-quote` | ~1498 |
| `yds-web-wt-align-meta` | `6e91df2f` | `deploy/align-buy-progress-meta` | 0 |
| `yds-web-wt-status-meta` | `f6697d51` | `deploy/status-meta-nee-rxrx` | 0 |
| `yds-web-etf-rebase-wt` | `375519bf` | `deploy/etf6-layout-on-b98532c` | 1 |

Additional Temp dirs observed (compare/scratch): `yds-panic-conflict-1`, `yds-ui-conflict`, `yds-pre4-compare`, `yds-manual-hybbb-*`, `yds-r10-31`, `yds-be6bf0b-check`.

**Policy:** Temp deploy trees are **not** cleanup targets in Task 244. Do not copy over probe. High dirty counts (~1500) reflect untracked mirrors — treat as disposable **only after** explicit future approval, never as CORE source of truth.

---

## 15. Backup Integrity

| Backup | Files | Role |
|---|---:|---|
| **PRE-3-20261130** | 905 | Primary dirty-tree freeze; **engine 114 SHA match** |
| PRE-5 / 5b | 3 / 10 | Panic freshness ports |
| PRE-5c | 10 | PANIC conflict integration |
| PRE-5d | 4 | DBB conflict integration |
| PRE-5e | 7 | Auth conflict integration |
| PRE-5f | 10 | Portfolio conflict integration |
| PRE-5g | 7 | UI conflict integration |

### PRE-3 vs live (expanded dirty rows)

| Bak comparison | Count |
|---|---:|
| Bak present | 788 |
| SHA match | 775 |
| SHA mismatch | **13** (post-PRE-3 Task 243 edits — expected) |
| No bak counterpart | 179 (newer reports/cache/helpers) |

**Mismatch list (expected integration deltas):**  
`panicServeMeta.js`, `YdsPanicIndexCenter.jsx`, `yds-panic-premium.css`, `MarketShellNav.jsx`, `ydsShellNavConfig.test.js`, `ydsDailyBottomBuyEngine.js`, `ydsDbbIntegrity177.test.js`, `portfolioInvestmentAdapter.js`, `investmentAdapters.test.js`, four public manifest/build-version files.

**CORE engine:** zero mismatches → **recoverable from PRE-3**.

---

## 16. Unclassified Files (100)

Left **UNCLASSIFIED** deliberately (no forced bucket). Full list:

### Tracked (15)

- `vite-project/.env.example`
- `vite-project/public/build-version.json`
- `vite-project/public/client-env-manifest.json`
- `vite-project/public/manifest.json`
- `vite-project/public/manifest.webmanifest`
- `vite-project/src/App.jsx`
- `vite-project/src/components/home/YdsPositionGauge.jsx`
- `vite-project/src/config/api.js`
- `vite-project/src/content/ydsEtfInvestDecision.js`
- `vite-project/src/content/ydsHomeSummaryEngine.js`
- `vite-project/src/main.jsx`
- `vite-project/src/pages/AiDailyReportPage.jsx`
- `vite-project/src/utils/equityResearchDisplay.js`
- `vite-project/src/utils/pwaFreshness.js`
- `vite-project/src/utils/tradingScores.js`

### Untracked (85) — summary by folder

- `.cache/patch_t218_*.py` … `patch_t220_*.py` (13)
- `.cursor/rules/local-dev-environment.mdc`
- `scripts/` market-data / staging / promotion / put-call / engine-audit helpers (~20)
- `vite-project/src/home/**` three-engine + insight mount
- `vite-project/src/market-composite/**`
- `vite-project/src/market-data-history/**` (collectors, stores, CNN/CBOE drafts)
- AI insight / buy-strategy / research-validation pages & models
- `yds-position-gauge-model.test.mjs`, `ydsPreRelease178.test.js`

Task 245 may **propose** reclassification (e.g. market-data-history → INFRA) but must not silently delete.

---

## 17. Recommended Commit Boundary (design only — no commits)

Suggested **future** slice order (Task 245+):

1. **Docs-only:** `reports/worktree-consolidation/TASK-243-*.md` (+ Task 244 report)  
2. **PANIC freshness slice:** Group A session/freshness/serve-meta/UI/CSS/tests — exclude unrelated panic pipeline  
3. **DBB engine slice:** `ydsDailyBottomBuyEngine.js` + integrity test — handler/pages separate  
4. **Portfolio incomplete-quote slice:** adapter + tests + panel  
5. **UI nav slice:** shell nav config/component/tests  
6. **Auth:** deferred until Claims/override checklist  
7. **CORE engine 114:** deferred dedicated boundary; keep `NON_STRICT_PIT` / `STRICT_PIT_BLOCKED`; never mixed with Ops credit stubs  
8. **Research10/9 + evidence:** docs-only batches  
9. **Cache / drafts / unclassified:** preserve; out of product commits until classified

Never: Ops `set-owner-operator-claim.mjs`, Production/Staging DB writes, force-add of entire `.cache/`.

---

## 18. Recommended Cleanup Sequence (future — not executed)

Safe order **after** commit boundaries exist:

1. Freeze another PRE backup if any write task starts  
2. Commit Group A slices per §17 (user-approved)  
3. Re-inventory porcelain (expect drop only for committed paths)  
4. Classify remaining Unclassified → real areas  
5. Review Group C / cache for **approved** archival (copy to `_yds-preservation` first)  
6. Only then consider `git clean` **of explicitly listed paths** — never broad clean  
7. Temp deploy worktrees: detach/remove only with user OK after confirming no unique SHA content vs probe/PRE-3  
8. Ops residual: keep separate; merge only via explicit four-way compare

**Forbidden now:** reset, clean, checkout --, restore, add, commit, push, deploy, Claims/DB mutation, killing `:5199`.

---

## 19. Final Decision: COMPLETE / PARTIAL / HOLD

### **COMPLETE**

| Completion criterion | Met |
|---|---|
| Dirty file full list (porcelain 350 + expanded 968) | Yes |
| Functional classification (A–I + Unclassified) | Yes |
| P0 assets identified | Yes (456; engine 114) |
| CORE 114 PRE-3 SHA preservation confirmed | Yes |
| Commit candidates vs unfinished separated (A/B/C) | Yes |
| Ops donor residual inventoried | Yes (25) |
| Temp worktrees surveyed | Yes |
| PRE-3 / PRE-5\* integrity checked | Yes |
| Git state unchanged (porcelain still 350; no product edits) | Yes |

**No files cleaned. No commits. Preservation plan ready for Task 245 commit-boundary design.**

---

### Appendix — Machine artifacts

- Classifier: `reports/worktree-consolidation/_task244_classify.mjs`
- Inventory: `reports/worktree-consolidation/TASK-244-DIRTY-INVENTORY.json`
- Ops residual: `reports/worktree-consolidation/TASK-244-OPS-RESIDUAL.json`
- Ops residual helper: `reports/worktree-consolidation/_task244_ops_residual.mjs`

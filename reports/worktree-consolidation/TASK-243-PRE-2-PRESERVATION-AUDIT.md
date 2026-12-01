# Task 243-PRE-2 — Dirty Worktree Preservation Audit

**Date:** 2026-11-30 (KST)  
**Mode:** READ-ONLY (no stash/reset/clean/checkout/restore/add/commit/copy/move/delete; report only)  
**Companion:** `reports/worktree-consolidation/YDS-WORKTREE-CONSOLIDATION-AUDIT.md`  
**Verdict:** **HOLD** — preserve in place; do not integrate yet

**Count note:** `git status --porcelain` (default/untracked=normal) vs `-uall` differ. Default collapses some untracked dirs; `-uall` lists every file. Both reported below.

---

## 1. Worktree별 변경사항 수

| Worktree | Branch / HEAD | Staged | Unstaged M | Unstaged D | Untracked (normal) | Untracked (-uall extra) | Default porcelain total |
|----------|---------------|--------|------------|------------|--------------------|-------------------------|-------------------------|
| **probe** `yds-web-wt-credit-cycle-probe` | `feature/credit-cycle-probe` `1a8b132c` | **0** | **83** | **1** | ~261 (in 345) | 836 lines total w/ `-uall` | **~345** |
| **ops** `yds web` | `ops/remove-temporary-owner-pro-preview` `990e2f7f` | **0** | **16** | **0** | **9** path entries | 73 w/ `-uall` (dist-rc files) | **25** |
| etf-rebase | `deploy/etf6-layout-on-b98532c` `375519bf` | 0 | 0 | 0 | `node_modules/` | 162 files under nm | **1** |
| align-meta | `deploy/align-buy-progress-meta` `6e91df2f` | 0 | 0 | 0 | 0 | 0 | **0** |
| status-meta | `deploy/status-meta-nee-rxrx` `f6697d51` | 0 | 0 | 0 | 0 | 0 | **0** |
| Temp nav-p2 | `deploy/nav-sidebar-account` `a32213d9` | 0 | 0 | **1506** | 0 | — | **1506** |
| Temp navy-p3 | `deploy/deep-navy-surfaces` `56220d3e` | 0 | 0 | **1506** | 0 | — | **1506** |
| Temp panic-p5 | `deploy/panic-core-three` `379fed21` | 0 | 0 | **1511** | 0 | — | **1511** |
| Temp pf | `deploy/portfolio-incomplete-quote` `6c44765f` | 0 | 0 | **1498** | 0 | — | **1498** |

**All trees:** nothing staged (`stagedM/D/A = 0`).

**Probe tracked diff scale:** `84 files changed, +19986 / −2037` (includes large JSON/CSS).  
**Ops tracked diff scale:** small (largest ~+55/−22 DBB engine; PanicIndexCenter +40/−5; navy/panic CSS; usEquitySession +3/−1).

---

## 2. 중요한 미커밋 기능

### 2.1 probe — P0 / P1

| Priority | Area | Evidence |
|----------|------|----------|
| **P0** | **CORE engine tree untracked** | `src/yds-credit-cycle-engine/**` — **0 tracked**, **114 untracked** (includes `boardReleaseDateEvidence.js`, history evidence, domains, feeds). **Not in any commit.** |
| **P0** | CORE UI / adapters / public snapshots (modified) | `CreditCycleDashboard/Overview`, `vite-project/src/credit-cycle/*`, `public/credit-cycle/core-*.json` among 83 modified |
| **P0** | Task/Research docs untracked | `docs/credit-cycle-evidence/**`, `docs/research10-*/**`, `docs/research9-*/**`, `reports/market-data-ops-*`, consolidation audits |
| **P0** | local-dev rule | `.cursor/rules/local-dev-environment.mdc` untracked |
| **P1** | PANIC | Modified: `panicPipeline`, `panicApiHandlers`, `panicScores`, `panicServeMeta`, `panicMetricsHub`, `api/panic.js`, `panicStore`, `panicDataFreshness`, PanicIndexCenter, secondary panel |
| **P1** | Auth / membership | Modified: `requireProMembership`, `meMembershipHandler`, `userMembership`, `MembershipContext`, `ydsMembership*`, googleAuth test |
| **P1** | DBB | Modified: `equityDailyBottomBuyHandler`, Daily/Equity DBB pages, `ydsDailyBottomBuyEngine`, API utils |
| **P1** | UI shell | `App.jsx`, MarketShellNav, AppSidebar, MobileDrawer, navy/panic/home CSS, `vite.config.js` (5199) |
| **P2** | Config | `.gitignore`, `vite-project/.env.example` (+13 lines keys only), manifests/build-version |
| **P2** | Deleted tracked | `D .vercel/README.txt` — blob still in `HEAD` (recoverable without WT rewrite) |
| **Low** | `.cache/**` (~48 untracked) | Regenerable; do not treat as product SSOT |

**Probe feature bucket (83+1 tracked dirty paths):** CORE 23 · PANIC 12 · AUTH_MEMBERSHIP 11 · DBB 11 · UI_SHELL 10 · CONFIG 7 · SUPABASE 1 · OTHER 9

### 2.2 ops — P0 / P1

| Priority | Area | Evidence |
|----------|------|----------|
| **P0** | PANIC session helper WT delta | `api/_lib/usEquitySession.js` — **file exists only on ops** (probe **MISSING**). Tip commit `990e2f7f` already added file; **WT adds** safer `process.env?.PANIC_STALE_AFTER_MS` guard (+3/−1) |
| **P1** | PANIC UI | `YdsPanicIndexCenter.jsx` +40/−5 uncommitted on top of ops tip |
| **P1** | UI shell | `MarketShellNav.jsx`, `yds-navy-system.css`, `yds-panic-premium.css`, `ydsShellNavConfig*` |
| **P1** | DBB content | `ydsDailyBottomBuyEngine.js` +55/−22; `ydsRecommendMarketDate.js` |
| **P2** | CORE stub copy only | `CreditCyclePage.jsx` — still “준비 중” wording tweak (**not** real CORE) |
| **P2** | Docs | `docs/release-plan.md` +11 |
| **P1 (untracked)** | Claims / auth scripts | `scripts/set-owner-operator-claim.mjs`, `verify-preview-auth-domain.mjs`, `verify-prod-deploy.mjs` |
| **P1 (untracked)** | Supabase drafts | `supabase/drafts/*membership*`, panic schema verify SQL, README |
| **P2 (untracked)** | Phase scripts / ETF verify doc | `scripts/phase-j|k-*.mjs`, `docs/yds-etf-phase-g-…` |
| **Low** | `vite-project/dist-rc/**` | Build output; optional archive, not source SSOT |
| **Ignore** | `__pycache__/*.pyc` | Noise |

**Ops does not carry** `src/yds-credit-cycle-engine` or Task 231–243 reports.

### 2.3 Satellite WTs

| WT | Important dirty? |
|----|------------------|
| align-meta / status-meta | **None** — clean |
| etf-rebase | Only **`?? node_modules/`** — do not preserve as product; reinstallable |
| Temp ×4 | **No unique uncommitted edits** — mass **deletes vs HEAD**; tips already on `origin/main` / probe ancestry |

---

## 3. 중복 변경 및 충돌

### 3.1 Same relative path dirty on **both** probe and ops (11)

All eleven have **four-way divergence** (opsWT ≠ opsHEAD ≠ probeWT ≠ probeHEAD) except where noted:

| Path | Conflict class |
|------|----------------|
| `vite-project/src/components/layout/MarketShellNav.jsx` | **HARD** — both edited away from own HEAD; WT hashes differ |
| `…/YdsPanicIndexCenter.jsx` | **HARD** |
| `…/content/ydsDailyBottomBuyEngine.js` | **HARD** — **probeHEAD == opsHEAD** blob, but **both WTs diverge differently** |
| `…/content/ydsShellNavConfig.js` (+ test) | **HARD** |
| `…/styles/yds-navy-system.css` | **HARD** |
| `…/styles/yds-panic-premium.css` | **HARD** |
| `public/build-version.json` / `client-env-manifest.json` / `manifest.json` / `manifest.webmanifest` | **SOFT** — generated/build metadata; regenerate after pick |

### 3.2 Focus files — cross-tree WT hash (none equal)

| File | probe WT | ops WT | Notes |
|------|----------|--------|-------|
| `usEquitySession.js` | **MISSING** | present | Must preserve ops file (+ tip already has base) |
| `panicPipeline.js` | dirty ≠ | clean at ops HEAD blob path | probe-only WT edit vs ops committed tip |
| `equityDailyBottomBuyHandler.js` | dirty | matches ops HEAD (not in ops dirty list) | probe-only WT on shared historical blob |
| `requireProMembership.js` / `meMembershipHandler.js` / `userMembership.js` | dirty | ops not dirty (different HEAD lineage content) | Auth merge risk |
| `CreditCyclePage.jsx` | real board shell | stub “준비 중” dirty | **Do not** let ops stub replace probe |
| `App.jsx` / `vite.config.js` | diverge | diverge | Port/API middleware conflict |

### 3.3 Already in commits?

| Change | Already committed? |
|--------|-------------------|
| Ops tip panic freshness **file add** `usEquitySession.js` | **Yes** in `990e2f7f` |
| Ops WT env-guard tweak on that file | **No** (uncommitted +3/−1) |
| Probe CORE `src/credit-cycle` + UI at tip | **Partially** in `1a8b132c`; **large post-tip WT** remains |
| Probe `src/yds-credit-cycle-engine` | **No — never committed** |
| Probe Task 236–243 reports / evidence docs | **No — untracked** |
| Temp deploy tips (nav/navy/panic/pf) | **Yes** on main line; WT deletes are **not** new content |
| align/status clean tips | **Yes** on remotes |

---

## 4. 삭제 표시 파일의 실제 상태

### 4.1 probe

| Path | Git status | On disk | In HEAD blob? | Meaning |
|------|------------|---------|---------------|---------|
| `.vercel/README.txt` | `D` (unstaged) | absent as tracked content | **Yes** | Accidental/local delete; **recoverable from object DB** without needing Temp trees |

### 4.2 Temp worktrees (nav / navy / panic / pf)

| Observation | Detail |
|-------------|--------|
| Status | ~1500 **unstaged deletes** each; **0** untracked product edits |
| Disk | Sample paths (`vite-project/package.json`, `App.jsx`, handlers) **`disk=False`**; top-level dirs still exist but trees are **hollow** |
| HEAD | Blobs **intact** (`git cat-file -e HEAD:…` OK; `git show HEAD:api/_lib/equityDailyBottomBuyHandler.js` returns content) |
| Interpretation | Working directory emptied vs commit; **not** “unique deleted IP”. Content lives in **git objects** for that branch tip |
| Preservation need | **Low for content** (already in git history / main). **Do not** `git checkout`/`restore` in this Task. Future: remove worktree with approval, or leave frozen |

### 4.3 ops / satellites

No meaningful deleted tracked product files (ops: 0 deletes).

---

## 5. 보존 우선순위

| Rank | What | Where | Why |
|------|------|-------|-----|
| 1 | `src/yds-credit-cycle-engine/**` (114 files) | probe untracked | Entire CORE SSOT never committed |
| 2 | probe modified CORE UI/adapters/public JSON | probe | Post-tip CORE product surface |
| 3 | `docs/credit-cycle-evidence/**`, Research9/10, `reports/market-data-ops-231…243`, consolidation audits | probe untracked | Audit trail / STRICT PIT |
| 4 | ops `usEquitySession.js` + PanicIndexCenter / panic CSS WT | ops | Unique panic freshness lineage + uncommitted guard |
| 5 | Dual-edited shell/DBB/nav/CSS (11 overlap paths) | both | Conflict set — keep **both** WTs until 3-way merge plan |
| 6 | probe membership/DBB/panic API WT | probe | Auth/DBB/panic post-tip |
| 7 | ops untracked claims scripts + supabase drafts | ops | Dangerous if lost; also dangerous if applied blindly |
| 8 | ops `release-plan.md`, phase scripts | ops | Process docs |
| 9 | probe `.env.example` diff; env **files present** | both | Preserve files in place; **never dump values** |
| 10 | manifests/build-version | both | Regenerable |
| 11 | etf `node_modules` | etf | Do not back up |
| 12 | Temp hollow deletes | Temp | History already has tips; no unique WT content |
| 13 | `.cache`, `__pycache__`, `dist-rc` | various | Low / optional |

### Sensitive env (presence only — **values not recorded**)

| Tree | Present env filenames |
|------|----------------------|
| probe | `.env.local`, `.env.staging.local`, `.env.staging.service_role.local`, `vite-project/.env.development.local`, `.env.example`, `.env.local`, `.env.panic-staging`, `.env.panic-staging.local` |
| ops | `.env.local`, `.env.preview.cron`, `.env.production.local`, `.env.staging.local`, `vite-project/.env.example`, `.env.local`, `.env.local.vercel` |

**Preserve in place.** Do not copy into git; do not print values. `service_role` / `production` files = highest sensitivity.

---

## 6. 권장 백업 방법 (제안만 — **이번 Task에서 실행하지 않음**)

### Principles

1. **원본 유지가 1순위** — leave all dirty trees untouched until user-approved backup Task.  
2. No `stash` / `reset` / `clean` / `checkout` / `restore` / commit.  
3. Prefer **read-only snapshots** that cannot alter worktrees.

### Per worktree

| Worktree | Recommended preservation | Backup location (proposed) | Collision risk | Recovery |
|----------|---------------------------|----------------------------|----------------|----------|
| **probe** | **Keep WT as-is** + future: `git diff >` patch archive for **tracked** 84 files; separate **file archive** (zip) of untracked P0 trees (`src/yds-credit-cycle-engine`, `docs/credit-cycle-evidence`, `reports/market-data-ops-*`, `research/`, `.cursor/rules/local-dev-environment.mdc`) | e.g. `C:\Users\huske\OneDrive\바탕 화면\커서 AI\_yds-preservation\probe-YYYYMMDD\` (create only when approved) | High if copying into ops | Patches + zip restore into probe |
| **ops** | Keep WT + future: patch of 16 modified; zip untracked scripts/supabase drafts (**exclude** `dist-rc` unless requested); **copy env files only into encrypted/private folder**, never into repo | `_yds-preservation\ops-YYYYMMDD\` | High on 11 overlap paths | Patch apply with manual conflict resolution |
| etf-rebase | Ignore `node_modules`; nothing else | — | — | `npm ci` |
| align / status | None needed | — | — | Clean tips on origin |
| Temp ×4 | **Do not restore** into product; optional `git archive <tip>` to folder if a file listing is desired | archive from object DB | None to product if left alone | `git show tip:path` already works |

### Reflect into canonical candidate?

| Item | Need to reflect into probe? |
|------|-----------------------------|
| ops `usEquitySession.js` (+ WT guard) | **Yes** (later approved port) — probe lacks file |
| ops PanicIndexCenter / navy CSS WT | **Maybe** — only after diff vs probe WT |
| ops CreditCycle stub WT | **No** |
| ops dist-rc | **No** |
| overlap 11 paths | **Manual merge** — neither side auto-wins |
| Temp content | **No** (already in history) |

### Backup safety evaluation

| Method | Alters WT? | Secret risk | Completeness |
|--------|------------|-------------|--------------|
| Leave in place | No | Low | Best until backup Task |
| `git diff` / `git diff HEAD` to patch files (future) | No | Low if patches only | Tracked only |
| Zip untracked dirs (future) | No (if copy) | **High** if zipping `.env*` — exclude or private store | Needed for engine/docs |
| `git stash` | **Forbidden** / mutates | — | — |
| commit/WIP branch | Mutates refs | May leak env if mis-added | Not now |

---

## 7. 통합 가능 여부 — **HOLD**

| Gate | Status |
|------|--------|
| Dirty inventory known | **Yes** (this report) |
| P0 uncommitted CORE engine committed? | **No** |
| Overlap conflicts resolved | **No** |
| Ops panic helper present on probe | **No** |
| Safe merge/copy now | **No** |
| **Verdict** | **HOLD** |

**Next (separate approval only):** (1) read-only zip/patch backup of P0/P1, (2) still no merge, (3) then PRE-3 merge planning.

---

## Appendix A — Ops full tracked dirty list (16)

```
M __pycache__/update_data.cpython-314.pyc
M api/_lib/usEquitySession.js
M docs/release-plan.md
M vite-project/public/build-version.json
M vite-project/public/client-env-manifest.json
M vite-project/public/manifest.json
M vite-project/public/manifest.webmanifest
M vite-project/src/components/layout/MarketShellNav.jsx
M vite-project/src/components/market-analysis/YdsPanicIndexCenter.jsx
M vite-project/src/content/ydsDailyBottomBuyEngine.js
M vite-project/src/content/ydsRecommendMarketDate.js
M vite-project/src/content/ydsShellNavConfig.js
M vite-project/src/content/ydsShellNavConfig.test.js
M vite-project/src/pages/CreditCyclePage.jsx
M vite-project/src/styles/yds-navy-system.css
M vite-project/src/styles/yds-panic-premium.css
```

## Appendix B — Ops untracked (logical)

- docs: `yds-etf-phase-g-pro-free-verification.md`
- scripts: phase-j/k, `set-owner-operator-claim.mjs`, verify-preview-auth-domain, verify-prod-deploy
- supabase: `drafts/*`, `sql/staging-yds-market-data-history-167.sql`
- `vite-project/dist-rc/**` (build artifacts)

## Appendix C — Probe tracked dirty categories (paths summarized)

- **Deleted:** `.vercel/README.txt`
- **API:** creditCycleHttp, equityDailyBottomBuyHandler, meMembershipHandler, panic*, requireProMembership, supabaseRest, userMembership, panic.js
- **CORE src:** credit-cycle uiAdapter/index/licenseSafe/tests
- **Vite CORE/UI:** App, credit-cycle components/pages/adapters/styles, home, layout, market-analysis, membership, DBB pages/utils, panic store/utils, vite.config, public credit-cycle JSON + manifests
- **Scripts/tests:** build-core-domain-history, membership/DBB/nav tests

## Appendix D — READ-ONLY compliance

| Action | Done? |
|--------|-------|
| Report written | Yes — this file |
| git stash/reset/clean/checkout/restore/add/commit/push | **No** |
| File copy/move/delete/modify (product) | **No** |
| Server stop/start | **No** |
| Env values printed | **No** |

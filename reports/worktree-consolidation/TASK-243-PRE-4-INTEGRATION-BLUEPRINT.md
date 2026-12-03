# Task 243-PRE-4 — Conflict Analysis & Integration Blueprint

**Date:** 2026-12-01 (KST)  
**Mode:** READ-ONLY design (no code/git mutation; backup not modified)  
**Canonical candidate:** `yds-web-wt-credit-cycle-probe` · `feature/credit-cycle-probe` · **`1a8b132c`**  
**Ops compare:** `yds web` · `ops/remove-temporary-owner-pro-preview` · **`990e2f7f`**  
**Backup (untouched):** `_yds-preservation/PRE-3-20261130`  
**Verdict:** **HOLD** for execution · Blueprint **COMPLETE**

### Environment re-check (start of Task)

| Worktree | Branch | HEAD | Dirty |
|----------|--------|------|-------|
| probe | feature/credit-cycle-probe | 1a8b132c | 345 |
| ops | ops/remove-temporary-owner-pro-preview | 990e2f7f | 25 |
| etf-rebase | deploy/etf6-layout-on-b98532c | 375519bf | 1 |
| align-meta | deploy/align-buy-progress-meta | 6e91df2f | 0 |
| status-meta | deploy/status-meta-nee-rxrx | f6697d51 | 0 |
| Temp ×4 | deploy/* tips | a32213d9 / 56220d3e / 379fed21 / 6c44765f | ~1500 deletes each |

End-of-task probe/ops dirty counts unchanged (345 / 25).

---

## Design principles (binding)

1. CORE ⊥ PANIC (independent engines)  
2. PANIC score inputs = **VIX · CNN Fear & Greed · Put/Call only**  
3. HY / BBB **not** in PANIC score  
4. DBB formula / tranche **frozen** without approval (`rsiMax 36`, `stochKMax 15.4`, `bbPctBMax 0.01`, `ma20DevMax -4.2`, split 50/50)  
5. Portfolio live trade data preserved  
6. No unauthorized Claims / temporary PRO bypass  
7. Free official data first (CORE)  
8. Commercial display rights separate  

---

## 1. Eleven conflict files — four-way comparison

Hash legend: **git blob** `git rev-parse` / `git hash-object` (content-addressed). WT **SHA-256** shown for working copies.

### 1.1 Soft / regenerable (4)

| # | Path | PH | OH | PW | OW | Verdict |
|---|------|----|----|----|----|---------|
| 1 | `vite-project/public/build-version.json` | c4f389d2cd7a | 6b7c0efa2b44 | 2bbfd89072a2 | 17a12b11c80c | **DUPLICATE** → regenerate on probe build |
| 2 | `…/client-env-manifest.json` | 76ccf6f9a52c | 3ec6507adb7b | f95fea921d31 | acdbd51907ef | **DUPLICATE** → regenerate |
| 3 | `…/manifest.json` | 1fa86ebaaf9c | 5ab40f5e589b | 84e996f21944 | 4f3ba9795fa9 | **DUPLICATE** → regenerate from probe tip+build |
| 4 | `…/manifest.webmanifest` | same as #3 pattern | | | | **DUPLICATE** |

All four: PH≠OH≠PW≠OW. No product logic. **Do not hand-merge.**

### 1.2 Product conflict set (7)

| # | Path | PH==OH? | PW==OW? | PH→PW | OH→OW | PW vs OW | Tests |
|---|------|---------|---------|-------|-------|----------|-------|
| 5 | `…/MarketShellNav.jsx` | No | No | large rewrite (~102/141) | +statusLabel (~10/2) | large | via shell nav tests |
| 6 | `…/YdsPanicIndexCenter.jsx` | No | No | official score + drop HY/BBB cards | restore credit-ref grid + Link | divergent | freshness / tradingScores related |
| 7 | `…/ydsDailyBottomBuyEngine.js` | **Yes** | No | SSOT universe re-export | universe + **quality fields** | packaging diverge | `ydsDbbIntegrity177.test.js` |
| 8 | `…/ydsShellNavConfig.js` | No | No | home/credit/bottom IA | statusLabel “준비 중” on credit | IA diverge | `ydsShellNavConfig.test.js` |
| 9 | `…/ydsShellNavConfig.test.js` | No | No | follows #8 | follows #8 | follows #8 | self |
| 10 | `…/yds-navy-system.css` | No | No | +16/−2 | +21/−1 | both polish | visual |
| 11 | `…/yds-panic-premium.css` | No | No | +25/−1 | +48/−2 | credit-ref styles on ops | visual |

#### Per-file recommendations

| # | File | Functional delta | Intent | Recommend |
|---|------|------------------|--------|-----------|
| 5 | MarketShellNav | Probe WT = broader shell rewrite; Ops WT = optional `statusLabel` badge | Ops: show “준비 중”; Probe: real routes without stub badge | **KEEP_PROBE** base · **MERGE_SELECTIVELY** `statusLabel` prop only if still needed for non-CORE items |
| 6 | YdsPanicIndexCenter | Probe: `resolveOfficialPanicScore`, remove HY/BBB from panic UI, presentation chips; Ops: split PANIC_CORE vs CREDIT_CYCLE_REF and link to stub credit page | Ops refutes probe’s removal of credit cards from panic surface | **KEEP_PROBE** for score UI · **REJECT** ops credit-ref-in-panic · HY/BBB belong on CORE only |
| 7 | ydsDailyBottomBuyEngine | Thresholds **identical** both WT; both switch list to universe SSOT; Ops adds ETF quality metadata on cards | Packaging / quality display, not formula | **KEEP_PROBE** thresholds+SSOT · **MERGE_SELECTIVELY** quality fields if `ydsDailyBottomBuyUniverse.js` + API agree |
| 8–9 | ydsShellNavConfig(+test) | Probe: credit-cycle live entry, renamed DBB labels; Ops: `statusLabel: "준비 중"` on credit | Ops assumes CORE unfinished | **KEEP_PROBE** · update tests with probe |
| 10–11 | navy / panic CSS | Parallel Deep Navy / panic chrome; ops adds credit-ref CSS | Presentation | **KEEP_PROBE** CORE/home CSS · **MERGE_SELECTIVELY** panic chrome tokens from ops **without** credit-ref-in-panic rules |

**SHA-256 (WT samples):**  
MarketShellNav PW `0956760DFD4F…` OW `C0C3FB729E7A…` · PanicIndexCenter PW `77D9A753EF9F…` OW `10CB127284B1…` · DBB engine PW `4D10497EEE08…` OW `B447ED91D6F4…` · ShellNav PW `B814AE94B9A4…` OW `02E644B02494…` · navy PW `7C994A533C02…` OW `1A82F2A8BD85…` · panic-css PW `FF25F0CC3CE9…` OW `F95E469E07A1…`

---

## 2. PANIC analysis

### 2.1 Score inputs

| Side | Core metrics | HY/BBB in score? | HY/BBB in panic UI? |
|------|--------------|------------------|---------------------|
| Probe HEAD | VIX/CNN/PC (panic-core-three lineage) | No | Had credit-ref block |
| Probe WT | Same + `resolveOfficialPanicScore` / quality gate | No | **Removed** credit-ref block |
| Ops HEAD | Mixed history | No (scoring) | RISK_METRICS historically included BofA in older shapes |
| Ops WT | `PANIC_CORE_METRICS` = 3 | No | **Re-adds** credit-ref section (display only) |

**Alignment with principles:** Probe WT is closest. Ops WT display of HY/BBB on panic page is **policy-hostile** even if “not in score” — prefer CORE surface only.

### 2.2 US session freshness (separate integration unit: **PANIC-FRESHNESS-PORT**)

| Asset | Ops | Probe |
|-------|-----|-------|
| `api/_lib/usEquitySession.js` | Present (tip `990e2f7f`) + WT env guard | **MISSING** |
| `panicDataFreshness.js` | Imports `classifyPanicCoreFreshness` from usEquitySession; core-3 session states | Large WT (+~171): presentation / untrusted / quality — **no** usEquitySession import |
| `panicServeMeta.js` | Uses `PANIC_MANUAL_ENTRY_GRACE_MS` from usEquitySession | Still raw `PANIC_STALE_AFTER_MS \|\| 6h` |
| Tests | `panicDataFreshness.test.js`, `scripts/us-equity-session-freshness.test.mjs` | Presentation/quality tests; **no** session module |

**Can ops freshness apply safely onto probe?**  
**Yes, as MERGE_SELECTIVELY — not wholesale overwrite.**

Safe approach:

1. Add `usEquitySession.js` from ops (**KEEP_OPS** tip + WT optional chaining guard).  
2. Keep probe `describePanicScorePresentation` / official score path (**KEEP_PROBE**).  
3. Teach probe freshness classifier to call `classifyPanicCoreFreshness` for LIVE/DELAYED/WAITING on the **three** inputs only.  
4. Wire `panicServeMeta` to shared grace constant.  
5. Port ops tests; do **not** change score formula / DCA / manual entry schema.  
6. **REJECT** merging ops PanicIndexCenter credit-ref UI as part of this unit.

**Risk:** Probe already redefined presentation states; naive file replace would lose Task 176/203 behavior → **REBUILD_REQUIRED** only if session+presentation cannot be composed (evidence so far says they can).

### 2.3 PANIC verdicts

| Change | Class |
|--------|-------|
| Probe official score + presentation | **KEEP_PROBE** |
| Probe remove HY/BBB from panic UI | **KEEP_PROBE** |
| Ops usEquitySession (+ guard) | **KEEP_OPS** → port unit |
| Ops panic credit-ref grid | **REJECT** (use CORE page) |
| Ops PanicIndexCenter wholesale | **REJECT** |
| Score formula / three inputs | **KEEP** frozen |

---

## 3. DBB analysis

| Topic | Finding |
|-------|---------|
| Thresholds / tranche | **Identical** on probe WT & ops WT (`36 / 15.4 / 0.01 / -4.2`, 50/50) |
| Universe | Both move product list to `ydsDailyBottomBuyUniverse.js` SSOT |
| Ops-only WT | Quality status/label/score on `buildEtfCard` |
| Probe handler WT | `equityDailyBottomBuyHandler.js` audience `pro`→`member` (membership mirror only) |
| CORE independence | Probe `CreditCycleBtdContextPanel` is context-only; not in formula |
| Stale / readiness | Not altered in the shared engine threshold block; gate logic lives in API handlers — probe handler change is audience label only |

| Change | Class |
|--------|-------|
| Thresholds / SPLIT_BUY_GUIDE | **KEEP_PROBE** (= ops; frozen) |
| Universe SSOT re-export | **KEEP_PROBE** |
| Ops quality card fields | **MERGE_SELECTIVELY** after API/universe parity check |
| Handler audience string | **KEEP_PROBE** |
| Formula edits | **REJECT** without approval |

---

## 4. Portfolio analysis

| Topic | Finding |
|-------|---------|
| `YdsPortfolioPage.jsx` | Not in dirty-11; committed blob **same** at probe/ops tips historically checked |
| Dirty portfolio code | Probe **untracked** `portfolioInvestmentAdapter.js`, `PortfolioInvestmentPanel.jsx` (realized/unrealized separation) |
| FIFO / partial sell | Existing trade-records / performance paths; no competing WT rewrite found in ops dirty set |
| Incomplete-quote lineage | Commit-level (main vs ops parallel) — **not** in the 11-file WT set; resolve in later portfolio tip audit |
| Data compatibility | Prefer no migration; adapters read existing holdings fields |

| Change | Class |
|--------|-------|
| Probe investment adapters | **KEEP_PROBE** |
| Ops portfolio tip quirks | **NEEDS_MORE_EVIDENCE** (separate from dirty-11) |
| Live trade ledger | **KEEP** / do not overwrite storage keys |

---

## 5. Firebase Auth analysis

| Topic | Probe | Ops |
|-------|-------|-----|
| `temporaryOwnerPro` | Comments: intentionally unused | Same comment lineage |
| Claims mutation in app path | Not in dirty product handlers | Untracked `scripts/set-owner-operator-claim.mjs` |
| Membership WT | Richer `operator`/`member` audience + `detailAccess` | Older `pro`/`operator`/`free` audience shape in committed helpers |
| Handler mirror | equity DBB audience → `member` | — |

| Change | Class |
|--------|-------|
| Probe membership WT (no bypass) | **KEEP_PROBE** |
| Ops claim scripts | **REJECT** auto-merge · **NEEDS_MORE_EVIDENCE** + human approval before any run |
| Production Claims | **Out of scope** — never in integration Task |

---

## 6. UI / Design analysis

| Surface | Probe | Ops | Recommend |
|---------|-------|-----|-----------|
| CORE | Full engine UI + public JSON | Stub “준비 중” page WT | **KEEP_PROBE** · **REJECT** ops stub |
| PANIC | Official score presentation | Session freshness + credit-ref chrome | Probe UI + ops freshness (unit) |
| DBB | Pages + CORE context panel | Engine quality fields | Probe pages · selective quality |
| Nav / routing | Live credit-cycle, home | statusLabel “준비 중” | **KEEP_PROBE** |
| Deep Navy | Probe WT + CORE/home CSS | Ops panic/nav polish | **MERGE_SELECTIVELY** tokens |
| Vite port | 5199 strict | 5173 runtime today | **KEEP_PROBE** local-dev rule |

Component duplication: credit-cycle exists only on probe; panic/dbb/shell exist both with divergent WT.

---

## 7. Feature preservation & integration recommendations (roll-up)

| Area | Preserve | Class |
|------|----------|-------|
| CORE engine + evidence + reports | Probe only | **KEEP_PROBE** |
| PANIC score 3-metric + presentation | Probe WT | **KEEP_PROBE** |
| PANIC US session freshness | Ops `usEquitySession` + tests | **KEEP_OPS** / **MERGE_SELECTIVELY** |
| HY/BBB on panic page | — | **REJECT** |
| DBB formula | Both (identical) | **KEEP_PROBE** |
| DBB quality badges | Ops WT | **MERGE_SELECTIVELY** |
| Portfolio adapters | Probe untracked | **KEEP_PROBE** |
| Auth membership model | Probe WT | **KEEP_PROBE** |
| Claim setter scripts | Ops untracked | **REJECT** / evidence gate |
| Manifest/build JSON | — | **DUPLICATE** regenerate |
| Dirty-11 nav/panic/css | See §1 | KEEP_PROBE + selective merges |
| Temp / satellite WTs | Already on main | **DUPLICATE** history — no harvest |

---

## 8. Final canonical candidate

| Field | Decision (proposal) |
|-------|---------------------|
| Worktree | **`yds-web-wt-credit-cycle-probe`** |
| Branch | `feature/credit-cycle-probe` |
| Baseline HEAD | `1a8b132c` + preserve dirty/untracked until committed in approved Tasks |
| Dev URL | `http://127.0.0.1:5199/` |
| Ops role | **Donor** for PANIC-FRESHNESS-PORT (+ optional DBB quality / CSS tokens) |

Rationale: only tree with real CORE, Research9/10, Tasks 231–243, home insight, and policy-aligned panic UI direction.

---

## 9. Phased integration plan (execution = future approval)

| Phase | Name | Scope | Risk |
|-------|------|-------|------|
| **0** | Preflight | Confirm PRE-3 backup intact; export dirty inventories again | Low |
| **1** | Commit/stabilize P0 untracked on probe | `src/yds-credit-cycle-engine/**`, evidence, reports (separate commit Task) | Med (large add) |
| **2** | **PANIC-FRESHNESS-PORT** | Add `usEquitySession.js` (ops tip+guard); compose into probe `panicDataFreshness` + `panicServeMeta`; port tests; **no** PanicIndexCenter ops UI | Med |
| **3** | Dirty-11 resolve | Manifests regenerate; nav/config/tests KEEP_PROBE; PanicIndexCenter KEEP_PROBE; DBB engine selective; CSS selective | Med |
| **4** | Auth membership | Keep probe WT; run membership tests; **do not** run claim scripts | High if mishandled |
| **5** | DBB quality optional | Only if universe/API parity proven | Low–Med |
| **6** | Portfolio tip audit | Incomplete-quote lineage decision (outside dirty-11) | Med |
| **7** | Smoke | `:5199` CORE DS/DQ/DR, panic 3-metric+freshness, DBB thresholds, portfolio read, auth gates | — |
| **8** | Retire ops as daily driver | Stop using `:5173` as truth; Temp WT remove later | Ops |

### Expected change ranges (when approved)

| Unit | Files (approx) |
|------|----------------|
| PANIC-FRESHNESS-PORT | `usEquitySession.js` (new on probe), `panicDataFreshness.js`, `panicServeMeta.js`, 1–2 tests |
| Dirty-11 | 7 product files + 4 regenerables |
| Auth | `requireProMembership.js`, `userMembership.js`, `meMembershipHandler.js`, related tests |
| DBB quality | `ydsDailyBottomBuyEngine.js` (+ universe if needed) |

### Dependencies / collision risks

- Freshness port **depends on** not overwriting probe presentation.  
- Nav KEEP_PROBE **conflicts** with ops statusLabel “준비 중” for credit-cycle.  
- Membership audience rename **couples** to equity DBB handler WT.  
- CORE public JSON dirty must not be replaced by ops (ops lacks files).

---

## 10. Verification & rollback

### Test plan (per phase)

1. **PANIC:** unit tests for usEquitySession + freshness; UI shows only 3 score inputs; HY/BBB absent from panic score/UI; manual entry still works; no formula drift.  
2. **DBB:** integrity test; thresholds assert; tranche copy unchanged; CORE panel independent.  
3. **Portfolio:** read existing ledger; realized/unrealized adapters.  
4. **Auth:** detailAccess operator vs member; confirm no temporaryOwnerPro path.  
5. **UI:** `:5199` smoke CORE/PANIC/DBB/Home; mobile nav.  
6. **Build:** `npm run build` in probe `vite-project`.

### Rollback

| Layer | Method |
|-------|--------|
| File-level | Restore from `_yds-preservation/PRE-3-20261130` copies |
| Git tip | Remain on `1a8b132c` until explicit commits; revert new commits only with approval |
| Forbidden | `reset --hard`, `clean`, force-push |

### Done criteria (integration Task later)

- [ ] Canonical = probe @ agreed commit  
- [ ] CORE tip freeze scores unchanged unless separately approved  
- [ ] PANIC still 3 inputs; freshness session-aware  
- [ ] DBB thresholds unchanged  
- [ ] No Claims scripts executed  
- [ ] Ops not required for daily `:5199` dev  
- [ ] PRE-3 backup still valid reference  

---

## 11. GO / HOLD

| Decision object | Status |
|-----------------|--------|
| This blueprint (analysis complete) | **COMPLETE** |
| Execute code integration now | **HOLD** |
| PANIC-FRESHNESS-PORT design | **GO to plan** (needs separate approval to code) |
| Auto-merge dirty-11 | **HOLD** |
| Canonical selection opinion | **Probe** (pending user confirm) |

---

## Close-out

| Item | Result |
|------|--------|
| Conflict files compared | **11 / 11** four-way |
| Four-version result | 10 files all four hashes distinct; DBB engine **PH==OH**, PW≠OW |
| Preserve guidance | CORE/PANIC UI/membership/DBB thresholds → probe; freshness module → ops port |
| Freshness applicability | **Yes, selective compose** |
| Canonical opinion | **probe / 1a8b132c / :5199** |
| Integration order | §9 phases 0→8 |
| Report path | `reports/worktree-consolidation/TASK-243-PRE-4-INTEGRATION-BLUEPRINT.md` |
| Original git status changed? | **No** (dirty 345 / 25 unchanged) |
| Final | **HOLD** (design only) |

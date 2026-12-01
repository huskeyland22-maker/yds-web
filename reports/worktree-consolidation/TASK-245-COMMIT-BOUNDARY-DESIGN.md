# Task 245 — Commit Boundary Design

**Decision: COMPLETE**  
**Mode:** Design only — **no** `git add` / `commit` / `push` / restore / product edits  
**Date:** 2026-12-01  
**Inputs:** `TASK-244-DIRTY-WORKTREE-CLASSIFICATION.md`, `TASK-244-DIRTY-INVENTORY.json`

---

## 1. 작업 시작 상태

| Check | Expected | Actual | Result |
|---|---|---|---|
| Worktree | `yds-web-wt-credit-cycle-probe` | match | OK |
| Branch | `feature/credit-cycle-probe` | match | OK |
| HEAD | `1a8b132c` | `1a8b132c7f7e…` | OK |
| Dirty porcelain | 350 | **350** | OK |
| CORE engine vs PRE-3 | 114/114 | **114/114** | OK |

**HOLD:** not triggered.

---

## 2. Group A 29개 재검증 결과

Task 244 목록을 현재 porcelain/diff/import 기준으로 다시 검증했다.  
**결론: 29개를 그대로 5커밋에 나눠 넣으면 안전하지 않다.**  
특히 PANIC UI·DBB integrity·Portfolio 테스트는 Group B / Unclassified 의존이 있다.

| # | Path | Status | Area | Independent? | Finding |
|---:|---|---|---|---|---|
| 1 | `api/_lib/panicServeMeta.js` | `M` | PANIC | **with session only** | Imports untracked `usEquitySessionFreshness.js`. Call signature still `(rows,data[,opts])` → dirty `panicPipeline`/`panicApiHandlers` **not** required. |
| 2 | `api/_lib/usEquitySession.js` | `??` | PANIC | with freshness | Re-export shim only. |
| 3 | `api/_lib/usEquitySessionFreshness.js` | `??` | PANIC | **yes (API core)** | Session/calendar/freshness SSOT. |
| 4 | `vite-project/src/utils/panicCoreSessionFreshness.js` | `??` | PANIC | with API | Client wrapper → freshness module. |
| 5 | `scripts/us-equity-session-freshness.test.mjs` | `??` | PANIC | with API | 29 passed (this run). |
| 6 | `scripts/panic-score-regression-freshness-port.test.mjs` | `??` | PANIC | **deferred to A2** | Imports `panicOfficialScore.js` (untracked) → quality → **dirty** `ydsHomeSummaryEngine.js`. |
| 7 | `YdsPanicIndexCenter.jsx` | `M` | PANIC | **not alone** | Needs WT `describePanicScorePresentation` / `PANIC_ROLE_LINE` (not in HEAD), `panicCoreSessionFreshness`, `panicOfficialScore`. |
| 8 | `yds-panic-premium.css` | `M` | PANIC | with IndexCenter | Session freshness chip styles. |
| 9 | `ydsDailyBottomBuyEngine.js` | `M` | DBB | **mostly yes** | Universe SSOT on HEAD is clean. |
| 10 | `ydsDbbIntegrity177.test.js` | `??` | DBB | **not alone** | Asserts `statusKind` UNMET/NO_DATA → requires dirty `ydsHomeSummaryEngine.js`. |
| 11 | `portfolioInvestmentAdapter.js` | `??` | PORTFOLIO | **yes (logic)** | Storage/quote/V5 deps are CLEAN on HEAD. |
| 12 | `PortfolioInvestmentPanel.jsx` | `??` | PORTFOLIO | with adapter | UI only. |
| 13 | `investmentAdapters.test.js` | `??` | PORTFOLIO | **no** | Also imports watchlist/symbol/splitBuy/home adapters (still Group B untracked). |
| 14 | `MarketShellNav.jsx` | `M` | UI | **yes (nav core)** | Adds `MarketShellDockActions` + optional `statusLabel`. |
| 15 | `ydsShellNavConfig.js` | `M` | UI | with nav | Credit live (no Ops `준비 중`). |
| 16 | `ydsShellNavConfig.test.js` | `M` | UI | with nav | 4 passed. |
| 17–28 | `TASK-243-*.md` (12 files) | `??` | RESEARCH | **yes (docs)** | Docs-only; path-level add only. |
| 29 | `TASK-244-DIRTY-INVENTORY.json` | `??` | RESEARCH | optional | Large machine inventory; prefer with Task 244/245 docs, not mixed into product commits. |

### Revalidation verdict on original Group A

| Bucket | Safe as originally listed? | Action |
|---|---|---|
| PANIC freshness API (#1–5) | Yes as one unit | **Commit A1** |
| PANIC UI + score regression (#6–8) | No | **Commit A2** after expanding required deps; after home summary available |
| DBB (#9–10) | Engine yes / test no | **Commit B** must add `ydsHomeSummaryEngine.js` |
| Portfolio (#11–13) | Adapter+panel yes / multi-adapter test no | **Commit C** exclude shared test **or** expand all adapters |
| UI nav (#14–16) | Yes | **Commit D**; sidebar/drawer stay Group B |
| Docs (#17–28) | Yes | **Commit E**; inventory optional |

---

## 3. 기능별 커밋 경계 (권장 구조)

원안 A–E를 **의존성 때문에 세분화**한다.

```
E (docs)
 → A1 (PANIC session/serve-meta API)
 → B  (DBB engine + home summary statusKind + integrity test)
 → A2 (PANIC IndexCenter UI + presentation/quality stack)
 → C  (Portfolio quote adapter + panel)
 → D  (Shell nav)
```

**CORE 114 · Group B 잔여 · Unclassified 잔여 · Ops 25:** 모든 커밋에서 제외 (B에 넣는 home summary는 Unclassified→명시적 승격 예외 1건).

---

## 4. 각 커밋의 파일 목록

### Commit E — Task 243 Documentation (최저 위험)

**Include (path-level `git add` only):**

- `reports/worktree-consolidation/TASK-243-AUTH-CONFLICT-INTEGRATION.md`
- `reports/worktree-consolidation/TASK-243-DBB-CONFLICT-INTEGRATION.md`
- `reports/worktree-consolidation/TASK-243-FINAL-INTEGRATION-AUDIT.md`
- `reports/worktree-consolidation/TASK-243-PANIC-CONFLICT-INTEGRATION-1.md`
- `reports/worktree-consolidation/TASK-243-PANIC-FRESHNESS-PORT-2.md`
- `reports/worktree-consolidation/TASK-243-PANIC-FRESHNESS-PORT.md`
- `reports/worktree-consolidation/TASK-243-PORTFOLIO-CONFLICT-INTEGRATION.md`
- `reports/worktree-consolidation/TASK-243-PRE-2-PRESERVATION-AUDIT.md`
- `reports/worktree-consolidation/TASK-243-PRE-3-BACKUP-REPORT.md`
- `reports/worktree-consolidation/TASK-243-PRE-4-INTEGRATION-BLUEPRINT.md`
- `reports/worktree-consolidation/TASK-243-PRE-5-READINESS-REPORT.md`
- `reports/worktree-consolidation/TASK-243-UI-CONFLICT-INTEGRATION.md`

**Optional same commit or follow-up docs commit:**

- `TASK-244-DIRTY-WORKTREE-CLASSIFICATION.md`
- `TASK-244-DIRTY-INVENTORY.json`
- `TASK-245-COMMIT-BOUNDARY-DESIGN.md`

**Exclude:** entire `reports/worktree-consolidation/` directory (classifier helpers, Ops residual JSON, other noise); all product code; CORE.

**Staging plan (future approval only):**

```text
git add reports/worktree-consolidation/TASK-243-AUTH-CONFLICT-INTEGRATION.md
git add reports/worktree-consolidation/TASK-243-DBB-CONFLICT-INTEGRATION.md
… (each TASK-243-*.md individually)
# NEVER: git add reports/worktree-consolidation/
```

| Risk | Rollback | Approval |
|---|---|---|
| Low | Revert docs commit | User OK for docs-only |

---

### Commit A1 — PANIC Freshness API

**Include:**

| File | Why |
|---|---|
| `api/_lib/usEquitySessionFreshness.js` | Session/freshness SSOT |
| `api/_lib/usEquitySession.js` | Compat re-export |
| `api/_lib/panicServeMeta.js` | Session-aware `isStale` + official row filter |
| `vite-project/src/utils/panicCoreSessionFreshness.js` | Client evaluator |
| `scripts/us-equity-session-freshness.test.mjs` | Gate |

**Exclude (explicit):**

- `YdsPanicIndexCenter.jsx`, `yds-panic-premium.css`
- `panicDataFreshness.js`, `vite-project/src/panic/**`
- `panicApiHandlers.js`, `panicPipeline.js`, `api/panic.js`, `panicStore.js`
- `tradingScores.js`, `MembershipContext.jsx`, `panicBottomDcaSignal.js`
- CORE / Auth / DBB / Portfolio / Nav

**Expected change:** America/New_York manual-core freshness; ICE early-close 2025–27; `NON_STRICT` product score math untouched.

**Tests (this design run):**

```text
node --test scripts/us-equity-session-freshness.test.mjs
→ 29 pass / 0 fail
```

| Risk | Medium-Low | API meta shape gains `freshness.*`; callers still use `isStale` |
| Rollback | Revert commit; restore untracked trio from PRE-5\* if needed |
| Approval | Explicit “Commit A1 승인” |

---

### Commit B — DBB Engine (+ Home summary packaging required by tests)

**Include:**

| File | Why |
|---|---|
| `vite-project/src/content/ydsDailyBottomBuyEngine.js` | SSOT 15 ETF packaging + quality fields; thresholds unchanged |
| `vite-project/src/content/ydsHomeSummaryEngine.js` | **Required expand** — integrity test `statusKind` UNMET/NO_DATA; also unlocks later A2 `isValidPutCallRatio` |
| `vite-project/src/content/ydsDbbIntegrity177.test.js` | Integrity gate |

**Exclude:**

- `api/_lib/equityDailyBottomBuyHandler.js`, daily/equity API utils, DBB pages
- `.cache/dbb-hist-233/**`
- Panic DCA signal (separate)
- CORE

**Note:** `ydsDailyBottomBuyUniverse.js` is CLEAN on HEAD — do not stage.

**Tests (this design run):**

```text
cd vite-project && npx vitest run src/content/ydsDbbIntegrity177.test.js
→ 8 pass / 0 fail
```

| Risk | Medium | Home summary is wide diff (179+/76−); review before approve |
| Rollback | Revert; engine still in PRE-5d |
| Approval | Explicit “Commit B 승인” + home-summary include ack |

---

### Commit A2 — PANIC IndexCenter / Presentation Stack

**Prerequisite:** Commit B already on branch (so `isValidPutCallRatio` + home helpers exist on HEAD), **or** include home summary inside A2 instead of B (not recommended — mixes DBB+PANIC).

**Include:**

| File | Why |
|---|---|
| `vite-project/src/utils/panicDataFreshness.js` | `describePanicScorePresentation`, `PANIC_ROLE_LINE` (absent on HEAD) |
| `vite-project/src/panic/panicDataQuality.js` | Official score gate |
| `vite-project/src/panic/panicOfficialScore.js` | `resolveOfficialPanicScore` |
| `vite-project/src/components/market-analysis/YdsPanicIndexCenter.jsx` | Session chip + official score UI |
| `vite-project/src/styles/yds-panic-premium.css` | Chip/session styles |
| `scripts/panic-score-regression-freshness-port.test.mjs` | Score unchanged gate |

**Optional same commit:** `vite-project/src/panic/panicDataQuality203.test.js` (if present and green).

**Exclude:**

- Other `vite-project/src/panic/*` (`panicLiveReadAdapter*`, `panicStagingMode.js`) unless tests require
- Dirty panic pipeline/handlers/store
- Membership / tradingScores / Bottom DCA (IndexCenter already used Membership on HEAD)

**Tests (this design run, full WT):**

```text
node --experimental-vm-modules --test scripts/panic-score-regression-freshness-port.test.mjs
→ 3 pass / 0 fail
```

| Risk | Medium-High | Multi-file expand beyond original Group A |
| Rollback | Revert A2; keep A1 |
| Approval | Explicit “Commit A2 승인” after B |

---

### Commit C — Portfolio Quote (incomplete MTM)

**Include (narrow / recommended):**

| File | Why |
|---|---|
| `vite-project/src/investment/portfolioInvestmentAdapter.js` | null MTM when quote missing |
| `vite-project/src/components/investment/PortfolioInvestmentPanel.jsx` | Panel consumer |

**Exclude from narrow C:**

- `investmentAdapters.test.js` (**demote to Group B for commit purposes**) — imports other untracked adapters
- `HomeInvestmentInsightStrip.jsx`, `BottomBuyUnifiedPanel.jsx`, other investment panels/adapters
- Dirty `App.jsx` wiring

**Alternate C-full (only if user wants tests in same commit):** add all of:

- `symbolAnalysisAdapter.js`, `watchlistInvestmentAdapter.js`, `splitBuySimAdapter.js`, `homeInvestmentInsightAdapter.js`
- matching panels as needed
- `investmentAdapters.test.js` (7 passed on WT)

| Risk | Low–Medium (narrow) / Medium (full) |
| Tests WT | `npx vitest run src/investment/investmentAdapters.test.js` → 7 pass (needs sibling adapters on disk) |
| Approval | Choose **C-narrow** or **C-full** explicitly |

---

### Commit D — UI Navigation

**Include:**

| File | Why |
|---|---|
| `vite-project/src/components/layout/MarketShellNav.jsx` | `statusLabel` optional; `MarketShellDockActions` |
| `vite-project/src/content/ydsShellNavConfig.js` | Credit live nav; no Ops stub label |
| `vite-project/src/content/ydsShellNavConfig.test.js` | Gate |

**Recommended add (same feature, dirty, not in original 29):**

- `scripts/yds-shell-nav-config.test.mjs` (mirror test)

**Exclude:**

- `AppSidebar.jsx`, `MobileDrawer.jsx` (depend on DockActions **after** D; commit later)
- `yds-navy-system.css`, `yds-shell-nav-unified.css`
- CORE credit UI stubs from Ops

**Tests (this design run):**

```text
cd vite-project && npx vitest run src/content/ydsShellNavConfig.test.js
→ 4 pass / 0 fail
```

| Risk | Low–Medium | Sidebar/drawer remain dirty until follow-up |
| Approval | Explicit “Commit D 승인” |

---

## 5. 파일 간 의존성

```text
[A1]
usEquitySessionFreshness ← usEquitySession (re-export)
        ↑
 panicServeMeta
        ↑
 panicCoreSessionFreshness (client)

[B]
ydsDailyBottomBuyUniverse (HEAD clean)
        ↑
ydsDailyBottomBuyEngine ← ydsDbbIntegrity177.test
ydsHomeSummaryEngine   ← ydsDbbIntegrity177.test (statusKind)
        ↑
   (also feeds A2)

[A2]
ydsHomeSummaryEngine.isValidPutCallRatio (from B)
        ↑
 panicDataQuality ← panicOfficialScore ← YdsPanicIndexCenter
 panicDataFreshness (presentation)    ← YdsPanicIndexCenter
 panicCoreSessionFreshness (from A1)  ← YdsPanicIndexCenter
 yds-panic-premium.css                ← IndexCenter classes

[C-narrow]
portfolio storages/quotes/V5 (HEAD clean)
        ↑
 portfolioInvestmentAdapter ← PortfolioInvestmentPanel
 (App/Home strips stay uncommitted)

[D]
ydsShellNavConfig ← MarketShellNav
        ↑ (later)
 AppSidebar / MobileDrawer (Group B follow-up)
```

**Do not** co-commit Ops residual paths. **Do not** co-commit CORE engine.

---

## 6. 테스트 및 검증 결과 (design-time, WT)

| Suite | Command | Result |
|---|---|---|
| Session freshness | `node --test scripts/us-equity-session-freshness.test.mjs` | **29 pass** |
| Score regression | `node --experimental-vm-modules --test scripts/panic-score-regression-freshness-port.test.mjs` | **3 pass** |
| DBB integrity | `npx vitest run src/content/ydsDbbIntegrity177.test.js` | **8 pass** |
| Shell nav | `npx vitest run src/content/ydsShellNavConfig.test.js` | **4 pass** |
| Investment adapters | `npx vitest run src/investment/investmentAdapters.test.js` | **7 pass** |
| Dirty after tests | porcelain | **350** (unchanged) |
| CORE PRE-3 SHA | live vs bak | **114/114** |

These results validate **working tree** behavior. Post-commit CI must re-run on the **staged subset** after each approved commit (Task 246+).

---

## 7. CORE P0 보호 확인

| Rule | Status |
|---|---|
| No CORE engine path in any proposed commit | **Confirmed** |
| PRE-3 SHA 114/114 preserved | **Confirmed** this run |
| `NON_STRICT_PIT` / `STRICT_PIT_BLOCKED` not altered | **Confirmed** (no engine edits) |
| Group A must not `git add src/yds-credit-cycle-engine` | **Hard exclude** |

---

## 8. Group B / Unclassified 보호 확인

| Class | Policy |
|---|---|
| Group B (~938 expanded) | Remain uncommitted except **explicit expands** listed in A2/B |
| Unclassified 100 | Remain uncommitted except **`ydsHomeSummaryEngine.js` → Commit B** (documented promotion) |
| Auth stack | Still Group B — no Claims commit |
| `.cache/**` | Never stage |

---

## 9. Ops donor 보호 확인

Ops (`990e2f7f`, dirty 25) residual stays **out of probe commits**.

Especially exclude forever from these boundaries:

- `scripts/set-owner-operator-claim.mjs`
- Ops-only verify/deploy scripts
- Ops `CreditCyclePage` / recommend-date / navy diffs that conflict with probe KEEP decisions

---

## 10. 권장 커밋 순서

| Order | Commit | Risk | Why this order |
|---:|---|---|---|
| 1 | **E** Docs | Low | No runtime coupling |
| 2 | **A1** PANIC API freshness | Med-Low | Foundation; no UI presentation deps |
| 3 | **B** DBB + home summary | Medium | Unlocks integrity + A2 import |
| 4 | **A2** PANIC UI stack | Med-High | Needs B (+ A1) |
| 5 | **C-narrow** Portfolio | Low-Med | Independent of A/B/D |
| 6 | **D** Shell nav | Low-Med | Independent; enables later sidebar commit |

C and D are interchangeable after E; keep A1→B→A2 strict.

---

## 11. 실제 커밋 실행을 위한 승인 대상

다음을 **한 묶음씩** 명시 승인할 것 (예: `Commit E 승인`, `Commit A1 승인`).

| Approval ID | Scope | Staging discipline |
|---|---|---|
| **APPROVE-E** | 12× TASK-243 md (±244/245 docs) | Per-file `git add`; no directory add |
| **APPROVE-A1** | 5 freshness API/client/test files | Per-file; exclude handlers/pipeline |
| **APPROVE-B** | DBB engine + **home summary** + integrity test | Ack home-summary expansion |
| **APPROVE-A2** | IndexCenter + CSS + panicDataFreshness + panicDataQuality + panicOfficialScore + score regression test | Only after A1+B on HEAD |
| **APPROVE-C-NARROW** or **APPROVE-C-FULL** | Portfolio adapter(+panel) ± all investment adapters/test | Choose one |
| **APPROVE-D** | MarketShellNav + shell nav config + tests (± scripts nav test) | Exclude sidebar/drawer |

**Still not approved by this task:** any `git add` / `commit` / `push`.

---

## 12. Final Decision: COMPLETE / PARTIAL / HOLD

### **COMPLETE**

| Criterion | Met |
|---|---|
| Group A 29 re-verified against live tree | Yes |
| Commit units with include/exclude lists | Yes (E, A1, B, A2, C, D) |
| Dependencies mapped | Yes |
| Tests run for proposed gates | Yes |
| CORE 114 protected | Yes |
| Dirty 350 preserved / no staging | Yes |
| Report written | Yes |

**Partial notes (design honesty, not HOLD):**

- Original “Commit A” split into **A1 + A2** due to presentation/quality coupling.
- Original DBB test requires **home summary** expand.
- Portfolio shared test **demoted** unless C-full approved.

---

### Appendix — Mapping original 29 → proposed commits

| Original Group A path | Proposed commit |
|---|---|
| usEquitySessionFreshness / usEquitySession / panicServeMeta / panicCoreSessionFreshness / us-equity-session-freshness.test | **A1** |
| YdsPanicIndexCenter / yds-panic-premium.css / panic-score-regression test | **A2** (+ expands) |
| ydsDailyBottomBuyEngine / ydsDbbIntegrity177.test | **B** (+ home summary) |
| portfolioInvestmentAdapter / PortfolioInvestmentPanel | **C-narrow** |
| investmentAdapters.test.js | **C-full only** (else stay uncommitted) |
| MarketShellNav / ydsShellNavConfig / ydsShellNavConfig.test | **D** |
| TASK-243-*.md | **E** |
| TASK-244-DIRTY-INVENTORY.json | **E optional** |

### Appendix — Required expands beyond original 29

| File | Into commit | Reason |
|---|---|---|
| `vite-project/src/content/ydsHomeSummaryEngine.js` | B | Integrity `statusKind`; A2 `isValidPutCallRatio` |
| `vite-project/src/utils/panicDataFreshness.js` | A2 | Presentation helpers missing on HEAD |
| `vite-project/src/panic/panicDataQuality.js` | A2 | Official score gate |
| `vite-project/src/panic/panicOfficialScore.js` | A2 | IndexCenter + regression import |
| `scripts/yds-shell-nav-config.test.mjs` | D optional | Mirror of nav tests |

---

**End of Task 245.** Awaiting per-commit user approval before any staging.

# Task 246 — Remaining Dirty Final Classification & Integration Readiness Audit

**Result: COMPLETE**  
**Mode:** READ-ONLY (no product edits, no staging/commit/push/deploy)  
**Date:** 2026-12-01  
**Inventory:** `reports/worktree-consolidation/TASK-246-DIRTY-INVENTORY.json`

---

## 1. 감사 기준 HEAD 및 Branch

| Check | Expected | Actual |
|---|---|---|
| Worktree | `yds-web-wt-credit-cycle-probe` | OK |
| Branch | `feature/credit-cycle-probe` | OK |
| HEAD | `0469ab79…` | `0469ab7947b4a32d33565ebfe0623cb81b02c732` |
| Tip message | `feat(ui): integrate shell navigation` | OK |
| Staging | empty | OK |
| Ahead of `@{u}` | 6 | **6** |

### Task 245 parent chain (unpushed)

```
1a8b132c  (pre-T245 tip)
85938a74  E  docs(yds): preserve task 243 integration records
b9fa6a43  A1 feat(panic): integrate US session freshness
ae48458c  B  feat(dbb): integrate engine and home summary
4827d4c8  A2 feat(panic): integrate freshness quality and presentation
1c5b44d6  C  fix(portfolio): guard missing quote valuation
0469ab79  D  feat(ui): integrate shell navigation   ← HEAD
```

### Dirty count note

| Metric | Value |
|---|---:|
| Expected porcelain (post-D) | ~351 |
| Inventory snapshot porcelain | **352** |
| End-of-audit porcelain | **353** |
| Expanded files (inventory) | **941** |

Porcelain +2 vs post-D baseline is from **audit artifacts** under `reports/worktree-consolidation/` (`_task246_audit.mjs`, `TASK-246-DIRTY-INVENTORY.json`, and this report). No product tree cleanup/reset was performed.

---

## 2. 전체 Dirty 집계

### Status (expanded)

| Status | Count |
|---|---:|
| Modified tracked | 73 |
| Deleted tracked | 1 (`.vercel/README.txt`) |
| Untracked | 867 |
| **Expanded total** | **941** |

### By functional area

| Area | Count |
|---|---:|
| CORE | 467 |
| RESEARCH | 219 |
| UNCLASSIFIED | 65 |
| DBB | 61 |
| PANIC | 52 |
| MARKET_DATA | 31 |
| UI | 12 |
| AUTH | 11 |
| PORTFOLIO | 9 |
| INFRA | 8 |
| UI_NAV | 6 |

---

## 3. CORE 114/114 SHA

| Check | Result |
|---|---|
| Live `src/yds-credit-cycle-engine/**` | **114** |
| PRE-3 backup | **114** |
| SHA-256 match | **114 / 114** |
| Mismatch / missing | **0** |
| `NON_STRICT_PIT` | **Preserved** |
| `STRICT_PIT_BLOCKED` | **Preserved** (`coreReleaseMetadataGovernance.js`) |

**Verdict:** P0 CORE tip engine intact. All engine paths classified **Group C — PRESERVE**. Do not commit/strict-promote without a dedicated CORE boundary.

---

## 4. Auth / Membership 감사

### Dirty Auth set (11)

| Path | Status |
|---|---|
| `api/_lib/requireProMembership.js` | M |
| `api/_lib/userMembership.js` | M |
| `api/_lib/meMembershipHandler.js` | M |
| `vite-project/src/context/MembershipContext.jsx` | M |
| `vite-project/src/content/ydsMembership.js` | M |
| `vite-project/src/content/ydsMembership.test.js` | M |
| `vite-project/src/hooks/useMembershipQuery.js` | M |
| `vite-project/src/utils/requireProMembership.test.js` | M |
| `scripts/me-membership-dispatch.test.mjs` | M |
| `scripts/operator-detail-access.test.mjs` | M |
| `vite-project/src/App.googleAuthSignIn.test.mjs` | M |

### Policy observations (diff-based)

- Server gate still rejects client `isPro` / plan trust (`requireProMembership` header comments + `resolveDetailAccess`).
- Operator via Firebase `role=operator` claim; PRO via ledger — audiences separated.
- `temporaryOwnerPro` **documented as unused** on this branch (`meMembershipHandler` + requirePro comment). Tests assert no temporary bypass wiring.
- Related membership tests: **27 pass** (node) + vitest membership **16 pass**.

### GoogleAuth failure (pre-existing coupling)

- `App.googleAuthSignIn.test.mjs` (node:test) **FAIL** on assertion expecting `settleGoogleRedirectSignIn(auth).then((user) =>` in `App.jsx`.
- Dirty `App.jsx` contains `settleGoogleRedirectSignIn` but call-site shape differs from test expectation.
- Vitest runner reports “No test suite found” (file is node:test style) — use `node --test` for this file.

### Classification

**AUTH-DEPENDENCY-BLOCKED**

Reasons:

1. Claims-sensitive surface — no Production Claims write in any follow-up without explicit approval.
2. GoogleAuth test blocked by dirty `App.jsx` (UNCLASSIFIED / Group D) — Auth commit alone leaves App.jsx mismatch.
3. Minimum future Auth slice (design only): the 11 files above **plus** coordinated `App.jsx` auth call-site OR test expectation alignment — **not** this audit’s commit.

---

## 5. UI Navigation 잔여 감사

### Residual after Commit D

| Path | Status | Notes |
|---|---|---|
| `AppSidebar.jsx` | M | Imports `MarketShellDockActions` (now on HEAD via D) |
| `MobileDrawer.jsx` | M | Same DockActions wiring |
| `SidebarAccountPanel.jsx` | M | Account dock panel |
| `yds-navy-system.css` | M | Deep Navy surfaces |
| `yds-shell-nav-unified.css` | ?? | Shell nav CSS |
| `yds-home-today.css` | M | Adjacent home CSS (UI_NAV classifier spill) |

### Dependency vs Commit D

- HEAD `MarketShellNav.jsx` **exports** `MarketShellDockActions` + default nav.
- Residual sidebar/drawer **consume** DockActions — safe **after** D (already committed).
- Default-import-only consumers remain compatible; residual updates are additive DockActions usage.
- Credit live / no Ops `준비 중` already gated in committed nav config tests.

### Classification

**UI-NAV-COMMIT-CANDIDATE**

Recommended next UI slice (not staged now):

1. `AppSidebar.jsx`
2. `MobileDrawer.jsx`
3. `SidebarAccountPanel.jsx`
4. `yds-navy-system.css`
5. `yds-shell-nav-unified.css`

Optional later: `yds-home-today.css` (verify Deep Navy vs home-only scope before bundling).

---

## 6. Investment Adapter 감사

### Commit C preservation

| Check | Result |
|---|---|
| `portfolioInvestmentAdapter.js` / panel | **CLEAN on HEAD** (committed) |
| `price_missing` / null MTM guard | **Present** |
| FIFO via `buildV5Holdings` | **Unchanged contract** |

### Remaining untracked (10)

- Adapters: `symbolAnalysis`, `watchlist`, `splitBuySim`, `homeInvestmentInsight`
- Panels: `HomeInvestmentInsightStrip`, `SplitBuySimPanel`, `SymbolAnalysisPanel`, `WatchlistInvestmentPanel`, `PanicLiveStatusPanel`
- Shared: `investmentAdapters.test.js` (imports **all** sibling adapters + committed portfolio adapter)

### Tests

- Shared vitest `investmentAdapters.test.js`: **7 pass** on WT (requires sibling adapters on disk).
- Cannot commit test without siblings → **C-full** style boundary only.

### Classification

**INVESTMENT-DEPENDENCY-BLOCKED** (until C-full approved)

Do not reopen committed portfolio adapter unless regression found.

---

## 7. 기타 잔여 (요약)

| Bucket | Examples | Treatment |
|---|---|---|
| PANIC residual (52) | `panicApiHandlers`, `panicPipeline`, `panicStore`, staging reports | Group **B** — keep after A1/A2; separate handler commit later |
| DBB residual | handler/pages/API, `.cache/dbb-hist-233` | Engine committed; cache → **E**; code → **B** |
| CORE UI/JSON/cache | credit-cycle UI, alfred cache, evidence docs | **C** preserve |
| MARKET_DATA (31) | `market-data-history/**`, composite | **D** investigate rights/quality |
| RESEARCH | ops reports, Task 244/245 docs | Docs Task 244/245 → **A**; bulk ops reports → **B** |
| INFRA drafts | `*.draft.js`, cron draft | **D** |
| Manifests / build-version | public manifests | **E** (regen noise) unless release intentionally bumps |
| Unclassified | `App.jsx`, `main.jsx`, tradingScores, home engines | **D** — especially App.jsx (Auth test coupling) |

---

## 8. Final A–E classification counts

| Group | Meaning | Expanded count |
|---|---|---:|
| **A** READY TO COMMIT | Independent follow-ups (UI residual + Task 244/245 docs) | **9** |
| **B** DEPENDENCY BLOCKED | Needs sibling commits / Claims review | **252** |
| **C** PRESERVE | CORE tip + evidence/cache tip | **545** |
| **D** INVESTIGATE | Unclear / drafts / App.jsx / market-data | **82** |
| **E** EXCLUDE candidates | Cache dumps, manifests, `.vercel` delete residue | **53** |

**E ≠ delete-now.** Exclusion still requires separate approval + backup.

### Group A detail (design-only next commits)

**UI-NAV follow-up (5–6 files):** AppSidebar, MobileDrawer, SidebarAccountPanel, yds-navy-system.css, yds-shell-nav-unified.css (± home-today.css after review).

**Docs (4):** Task 244 classification/inventory/ops residual + Task 245 boundary design (± this Task 246 report).

---

## 9. Push readiness

| Factor | Assessment |
|---|---|
| 6-commit parent chain | Linear, intact E→A1→B→A2→C→D |
| Remote tracking | `origin/feature/credit-cycle-probe`, **ahead 6** |
| Dirty vs push | Push sends **commits only**; dirty WT remains local |
| CORE tip | Untracked; not in the 6 commits — intentional |
| Auth / Claims | Dirty; not in the 6 commits — good |
| Regression risk of pushed 6 | Bounded by Task 245 tests at commit time |
| CI / Preview | Not run in this audit |

### Push verdict: **PUSH-READY-WITH-CONDITIONS**

Conditions (must be acknowledged before any push approval):

1. Push is **feature branch only** — no Production deploy from this audit.
2. Local dirty (~351–353 porcelain / 941 expanded) **remains** after push — expected.
3. Do not force-push; no rebase.
4. Prefer CI/Preview smoke after push (explicit later task).
5. CORE 114 and Auth Claims stay out of remote until dedicated approved commits.

**Push not executed.**

---

## 10. Build / test status (spot checks this audit)

| Suite | Result |
|---|---|
| Membership / requirePro / operator (node) | **27 pass** |
| Membership vitest | **16 pass** |
| Investment shared adapters | **7 pass** |
| GoogleAuth (node:test) | **FAIL** (App.jsx call-site assertion) |
| CORE SHA | **114/114 PASS** |
| Full `npm run build` | Not re-run in T246 (passed at Commit D gate); recommend before push |

---

## 11. 미해결 위험

1. **App.jsx ↔ GoogleAuth test mismatch** blocks clean Auth packaging.
2. **CORE tip still untracked** — largest preservation burden; accidental `git add` of engine tree would be catastrophic without boundary design.
3. **PANIC handlers** still dirty alongside committed freshness/UI — risk of mixing if directory-staged.
4. **Market-data-history / drafts** rights & staging write risk if casually committed.
5. **Porcelain inflation** from report helpers — classify under RESEARCH/A docs, do not “clean” with git clean.

---

## 12. 권장 다음 작업 순서 (no execution)

1. Optional: commit Task 244/245/246 **docs only** (path-level).
2. **UI-NAV residual** (AppSidebar / MobileDrawer / account / navy CSS) — after smoke on `:5199`.
3. **Auth packaging design** — include App.jsx auth call-site plan; Claims freeze checklist; then approve Auth commit separately.
4. **Investment C-full** — all sibling adapters + shared test (+ panels as needed).
5. **PANIC handler residual** boundary (separate from A1/A2).
6. Dedicated **CORE tip** commit boundary (NON_STRICT / STRICT_PIT_BLOCKED frozen).
7. Only then consider **push** of current 6 (+ any newly approved commits) under explicit push approval.
8. Deploy remains separate from push.

---

## 13. Final status block

| Field | Value |
|---|---|
| Result | **COMPLETE** |
| HEAD | `0469ab7947b4a32d33565ebfe0623cb81b02c732` |
| Branch | `feature/credit-cycle-probe` |
| Branch ahead | **6** |
| Dirty porcelain | **353** (post-audit artifacts; baseline ~351) |
| Expanded file count | **941** |
| CORE SHA | **114/114 PASS** |
| AUTH classification | **AUTH-DEPENDENCY-BLOCKED** |
| UI NAV classification | **UI-NAV-COMMIT-CANDIDATE** |
| INVESTMENT classification | **INVESTMENT-DEPENDENCY-BLOCKED** |
| Groups A/B/C/D/E | **9 / 252 / 545 / 82 / 53** |
| Push readiness | **PUSH-READY-WITH-CONDITIONS** |
| Commit | **NOT DONE** |
| Push | **NOT DONE** |
| Deploy | **NOT DONE** |

---

**End of Task 246.** Remaining dirty is mapped; next commit order can be chosen without touching CORE tip until explicitly designed.

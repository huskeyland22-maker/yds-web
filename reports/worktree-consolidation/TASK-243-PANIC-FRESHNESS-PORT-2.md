# Task 243-PANIC-FRESHNESS-PORT-2

**Date:** 2026-12-01 (KST)  
**Verdict:** **COMPLETE** (scoped 2025–2027 NYSE Group cash-equity calendar + early close + UI wire + tests)  
**Residual:** no live calendar API; years outside coverage → `UNKNOWN`; Nasdaq not dual-SSOT (documented)

---

## 1. 작업 환경 및 HEAD

| Item | Value |
|------|--------|
| Probe | `yds-web-wt-credit-cycle-probe` · `feature/credit-cycle-probe` · **`1a8b132c`** |
| Dirty before/after | **350 / 350** (no new path explosion; edits on already-tracked dirty / prior untracked) |
| `:5173` | left running (not killed) |
| `:5199` | started from probe `vite-project` · HTTP **200** |
| External backup | `_yds-preservation/PRE-5b-panic-freshness-port-2-20261201/` |

---

## 2. 변경 파일 목록

| File | Action |
|------|--------|
| `api/_lib/usEquitySessionFreshness.js` | Early close map + calendar source/status + close-aware session |
| `api/_lib/panicServeMeta.js` | Pass-through `earlyClose` / `calendarStatus` / `sessionClose` (was hardcoded false) |
| `vite-project/src/utils/panicCoreSessionFreshness.js` | KO labels + session display fields |
| `vite-project/src/components/market-analysis/YdsPanicIndexCenter.jsx` | Minimal freshness strip (score-independent) |
| `scripts/us-equity-session-freshness.test.mjs` | Early-close / UNKNOWN / citation / serve-meta pass-through |
| `api/_lib/usEquitySession.js` | unchanged re-export |

**Not touched:** `panicDataFreshness.js` (SHA == PRE-3 bak), CORE, DBB, Portfolio, Auth, `tradingScores.js`, score formulas.

Pre/post copies: `PRE-5b-…/*.BEFORE` / `*.AFTER` (+ `panicServeMeta.js.BEFORE-PORT2-wire` / `.AFTER-PORT2-wire`).

---

## 3. 조기 폐장 검증

Cash equities early close **13:00 ET** (options 13:15 not used):

| Date | Role | Source |
|------|------|--------|
| 2025-07-03 | Early close | ICE NYSE Group 2024-11-08 |
| 2025-11-28 | Day after Thanksgiving | same |
| 2025-12-24 | Christmas Eve | same |
| 2026-11-27 | Day after Thanksgiving | same |
| 2026-12-24 | Christmas Eve | same |
| 2027-11-26 | Day after Thanksgiving | same |

**Not early close:** 2027-12-24 = full Christmas observed holiday (in `US_EQUITY_FULL_CLOSURES`).

Session logic uses `getUsEquityCashClose(dateKey)` so `open` ends at 13:00 on early-close days; grace anchors to that close. `earlyCloseModeled` / `earlyClose` = true when applicable.

---

## 4. 공식 달력 출처 및 확인 범위

| Field | Value |
|-------|--------|
| Publisher | NYSE Group / ICE |
| URL | https://ir.theice.com/press/news-details/2024/NYSE-Group-Announces-2025-2026-and-2027-Holiday-and-Early-Closings-Calendar/default.aspx |
| Hours hub | https://www.nyse.com/markets/hours-calendars |
| Coverage years | **2025, 2026, 2027** (`OFFICIAL_BOUNDED`) |
| Outside years | **`calendarStatus: UNKNOWN`** — no invented holidays/early closes |
| Scope | NYSE Group **cash equity** markets listed in the release |
| Nasdaq | Not used as separate SSOT; note that US cash equities typically mirror US holidays — module does **not** invent a Nasdaq-only calendar |

Full-day closures in code re-checked against the ICE table (incl. 2026-07-03 Independence observed, 2027-12-24 Christmas observed).

---

## 5. UI 연결 결과

`YdsPanicIndexCenter` hero adds a **separate** line (`data-testid="panic-session-freshness"`):

- Freshness KO: 최신 / 갱신 대기 / 지연 / 확인 불가  
- 미국장 상태 KO (장전·거래중·조기폐장일·장후·휴장·달력 미확보)  
- 데이터 기준일  

Score chip / gauge / `describePanicScorePresentation` unchanged path.  
`data-session-freshness` / `data-session-phase` on `<article>` for diagnostics.  
HY/BBB not added to UI.

`:5199` HTTP 200 from probe Vite (PID includes `credit-cycle-probe`). Automated DOM assert of the strip not run (no browser automation this Task); wire is code-complete.

---

## 6. 기존 26개 테스트 유지 여부

Prior PORT suite had **26** passing tests.  
One assertion (“earlyCloseModeled is false (not implemented)”) was **replaced** by positive early-close coverage (required by this Task) — not deleted silently; behavior under test upgraded.

All other prior cases remain. Combined run now **32 pass / 0 fail** (session suite + score regression included in the same node --test invocation).

---

## 7. 신규 테스트 결과

```text
node --test scripts/us-equity-session-freshness.test.mjs
  + scripts/panic-score-regression-freshness-port.test.mjs
→ 32 pass / 0 fail
```

New coverage: early close open/post-close, 2025-07-03, calendar UNKNOWN for 2024, ICE source metadata export, serve-meta early-close pass-through (2026-11-27).  
Bridge KO labels smoke via node `-e` → `BRIDGE_OK`.

---

## 8. PANIC 회귀 테스트

| Check | Result |
|-------|--------|
| Identical triad → identical V2 score | PASS |
| +HY/BBB/BofA → unchanged | PASS |
| `resolveOfficialPanicScore` == V2 | PASS |

---

## 9. HY / BBB 미유입 확인

- Freshness module / bridge `excludesFromScore` still HY/BBB/BofA  
- Completeness still triad-only  
- UI strip has no credit metrics  
- Ops credit-ref grid not imported  

---

## 10. Git 상태 및 dirty 보존

| Item | Result |
|------|--------|
| HEAD | `1a8b132c` |
| Dirty count | **350** (unchanged count) |
| `panicDataFreshness.js` | Untouched vs PRE-3 bak |
| stash/reset/clean/restore/commit/push | **None** |

---

## 11. 미해결 위험

1. Outside 2025–2027 → `UNKNOWN` (weekends still closed; weekdays not invented).  
2. No live NYSE holiday feed — static cited table.  
3. Nasdaq not independently enumerated as a second calendar.  
4. Options 13:15 early close intentionally unused.  
5. Browser visual QA of the new strip beyond HTTP 200 not automated.

---

## 12. 최종 판정

| Criterion | Status |
|-----------|--------|
| Early close + official holiday verification (2025–27) | **PASS** |
| Freshness UI connection | **PASS** |
| Score regression | **PASS** |
| Prior suite retained / extended | **PASS** (32) |
| HY/BBB not in score/UI strip | **PASS** |
| Dirty preservation | **PASS** |
| Related tests | **PASS** |
| Full live-calendar forever / dual Nasdaq SSOT | Not claimed |

**Task status: COMPLETE** for the approved scope; residual risks listed in §11.

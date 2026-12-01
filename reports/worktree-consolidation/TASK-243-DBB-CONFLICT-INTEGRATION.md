# Task 243 — DBB Conflict Integration

**Date:** 2026-12-01 (KST)  
**Verdict:** **COMPLETE** (scoped selective merge)  
**Residual:** pre-existing `equity-daily-bottom-buy-membership-redact` serverless entry count (13≠12) from untracked `api/cron/yds-market-data-collect.draft.js` — **not** introduced by this Task; test not relaxed.

---

## 1. 작업 시작 상태

| Item | Value |
|------|--------|
| Worktree | `yds-web-wt-credit-cycle-probe` |
| Branch | `feature/credit-cycle-probe` |
| HEAD | **`1a8b132c`** (match) |
| Dirty | **350** |
| `:5199` | PID 40632 · probe Vite · HTTP 200 (not restarted) |
| `:5173` | left running |
| Ops | `yds web` · `ops/remove-temporary-owner-pro-preview` · `990e2f7f` · dirty 25 |
| Docs | PRE-3 backup path · PRE-4 DBB §3 · PRE-5 DBB freeze notes |

---

## 2. 비교한 DBB 파일 목록

| Path | Four-way | Role |
|------|----------|------|
| `vite-project/src/content/ydsDailyBottomBuyEngine.js` | PH==OH · PW≠OW | **Dirty-11 #7** — primary conflict |
| `api/_lib/equityDailyBottomBuyHandler.js` | PH==OH · PW≠OH(=OW) | Probe WT only (audience) |
| `api/_lib/dailyBottomBuyEngine.js` | identical all four | API SSOT engine (already has quality) |
| `api/_lib/dailyBottomBuyHandler.js` | identical | ETF handler |
| `vite-project/src/content/ydsDailyBottomBuyUniverse.js` | identical | Universe + quality helpers |
| Probe-only dirty pages/APIs/tests | Probe WT evolution | **Out of Ops conflict** — KEEP_PROBE |

Ops dirty DBB set: **only** frontend engine.

---

## 3. Probe / Ops 실제 차이

### Engine (`ydsDailyBottomBuyEngine.js`)

| Topic | Probe WT (before) | Ops WT | API engine |
|-------|-------------------|--------|------------|
| Thresholds 36 / 15.4 / 0.01 / −4.2 | Same | Same | Same |
| SPLIT_BUY 50/50 | Same | Same | Same |
| Product list | SSOT re-export (spread copy) | SSOT reference + re-exports | SSOT reference |
| `buildEtfCard` quality | **Missing** | `cardMetaFields` + qualityStatus/Label/Score/Grade | **Already present** |
| Formula / `evaluateBars` / stages | Unchanged | Unchanged | Unchanged |

### Equity handler

| Side | Diff |
|------|------|
| Probe WT | `audience: "pro"` → `"member"` (membership mirror only) |
| Ops | Clean at HEAD — no WT change |

### Behavior

- Quality packaging does **not** change count/stage/thresholds.
- `isEtfDbbBuyReady` still gated by stale compute status + count≥3 (quality is separate invest-decision axis).
- Panic DCA 40/27/33 remains in `panicBottomDcaSignal.js`, independent of DBB SPLIT_BUY.

---

## 4. KEEP_PROBE / SELECTIVE_MERGE / REJECT 판정

| Asset | Verdict | Reason |
|-------|---------|--------|
| Thresholds / SPLIT_BUY / stages | **KEEP_PROBE** (= Ops) | Frozen policy |
| Probe SSOT universe wiring | **KEEP_PROBE** | Already correct |
| Equity handler `member` audience | **KEEP_PROBE** | Membership alignment; Ops has no competing WT |
| Ops/API `buildEtfCard` quality fields | **SELECTIVE_MERGE** | Align FE mirror with API; packaging only |
| Ops wholesale engine overwrite | **REJECT** | Would risk discarding probe comments/structure; merge functions only |
| Formula redesign / CORE→DBB auto-buy | **REJECT** | Forbidden |
| Probe dirty pages/API utils | **KEEP_PROBE** | No Ops conflict to merge |

---

## 5. 실제 수정한 파일과 변경 내용

| File | Change |
|------|--------|
| `vite-project/src/content/ydsDailyBottomBuyEngine.js` | Import/re-export quality helpers; add `cardMetaFields`; `buildEtfCard(meta, evaluation, qualityEvaluation?)` mirrors API |
| `vite-project/src/content/ydsDbbIntegrity177.test.js` | Add SPLIT_BUY 50/50 + quality-packaging integrity assertions |

**Not modified:** equity handler, API engine/handler, universe, Panic/CORE, pages.

---

## 6. 백업 및 SHA-256

Dir: `_yds-preservation/PRE-5d-dbb-conflict-integration-20261201/`

| File | SHA-256 (prefix) |
|------|------------------|
| `ydsDailyBottomBuyEngine.js.BEFORE` | `4D10497EEE08…` |
| `equityDailyBottomBuyHandler.js.BEFORE` | `CDA744D45A19…` (unchanged this Task) |
| `ydsDailyBottomBuyEngine.js.AFTER` | written post-merge |
| `ops-ydsDailyBottomBuyEngine.js.OW` | Ops WT snapshot |

---

## 7. 테스트 결과

| Suite | Result |
|-------|--------|
| Vitest: `ydsDbbIntegrity177` + `ydsDbbBuyProgress` + `panicBottomDcaSignal` | **21 pass** |
| node: `equity-daily-bottom-buy.test.mjs` + `dbb-historical-validation-233` + `dbbPriceQuality` + `bottomBuyLiveBridge` | **24 pass** |
| Boundary smoke (thresholds, stages, stale gate, DCA 40/27/33, quality≠count) | **SMOKE_OK** |
| Equity stale candidate withhold | PASS (in equity-daily-bottom-buy suite) |
| `equity-daily-bottom-buy-membership-redact` serverless count 12 | **FAIL pre-existing** (`13` due to `api/cron/yds-market-data-collect.draft.js`) — **not relaxed** |

Covered checks: RSI/Stoch/BB/MA20 freeze · count 2/3/4 stages · 50/50 · no DBB 3rd tranche key · Panic DCA independent · ETF stale block · CORE/PANIC not mixed into DBB evaluateBars.

---

## 8. 기존 dirty 상태 보존

| Item | Result |
|------|--------|
| Dirty count | **350** unchanged |
| HEAD | `1a8b132c` |
| stash/reset/clean/restore/commit/push | **None** |
| Handler / other dirty DBB pages | Untouched |

---

## 9. CORE / PANIC 독립성 확인

| Check | Result |
|-------|--------|
| Engine header: Independent of Panic Index | Preserved |
| `evaluateBars` / thresholds: no CORE/PANIC inputs | Confirmed |
| `bottomBuyLiveBridge`: no invented combined score | PASS |
| Panic DCA path separate module | PASS (40/27/33) |
| Quality fields do not alter DBB count | PASS |

---

## 10. 최종 상태

**COMPLETE** — Dirty-11 DBB engine conflict resolved by selective quality packaging merge; formula/gates/handler membership preserved; Ops wholesale rejected.

No commit / push / deploy.

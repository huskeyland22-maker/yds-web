# Task 243 — PANIC-FRESHNESS-PORT

**Date:** 2026-12-01 (KST)  
**Verdict:** **PARTIAL** (scoped port + tests PASS; early-close / live exchange calendar / UI presentation wire not claimed complete)  
**Commit/push:** not performed (per rules)

---

## 1. 작업 환경 및 HEAD

| Item | Value |
|------|--------|
| Probe | `yds-web-wt-credit-cycle-probe` · `feature/credit-cycle-probe` · **`1a8b132c`** |
| Ops source | `yds web` · `ops/remove-temporary-owner-pro-preview` · **`990e2f7f`** |
| Ops file | `api/_lib/usEquitySession.js` (WT; matches PRE-3 bak) |
| PRE-3 backup | present · untouched |
| Pre-edit dirty | probe **345** · ops **25** |
| Post-edit dirty | probe **350** (+5 untracked new files; existing dirty preserved) |
| `:5199` | not started this Task (5173 left running; no kill) |
| External edit backup | `_yds-preservation/PRE-5-panic-freshness-port-20261201/` |

---

## 2. Ops 원본 로직 분석

Source: Ops `api/_lib/usEquitySession.js`.

| Capability | Implemented in Ops? | Notes |
|------------|---------------------|-------|
| Regular session 09:30–16:00 ET | **Yes** | `US_REGULAR_OPEN/CLOSE` |
| America/New_York + DST via `Intl` | **Yes** | `getAmericaNyParts`, `americaNyWallTimeToUtcMs` |
| Weekend closed | **Yes** | UTC-noon weekday check |
| Full-day holidays | **Yes (bounded)** | Curated `US_EQUITY_FULL_CLOSURES` 2025–2027; sync note vs `ydsRecommendMarketDate.js` |
| Early close | **No** | Explicit `earlyCloseModeled: false`; always 16:00 ET |
| Live exchange calendar feed | **No** | Static set only |
| Last completed trading day | **Yes** | `rollBackToUsTradingDay` / session phases |
| Core freshness live/waiting/delayed/error | **Yes** | `classifyPanicCoreFreshness` |
| Grace after close | **Yes** | default 6h via `PANIC_STALE_AFTER_MS` / `PANIC_MANUAL_ENTRY_GRACE_MS` |
| PANIC score / HY·BBB | **No** (correctly absent) | Triad completeness helper only |

**Provenance:** curated holiday list ≠ NYSE official live API. Outside 2025–2027 → do not claim exchange accuracy (`holidayListBounded: true`).

---

## 3. Probe에 이식한 기능

| Function | Ported |
|----------|--------|
| Session resolve (`resolveUsEquitySession`) | Yes |
| Calendar helpers (closed day, roll-back, NY parts, wall→UTC) | Yes |
| `classifyPanicCoreFreshness` | Yes |
| `panicCoreMetricsComplete` / `panicObservationDateKey` | Yes (VIX/CNN/PC only) |
| `computePanicServeMeta` session `isStale` + `freshness` metadata | Yes (merged with Task 208 official-row filter) |
| Panic UI / `panicDataFreshness.js` presentation rewrite | **No** (preserved dirty file; optional bridge only) |

---

## 4. 새로 생성하거나 수정한 파일

### Created
| Path | Role |
|------|------|
| `api/_lib/usEquitySessionFreshness.js` | Canonical session+freshness module |
| `api/_lib/usEquitySession.js` | Thin `export *` re-export (Ops import compat) |
| `vite-project/src/utils/panicCoreSessionFreshness.js` | Optional FE bridge (label map); **not** wired into PanicIndexCenter |
| `scripts/us-equity-session-freshness.test.mjs` | Session + meta tests |
| `scripts/panic-score-regression-freshness-port.test.mjs` | Score regression |

### Modified
| Path | Change |
|------|--------|
| `api/_lib/panicServeMeta.js` | Keep Task 208 official key filter; add US-session freshness for `isStale` + `freshness` object; `opts.now` |

### Explicitly not modified
- `vite-project/src/utils/panicDataFreshness.js` (still dirty; SHA matches PRE-3 modified bak)
- CORE engine, DBB, Portfolio, Auth, Panic UI components, `tradingScores.js`

Pre-edit copy of `panicServeMeta.js`:  
`_yds-preservation/PRE-5-panic-freshness-port-20261201/panicServeMeta.js.BEFORE`

---

## 5. 시간대 및 거래 세션 판정 방식

- TZ: **`America/New_York`** only (`Intl` + iterative offset for wall→UTC).  
- Phases: `calendar_closed` · `pre_open` · `open` · `grace` · `after_grace`.  
- Korean local time is never used for phase decisions.

---

## 6. 휴장일 및 조기 폐장 처리

| Topic | Behavior |
|-------|----------|
| Weekends | Closed |
| Curated full closures 2025–2027 | Closed |
| Outside list / unknown holidays | **Not invented** — may misclassify as open trading day |
| Early close | **Not modeled** (`earlyCloseModeled: false`) |

---

## 7. Freshness 상태 정의

Module statuses (Ops-compatible):

| status | Meaning | `isStaleCompatible` |
|--------|---------|---------------------|
| `live` | Observation meets expected trading day | false |
| `waiting` | Acceptable lag intra-session / grace | false |
| `delayed` | Behind expected observation | true |
| `error` | Missing as-of or incomplete triad | true |

FE bridge labels: `FRESH` / `WAITING` / `STALE` / `MISSING` / `UNKNOWN` via `mapPanicCoreFreshnessLabel` (error→MISSING; unknown fallback).

Serve meta `freshness.policy` = `us_equity_session_manual_core`.

---

## 8. 테스트 결과

```text
node --test scripts/us-equity-session-freshness.test.mjs
→ 23 pass / 0 fail

node --test scripts/panic-score-regression-freshness-port.test.mjs
→ 3 pass / 0 fail
```

Covered: regular open/pre/post, weekend, Thanksgiving closure, grace, after_grace, incomplete/missing asOf, DST spring-forward sample, standard-time November, earlyClose flag false, HY/BBB non-influence on completeness/freshness, Task 208 officialRowCount, score regression.

**Not claimed:** live NYSE calendar audit; every DST transition historically; early-close days; browser UI E2E on `:5199` (server not started).

---

## 9. PANIC 회귀 테스트

| Check | Result |
|-------|--------|
| Same VIX/CNN/PC → same `getPanicScoreV2` | PASS |
| +HY/BBB/BofA → score unchanged | PASS |
| `resolveOfficialPanicScore` == V2 | PASS |
| Weights still 0.45 / 0.35 / 0.2 in source | unchanged (file not edited) |

---

## 10. HY / BBB 미유입 확인

| Surface | Result |
|---------|--------|
| `usEquitySessionFreshness.js` | No HY/BBB score path |
| `panicCoreMetricsComplete` | Requires vix + fearGreed + putCall only |
| Tests | HY/BBB alone → incomplete; with triad → same freshness/score |
| Ops credit-ref Panic UI | **Not** ported |
| `panicDataFreshness.js` | Untouched |

---

## 11. 기존 dirty 파일 보존 여부

| Check | Result |
|-------|--------|
| Pre 345 → post 350 | +5 = new untracked only |
| Existing modified paths | Still present (incl. `panicDataFreshness.js`) |
| `panicDataFreshness.js` vs PRE-3 bak | **identical SHA** |
| Ops dirty 25 | Not altered |
| No stash/reset/clean/restore/checkout | Observed |

---

## 12. Git 상태 및 변경 파일

```
HEAD 1a8b132c (unchanged)
 M api/_lib/panicServeMeta.js
?? api/_lib/usEquitySession.js
?? api/_lib/usEquitySessionFreshness.js
?? vite-project/src/utils/panicCoreSessionFreshness.js
?? scripts/us-equity-session-freshness.test.mjs
?? scripts/panic-score-regression-freshness-port.test.mjs
(+ pre-existing dirty set retained)
```

No `git add` / commit / push.

---

## 13. 미해결 위험 및 제한사항

1. **Holiday list bounded** — gaps outside curated set.  
2. **Early close not modeled** — Friday half-days treated as 16:00 close.  
3. **UI presentation** still calendar-day based in dirty `panicDataFreshness.js`; session bridge exists but **not** hooked to PanicIndexCenter (avoids presentation churn).  
4. Serve `isStale` now session-based — clients relying on pure 6h wall-clock may see different stale flags (intentional Ops parity).  
5. `:5199` smoke not run this Task.  
6. Full `npm run build` not run (node tests only).

---

## Completion judgment

| Criterion | Status |
|-----------|--------|
| Selective freshness port only | PASS |
| PANIC formula / three inputs unchanged | PASS |
| HY/BBB not in score path | PASS |
| Score regression | PASS |
| Session unit tests | PASS |
| Dirty preservation | PASS |
| Live exchange / early-close / UI wire | **NOT COMPLETE** |

**Task status: PARTIAL** — ready for follow-up: (optional) wire bridge into presentation behind flag; extend holiday/early-close with cited sources; `:5199` smoke after user approval.

# Task 243-PRE-5 — P0 Stabilization & Integration Readiness

**Date:** 2026-12-01 (KST)  
**Mode:** READ-ONLY (no code/data/git mutation; PRE-3 backup not modified)  
**Verdict:** **GO (readiness baseline)** · **HOLD (integration code / PANIC-FRESHNESS-PORT implementation)**

---

## 1. 작업 환경 및 HEAD

| Item | Expected | Actual | Status |
|------|----------|--------|--------|
| Worktree | `yds-web-wt-credit-cycle-probe` | confirmed | OK |
| Branch | `feature/credit-cycle-probe` | confirmed | OK |
| HEAD | `1a8b132c` | `1a8b132c7f7eb7a2b10dade015818d4be266e2b8` | **OK** |
| Dirty | preserve | **345** (unchanged vs PRE-4 close) | OK |
| Dev URL | `http://127.0.0.1:5199/` | **no listener** on 5199 | NOTE |
| Ops `:5173` | not canonical | **listening** (PID 38132 historically ops Vite) | NOTE — do not use for CORE truth |
| PRE-3 backup | present | `_yds-preservation/PRE-3-20261130` | OK |

**Abort condition:** not triggered (HEAD matches).

---

## 2. P0 CORE 파일 무결성

### 2.1 Engine tree vs PRE-3

| Check | Result |
|-------|--------|
| Live `src/yds-credit-cycle-engine/**` file count | **114** |
| Backup `probe/untracked/src/yds-credit-cycle-engine/**` | **114** |
| Path set only-in-src / only-in-bak | **0 / 0** |
| SHA-256 match file-by-file | **114 / 114 OK · 0 mismatch** |

**Integrity: PASS** — live engine ≡ PRE-3 backup.

### 2.2 Entry points & dependencies

| Role | Path |
|------|------|
| Package entry | `src/yds-credit-cycle-engine/index.js` (catalog, quality, schema; standalone — no panic/API wiring) |
| Run / assemble | `engine/runIntegratedCreditCycle.js`, `engine/assembleCoreFeatures.js` |
| Tip pubs SSOT | `adapters/boardReleaseDateEvidence.js` |
| History pubs SSOT | `adapters/boardHistoryReleaseDateEvidence.js` |
| Governance | `promotion/coreReleaseMetadataGovernance.js` |
| Tracked in git? | **Still untracked** (0 `git ls-files`) — preservation relies on WT + PRE-3 |

### 2.3 Tests

| Metric | Count |
|--------|-------|
| Engine `*.test.*` files | **23** |
| Coverage areas | adapters (Board/SLOOS/H8/CHGDEL), feeds, scoring `rCoreScoreEngine`, promotion gates/freeze, state phases A–C, calibration harness, product isolation, bottomBuy judgment independence |

Tests exist; this Task did **not** execute them (read-only / no server churn).

---

## 3. CORE UI / JSON 상태

| Asset | Present | Notes |
|-------|---------|-------|
| `CreditCycleDashboard.jsx` / `OverviewBoard.jsx` | Yes | Live product UI |
| `public/credit-cycle/core-r-core-snapshot.json` | Yes | Tip freeze embedded |
| `public/credit-cycle/core-domain-history.json` | Yes | History panel |
| `coreDomainHistoryAdapter.js` | Yes | obs / pit / vintage_available / rights mapping |

### Tip freeze (snapshot `core_risk`)

| Field | Value |
|-------|-------|
| R_core | **60** |
| DS / DQ / DR (`supply` / `quantity` / `realized`) | **64 / 23 / 93** |
| weight_scheme | EQUAL_DOMAIN_CANDIDATE |
| as_of | 2026-06-30 |
| retrieval_date | 2026-11-29 |
| pit_class | **NON_STRICT_PIT** |
| independent_of | legacy_cci · panic · soft_state · section_25 |
| verification.pit_class | NON_STRICT_PIT |

### Observation / publication / vintage / STRICT / rights

| Concern | Probe state |
|---------|-------------|
| Observation dates | Adapter maps panel/`as_of`; tip feature obs via Board panel quality |
| Publication | Tip SSOT `boardReleaseDateEvidence` (RELEASE_DATE_ONLY items); history coverage SSOT |
| Vintage | `vintage_available` exposed; product still **false / blocked** for STRICT |
| STRICT PIT | Adapter forces display class **`STRICT_PIT_BLOCKED`**; not PASS |
| Rights | Adapter default **`RIGHTS_CONDITIONAL`** (not SaaS PASS) |
| Provenance | Board-official DDP/HTML notes on snapshot; Research_10 Government Public Data posture in evidence docs |

**Baseline for post-integration compare:** R_core/DS/DQ/DR + pit_class + STRICT_BLOCKED + rights conditional must not silently change.

---

## 4. PANIC 세 지표 준수 여부

### Official score path — **COMPLIANT**

| Check | Result |
|-------|--------|
| UI score | `resolveOfficialPanicScore` → `getPanicScoreV2` |
| `getPanicScoreV2` inputs | **vix · fearGreed · putCall only** (weights 0.45 / 0.35 / 0.2) |
| PanicIndexCenter cards | `PANIC_CORE_METRICS` = VIX / CNN / Put-Call; **no** CREDIT_CYCLE_REF grid on probe WT |
| HY/BBB effect on official score | Tests assert triad ± HY → **same** official score |
| Live read adapter | Strips `highYield` from cleaned score payload path |

### Residual (report — do not auto-fix)

| Item | Status |
|------|--------|
| Legacy helpers in `tradingScores.js` (`getMidScore` / BofA / HY) | Still present for non-V2 paths — **not** used by official UI score |
| `panicMarketReportEngine.js` | Still narrates **신용(OAS)/highYield** in AI briefing text |
| `YdsScoreBreakdownPanel.jsx` | Still lists HY key in breakdown UI helper |

**Verdict:** Official PANIC **calculation & primary center UI = 3-metric PASS**.  
AI narrative / legacy helpers = **CONDITIONAL risk** → track in integration tests; **no code change this Task**. Aligns with PRE-4 KEEP_PROBE (do not import ops credit-ref grid).

### Freshness module

| Item | Status |
|------|--------|
| `api/_lib/usEquitySession.js` on probe | **MISSING** (as PRE-4) |
| Same file on ops + PRE-3 ops backup | Present · **bak SHA == live ops SHA** |
| Probe `panicDataFreshness.js` | Presentation/quality evolved; no session import |

→ Freshness port still required as separate unit (§8).

---

## 5. DBB 전략 기준 일치 여부

| Rule | Probe value | Status |
|------|-------------|--------|
| RSI / Stoch / %B / MA20 | 36 / 15.4 / 0.01 / −4.2 | **PRESERVED** |
| Tranche 1st / add | 50% / 50% (`SPLIT_BUY_GUIDE`) | **PRESERVED** |
| Panic DCA | **40 / 27 / 33** in `panicBottomDcaSignal.js` (separate path) | **PRESERVED** |
| CORE independence | `CreditCycleBtdContextPanel` asserts scores not merged (`data-scores-merged=false`) | **PRESERVED** |
| Formula change vs freeze | None detected in threshold block | OK |

**DBB formula preservation: PASS.**

---

## 6. 백업 복구 가능성

### PRE-3 vs live re-verify

| Set | PRE-3 report | Disk now | Live vs bak hash |
|-----|--------------|----------|------------------|
| CORE engine | 114 | 114 | **114/114 match** |
| probe modified copies | 82 | 82 files | **82/82 match** live WT |
| probe untracked copies | 705 listed | **706** files on disk | sample 80/80 match; +1 = PRE-3 report mirrored into backup after snapshot |
| probe deleted recovered | 1 (+ meta sidecar → 2 files under deleted tree) | present | recoverable; prefer git blob for exact bytes |
| ops modified | 15 | 15 | **15/15 match** |
| ops untracked | 11 | 11 | present |
| Temp HEAD zips | 4 | 4 | meta SHA recorded; archives intact |
| `usEquitySession` bak | True | True | matches ops live |

**Delta vs PRE-3 report text:** untracked file count on disk **706 vs 705** because `TASK-243-PRE-3-BACKUP-REPORT.md` was copied into the backup tree after the initial inventory — **not** a live WT corruption.

### Restore procedure (future approved only)

1. Prefer copy from `_yds-preservation/PRE-3-20261130/probe/{modified,untracked}/<path>` → probe.  
2. Engine: restore entire `src/yds-credit-cycle-engine/`.  
3. Deleted `.vercel/README.txt`: `git show 1a8b132c:.vercel/README.txt` or backup copy.  
4. Ops donor: `ops/modified/api/_lib/usEquitySession.js`.  
5. Temp: unzip `temp-worktrees/*-HEAD.zip` if tip tree needed.  
6. Never restore `.env*` from backup (excluded by design).

**Recoverability: PASS.**

---

## 7. 통합 전 테스트 기준 (확정)

Use as gate checklist for any future integration Task. **No DB writes / no live orders.**

### CORE
- [ ] `GET` / static load `core-r-core-snapshot.json` → R_core=60, DS=64, DQ=23, DR=93  
- [ ] History JSON loads; domain series present  
- [ ] UI shows DS/DQ/DR separately  
- [ ] Obs ≠ publication ≠ vintage labels visible / not collapsed  
- [ ] STRICT remains BLOCKED / NON_STRICT_PIT; no false PASS  
- [ ] Rights remain CONDITIONAL (or documented status)  
- [ ] Board provenance / feed_status unchanged class  

### PANIC
- [ ] Score uses only VIX / CNN / Put-Call  
- [ ] Injecting HY/BBB does not change official score  
- [ ] Ops credit-ref grid **absent** on panic center  
- [ ] After freshness port: US session / holiday / weekend / early close / stale / missing  
- [ ] Wall-clock vs as-of date distinction  
- [ ] Formula weights 0.45/0.35/0.2 unchanged  
- [ ] AI briefing: flag if HY still in narrative (accept or quarantine explicitly)  

### DBB
- [ ] Thresholds 36 / 15.4 / 0.01 / −4.2  
- [ ] Tranche 50/50 copy  
- [ ] Stale gate + buy readiness behavior regression  
- [ ] ETF + equity paths respond  
- [ ] Panic DCA 40/27/33 independent  
- [ ] CORE context panel does not alter N/4  

### Portfolio
- [ ] Buy/sell records readable  
- [ ] Partial sell + FIFO + realized PnL consistent with pre-integration ledger  
- [ ] No wipe of `yds.tradeRecords` (or documented store key)  

### Auth
- [ ] Login/session  
- [ ] operator vs Pro `detailAccess`  
- [ ] `temporaryOwnerPro` unused  
- [ ] Claim scripts **not** executed  

### UI
- [ ] Routes: home / credit-cycle / market-analysis / DBB / portfolio  
- [ ] Deep Navy consistency smoke  
- [ ] Console error budget = 0 critical on `:5199`  

**Test criteria: CONFIRMED** for use in next Tasks.

---

## 8. PANIC-FRESHNESS-PORT 설계 (구현 없음)

### Goal
Port US equity session freshness from ops into probe **without** changing official 3-metric score or probe presentation architecture.

### In scope
1. Add `api/_lib/usEquitySession.js` from ops tip + WT env guard (PRE-3 bak hash `E1B595A7FE243BB6…`).  
2. Compose into probe `panicDataFreshness.js` / `panicServeMeta.js` for core-3 LIVE/DELAYED/WAITING/STALE.  
3. Port `panicDataFreshness.test.js` + `scripts/us-equity-session-freshness.test.mjs` (adapt imports).  
4. Distinguish America/New_York session close vs observation/as-of date.  
5. Cover weekends, full closures list, early close if present in module, grace `PANIC_MANUAL_ENTRY_GRACE_MS`.  

### Out of scope / forbidden
- Overwrite `describePanicScorePresentation` / quality gates wholesale  
- Import ops `YdsPanicIndexCenter` credit-ref HY/BBB grid  
- Change `getPanicScoreV2` weights or inputs  
- Touch CORE engine / DBB thresholds / Claims  

### Suggested file touch list (when approved)
| File | Action |
|------|--------|
| `api/_lib/usEquitySession.js` | **Add** (from ops/PRE-3) |
| `vite-project/src/utils/panicDataFreshness.js` | **Selective** import/classify |
| `api/_lib/panicServeMeta.js` | Wire shared grace constant |
| tests as above | Add/adapt |

### Exit criteria for that future Task
- Official score golden tests still green  
- Session tests green  
- Panic UI still 3 cards only  
- PRE-5 CORE tip freeze unchanged  

**Design readiness: GO** · **Implementation: HOLD** pending user approval.

---

## 9. 미해결 위험

| Risk | Severity | Note |
|------|----------|------|
| Engine still **untracked** (not in git commit) | **High** | Backup + WT only; commit Task still needed |
| `:5199` not running; `:5173` may mislead | Med | Ops Vite ≠ probe CORE |
| AI report HY narrative | Med | Official score OK; narrative policy TBD |
| Legacy mid-score helpers remain in `tradingScores.js` | Low–Med | Ensure no UI regress to `getFinalScore` |
| Probe dirty 345 / ops 25 unresolved | Med | Integration must follow PRE-4 phases |
| Manifest 4-way divergence | Low | Regenerate later |
| Membership WT + claim scripts on ops | High if mishandled | Keep REJECT on claim scripts |

### PRE-4 alignment check

| PRE-4 recommendation | Probe now | Match? |
|----------------------|-----------|--------|
| KEEP_PROBE CORE / 3-metric / membership | Present | **Yes** |
| KEEP_OPS usEquitySession | Still ops-only | **Yes** (port pending) |
| PANIC-FRESHNESS-PORT separate | Designed §8 | **Yes** |
| REJECT ops HY/BBB panic grid | Not on probe WT | **Yes** |
| Manifest regenerate | Still dirty both sides | **Yes** (not done — correct) |

**No unexpected divergence requiring emergency edits.**

---

## 10. 통합 착수 GO / HOLD

| Decision | Status |
|----------|--------|
| P0 engine integrity vs backup | **PASS** |
| Tip freeze baseline recorded | **PASS** |
| PANIC official 3-metric | **PASS** (AI narrative residual noted) |
| DBB formula preservation | **PASS** |
| Backup recoverability | **PASS** |
| Pre-integration test criteria | **CONFIRMED** |
| Freshness port design | **READY** |
| Start coding integration / freshness now | **HOLD** |
| Overall Task 243-PRE-5 | **COMPLETE** |

**Final:** **GO** to treat this report as the integration baseline · **HOLD** on any code merge until explicit approval of the next Task (recommended first code Task: **PANIC-FRESHNESS-PORT** after optional “commit untracked engine” Task).

---

## Close-out

| Item | Result |
|------|--------|
| CORE 114 integrity | **114/114 SHA match** |
| Backup vs original | Engine/modified/ops modified **match**; untracked disk 706 vs list 705 explained |
| PANIC 3-metric | Official **PASS**; AI HY narrative **risk noted** |
| DBB formula | **PRESERVED** |
| Test criteria | **Confirmed** §7 |
| Freshness port prep | **Design ready / impl HOLD** |
| Git original changed? | **No** (HEAD `1a8b132c`, dirty 345) |
| Report | `reports/worktree-consolidation/TASK-243-PRE-5-READINESS-REPORT.md` |
| GO / HOLD | **GO (baseline) / HOLD (code)** |

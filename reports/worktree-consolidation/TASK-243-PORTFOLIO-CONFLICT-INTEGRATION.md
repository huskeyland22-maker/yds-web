# Task 243 — Portfolio Conflict Integration

**Date:** 2026-12-01 (KST)  
**Verdict:** **COMPLETE**  
**Mode:** Four-way audit + KEEP_PROBE core ledger · **SELECTIVE** presentation fix on Probe-only adapter (no storage/FIFO rewrite)

---

## 1. 작업 시작 HEAD / branch / dirty

| Item | Value |
|------|--------|
| Worktree | `yds-web-wt-credit-cycle-probe` |
| Branch | `feature/credit-cycle-probe` |
| HEAD | **`1a8b132c`** (match) |
| Dirty | **350** (end unchanged) |
| `:5199` | running · not restarted |
| `:5173` | left running |
| Ops | `990e2f7f` · dirty 25 · **no Portfolio WT dirty** |
| Prior integrations | PANIC freshness · DBB quality · Auth no-bypass **preserved** |

Backup: `_yds-preservation/PRE-5f-portfolio-conflict-integration-20261201/`

---

## 2. 비교한 Portfolio 파일 목록

| Path | PH / OH / PW / OW |
|------|-------------------|
| `YdsPortfolioPage.jsx` | **Identical** all four |
| `ydsPortfolioFifoEngine.js` | **Identical** |
| `ydsTradeRecords.js` | **Identical** |
| `ydsEquitySellLedger.js` | **Identical** |
| `ydsPortfolioSellPerformance.js` | **Identical** |
| `ydsPortfolioTradesStorage.js` | **Identical** |
| `ydsPortfolioPositionsStorage.js` | **Identical** |
| `ydsPortfolioEngine.js` / V5 | **Identical** |
| `usePortfolioHoldings.js` / `usePortfolioTrades.js` | **Identical** |
| `api/portfolio-sync.js` / `portfolio-quote.js` | **Identical** |
| `investment/portfolioInvestmentAdapter.js` | Probe **untracked only** (Ops missing) |
| `components/investment/PortfolioInvestmentPanel.jsx` | Probe **untracked only** |

Dirty-11에는 Portfolio 제품 파일이 없음. Ops WT Portfolio 충돌 없음.

---

## 3. Probe / Ops 구현 차이

| Layer | Finding |
|-------|---------|
| Core trade / FIFO / sell / page / API | **No Probe↔Ops divergence** at tip or WT |
| Probe-only untracked | Investment adapters + panels (Task 154 lineage): **read** existing trades/quotes; separate realized vs unrealized in UI summary |
| Ops | No competing Portfolio rewrite in dirty set |

---

## 4. 거래 데이터 구조 비교

Canonical trade shape (shared engine): `action: buy|sell`, `name`, `ticker`, `quantity`, `unitPrice`, `fee`, `tax`, `fxRate`, `country`, `date`.

Storage keys / cloud sync modules **unchanged** this Task. No migration.

---

## 5. 실현손익 계산 방식 비교

| Rule | Shared `ydsPortfolioFifoEngine` |
|------|----------------------------------|
| Basis | FIFO replay of saved buys/sells |
| Realized | Sell settlements only (`fee`/`tax` subtracted); KRW via stored/live FX for US |
| Oversell | `consumeFifo` fills **min(remaining, lot.qty)** — cannot invent extra fills |
| No sell | `totalRealizedPnl = 0`, empty settlements |
| Unrealized | Mark-to-market via V5 + quotes (separate from realized) |

Probe adapter does **not** reimplement FIFO; it wraps `buildV5Holdings`.

---

## 6. KEEP_PROBE / SELECTIVE_MERGE / REJECT

| Item | Verdict |
|------|---------|
| Page / FIFO / trade records / sell ledger / API | **KEEP_PROBE** (= Ops; identical) |
| Probe investment adapters (untracked) | **KEEP_PROBE** base |
| Empty-quote → fake `current_price: 0` in adapter rows | **SELECTIVE** fix in adapter only |
| Ops incomplete-quote tip lineage (PRE-4) | **REJECT** auto-merge · **NEEDS_MORE_EVIDENCE** (residual) |
| Ledger overwrite / PnL redesign / migration | **REJECT** |

---

## 7. 실제 수정한 파일과 변경 이유

| File | Change |
|------|--------|
| `vite-project/src/investment/portfolioInvestmentAdapter.js` | Require real quote map entry + `price > 0` before showing MTM; if holdings exist but none priced → summary `unrealized_pnl` / `total_market_value` = `null` (realized still from FIFO/V5) |
| `vite-project/src/investment/investmentAdapters.test.js` | Cover no-invented-mark case |

**Not modified:** FIFO engine, trade storage, sell ledger, Portfolio page, API, PANIC/DBB/Auth.

---

## 8. 데이터 무결성 검증 결과

In-memory FIFO smoke (no DB write):

| Scenario | Result |
|----------|--------|
| Buy only | open qty OK · realized 0 · no settlements |
| Partial sell | remain 6 after sell 4 · 1 settlement |
| Multi sell | 2 settlements · remain 5 |
| Full sell | open empty · closedLots 1 |
| Oversell qty 9 on open 2 | settlement qty **2** (capped) |
| No quote | adapter row `price_missing` · unrealized/current **null** · realized 0 |

Adapter remains **read-only** (load trades/cash/quotes; no save/migrate).

---

## 9. 테스트 결과

| Suite | Result |
|-------|--------|
| Vitest investment adapters + trade records + equity sell ledger | **33 pass** (adapters 7 incl. new case) |
| Auth `operator-detail-access` | **15 pass** |
| PANIC freshness + score regression | **32 pass** |
| DBB integrity + Panic DCA | **13 pass** |

No verification weakened. No Production/Staging writes.

---

## 10. PANIC / DBB / Auth 회귀

| Area | Result |
|------|--------|
| PANIC | PASS (32) · files untouched |
| DBB / DCA | PASS · untouched |
| Auth Claims gate | PASS · untouched |

---

## 11. Dirty 보존

| Item | Result |
|------|--------|
| Dirty count | **350** |
| stash/reset/clean/commit/push | **None** |
| Core identical Portfolio blobs | Untouched |

---

## 12. 최종 상태

**COMPLETE**

Core Portfolio conflict: **none** (four-way identical). Probe adapters kept; one presentation integrity fix for missing quotes. Residual: PRE-4 incomplete-quote tip audit still open; dedicated FIFO unit test file still absent (smoke + sell-ledger/trade tests cover behavior).

No commit / push / deploy.

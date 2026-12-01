/**
 * Task 154 — portfolio investment summary from existing trades + quotes.
 * Realized vs unrealized kept separate. No invented prices.
 */

import { loadCashBalance } from "../content/ydsPortfolioCashBalanceStorage.js"
import { loadPortfolioTrades } from "../content/ydsPortfolioTradesStorage.js"
import { getPortfolioUsdKrw } from "../content/ydsPortfolioPriceProvider.js"
import { fetchPortfolioQuotes } from "../content/ydsPortfolioQuoteService.js"
import { buildV5Holdings, emptyPortfolioHoldings } from "../content/ydsPortfolioV5Engine.js"

/**
 * @param {{
 *   trades?: object[]
 *   cash?: number
 *   quoteMap?: Map<string, object>
 *   usdkrw?: number
 *   symbolRows?: object[]
 * }} [input]
 */
export function buildPortfolioInvestmentSummary({
  trades = null,
  cash = null,
  quoteMap = null,
  usdkrw = null,
  symbolRows = [],
} = {}) {
  const safeTrades = Array.isArray(trades) ? trades : loadPortfolioTrades() || []
  const cashAmount = cash != null ? Number(cash) : Number(loadCashBalance() || 0)
  const fx = usdkrw != null ? Number(usdkrw) : getPortfolioUsdKrw()
  const map = quoteMap instanceof Map ? quoteMap : new Map()

  let holdings
  try {
    holdings = buildV5Holdings(safeTrades, cashAmount, map, "returnPct", fx)
  } catch {
    holdings = emptyPortfolioHoldings()
  }

  const bySym = new Map((symbolRows || []).map((r) => [String(r.symbol).toUpperCase(), r]))

  const rows = (holdings.rows || []).map((row) => {
    const key = String(row.ticker || row.symbol || row.id || "").toUpperCase()
    const sym = bySym.get(key)
    const price = finite(row.currentPrice)
    // V5 leaves currentPrice null when no usable quote (cost fallback must not invent a mark).
    // Production quoteMap is keyed by lot.id; do not require ticker-key presence here.
    // Non-positive prices stay missing so a literal 0 is never shown as mark-to-market.
    const hasPrice = price != null && price > 0
    return {
      ticker: key,
      name: row.name || key,
      quantity: row.quantity ?? null,
      avg_cost: finite(row.avgUnitPrice ?? row.avgCost ?? row.avgPrice),
      current_price: hasPrice ? price : null,
      market_value: hasPrice ? finite(row.marketValueKrw) : null,
      unrealized_pnl: hasPrice ? finite(row.unrealizedPnl) : null,
      return_pct: hasPrice ? finite(row.returnPct) : null,
      weight_pct: hasPrice ? finite(row.weightPct) : null,
      adjustment: sym?.adjustment || "NONE",
      panic_buy: sym?.panic_buy || "MARKET_SEPARATE",
      add_buy_review: sym?.status === "REVIEW" ? "REVIEW" : "REFERENCE_ONLY",
      price_missing: !hasPrice,
      risk_status: sym?.status || (hasPrice ? "WATCH" : "INSUFFICIENT_DATA"),
    }
  })

  const anyPriced = rows.some((r) => r.price_missing !== true)
  const markToMarket =
    rows.length === 0
      ? { market: finite(holdings.stockTotal), unrealized: finite(holdings.totalUnrealizedPnl) }
      : anyPriced
        ? { market: finite(holdings.stockTotal), unrealized: finite(holdings.totalUnrealizedPnl) }
        : { market: null, unrealized: null }
  return {
    schema_version: "portfolio-investment-1.0.0",
    empty: rows.length === 0,
    summary: {
      total_cost: finite(holdings.totalCostKrw),
      total_market_value: markToMarket.market,
      unrealized_pnl: markToMarket.unrealized,
      realized_pnl: finite(holdings.totalRealizedPnl),
      cash: finite(holdings.cashAmount),
      note: "평가손익과 실현손익을 합산 표기하지 않음. 가격 없는 종목은 평가금액 null.",
    },
    rows,
    closed_count: Array.isArray(holdings.closedRows) ? holdings.closedRows.length : 0,
    links: { portfolio: "/portfolio", journal: "/operating-journal" },
  }
}

/**
 * Load quotes for current holdings then build summary.
 * @param {{ symbolRows?: object[], signal?: AbortSignal }} [opts]
 */
export async function loadPortfolioInvestmentSummary(opts = {}) {
  const trades = loadPortfolioTrades() || []
  const cash = Number(loadCashBalance() || 0)
  const fx = getPortfolioUsdKrw()
  const holdingsPreview = buildV5Holdings(trades, cash, new Map(), "returnPct", fx)
  const lots = holdingsPreview.lots || holdingsPreview.rows || []

  let quoteMap = new Map()
  if (lots.length) {
    try {
      const result = await fetchPortfolioQuotes(lots)
      if (result?.quoteMap instanceof Map) quoteMap = result.quoteMap
      else if (result instanceof Map) quoteMap = result
      else if (result?.quotes && typeof result.quotes === "object") {
        quoteMap = new Map(Object.entries(result.quotes))
      }
    } catch {
      quoteMap = new Map()
    }
  }

  return buildPortfolioInvestmentSummary({
    trades,
    cash,
    quoteMap,
    usdkrw: fx,
    symbolRows: opts.symbolRows,
  })
}

function finite(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

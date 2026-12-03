import {
  DBB_PRICE_STALE_LAG_DAYS,
  getDbbPriceLagDays,
  isDbbPriceStale,
} from "../../../api/_lib/dbbPriceQuality.js"

const TYPE_COPY = {
  A: { id: "A", title: "A · 저위험 3/4", detail: "RSI + Stoch + BB", scoreText: "3/4" },
  B: { id: "B", title: "B · 고변동 3/4", detail: "MA20 포함", scoreText: "3/4" },
  C: { id: "C", title: "4/4 · 전체 조건", detail: "RSI + Stoch + BB + MA20", scoreText: "4/4" },
}

function conditionPasses(input) {
  if (Array.isArray(input?.conditions)) {
    const pass = Object.fromEntries(input.conditions.map((row) => [row.id, Boolean(row.pass)]))
    return { rsi: pass.rsi, stoch: pass.stoch, bb: pass.bb, ma: pass.ma20, count: input.score }
  }
  if (input && typeof input === "object" && "count" in input) {
    return { rsi: Boolean(input.rsi), stoch: Boolean(input.stoch), bb: Boolean(input.bb), ma: Boolean(input.ma), count: input.count }
  }
  return null
}

/**
 * Candidate character from the existing four condition flags. Not a buy rank.
 * Accepts a conditionFlags result or a view whose conditions already came from it.
 * @param {{ count?: number, rsi?: boolean, stoch?: boolean, bb?: boolean, ma?: boolean, score?: number, conditions?: Array<{ id: string, pass?: boolean }> } | null} input
 */
export function equityCandidateConditionType(input) {
  const flags = conditionPasses(input)
  if (!flags) return null
  if (flags.count === 4 && flags.rsi && flags.stoch && flags.bb && flags.ma) return TYPE_COPY.C
  if (flags.count === 3 && flags.rsi && flags.stoch && flags.bb && !flags.ma) return TYPE_COPY.A
  if (flags.count === 3 && flags.ma && [flags.rsi, flags.stoch, flags.bb].filter(Boolean).length === 2) return TYPE_COPY.B
  return null
}

/**
 * Presentation freshness only — does not change N/4 scoring.
 * @param {{ asOf?: string | null } | null | undefined} view
 * @param {{ today?: string | Date, maxLagDays?: number }} [opts]
 */
export function isEquityPriceStale(view, opts = {}) {
  return isDbbPriceStale(view?.asOf, opts)
}

/**
 * Buy-candidate eligibility: existing 3/4|4/4 rule + price/as-of quality gate.
 * Thresholds and score computation stay in equity-daily-bottom-buy.mjs.
 * @param {{ ok?: boolean, symbol?: string, score?: number | null, price?: number | null, asOf?: string | null } | null | undefined} view
 * @param {{ today?: string | Date, maxLagDays?: number }} [opts]
 */
export function isEquityDbbBuyReady(view, opts = {}) {
  if (!view?.ok) return false
  const price = Number(view.price)
  if (!(price > 0)) return false
  if (typeof view.asOf !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(view.asOf.trim())) return false
  if (isEquityPriceStale(view, opts)) return false
  return view.score === 3 || view.score === 4
}

/**
 * Display filter only. Score is already computed by equityDailyBottomBuy.
 * 4/4 first, then 3/4. Same score keeps the universe order.
 * Stale / missing as-of / non-positive price are withheld (not treated as buy-ready).
 * @param {Array<{ ok?: boolean, symbol?: string, score?: number | null, price?: number | null, asOf?: string | null } | null>} views
 * @param {string[]} universeSymbols
 * @param {{ today?: string | Date, maxLagDays?: number }} [opts]
 */
export function selectEquityBuyCandidates(views, universeSymbols, opts = {}) {
  const order = new Map(universeSymbols.map((symbol, index) => [symbol, index]))
  return views
    .filter((view) => isEquityDbbBuyReady(view, opts))
    .slice()
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return (order.get(a.symbol) ?? 0) - (order.get(b.symbol) ?? 0)
    })
}

export { DBB_PRICE_STALE_LAG_DAYS, getDbbPriceLagDays }

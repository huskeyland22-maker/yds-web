/**
 * Task 232 — shared DBB price-bar quality helpers (read-only validation).
 * Does not change RSI/Stoch/BB/MA thresholds or stage/count formulas.
 */

/** Calendar-day lag beyond which price must not drive a live buy presentation. */
export const DBB_PRICE_STALE_LAG_DAYS = 5

/**
 * @param {string | null | undefined} asOf
 * @param {string | Date} [today]
 * @returns {number | null}
 */
export function getDbbPriceLagDays(asOf, today = new Date()) {
  if (typeof asOf !== "string" || !asOf.trim()) return null
  const a = Date.parse(`${asOf.trim().slice(0, 10)}T00:00:00Z`)
  const t =
    today instanceof Date
      ? Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
      : Date.parse(`${String(today).slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(t)) return null
  return Math.round((t - a) / 86400000)
}

/**
 * @param {string | null | undefined} asOf
 * @param {{ today?: string | Date, maxLagDays?: number }} [opts]
 */
export function isDbbPriceStale(asOf, opts = {}) {
  const maxLag = opts.maxLagDays ?? DBB_PRICE_STALE_LAG_DAYS
  const lag = getDbbPriceLagDays(asOf, opts.today)
  return lag != null && lag > maxLag
}

/**
 * @param {unknown} bar
 * @returns {{ ok: boolean, issues: string[] }}
 */
export function validateDbbPriceBar(bar) {
  const issues = []
  if (!bar || typeof bar !== "object") {
    return { ok: false, issues: ["bar_missing"] }
  }
  const b = /** @type {Record<string, unknown>} */ (bar)
  const date = typeof b.date === "string" ? b.date.trim().slice(0, 10) : ""
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) issues.push("date_invalid")

  for (const key of ["open", "high", "low", "close"]) {
    const n = Number(b[key])
    if (!Number.isFinite(n)) issues.push(`${key}_not_finite`)
    else if (n <= 0) issues.push(`${key}_non_positive`)
  }

  if (b.volume != null) {
    const v = Number(b.volume)
    if (!Number.isFinite(v) || v < 0) issues.push("volume_invalid")
  }

  const o = Number(b.open)
  const h = Number(b.high)
  const l = Number(b.low)
  const c = Number(b.close)
  if ([o, h, l, c].every(Number.isFinite)) {
    if (h < Math.max(o, c) || l > Math.min(o, c) || h < l) issues.push("ohlc_inconsistent")
  }

  return { ok: issues.length === 0, issues }
}

/**
 * @param {unknown} bars
 * @returns {{
 *   ok: boolean
 *   barCount: number
 *   firstDate: string | null
 *   lastDate: string | null
 *   duplicateDates: string[]
 *   invalidBarCount: number
 *   issues: string[]
 * }}
 */
export function auditDbbPriceBars(bars) {
  const issues = []
  if (!Array.isArray(bars) || bars.length === 0) {
    return {
      ok: false,
      barCount: 0,
      firstDate: null,
      lastDate: null,
      duplicateDates: [],
      invalidBarCount: 0,
      issues: ["bars_empty"],
    }
  }

  let invalidBarCount = 0
  const seen = new Map()
  /** @type {string[]} */
  const duplicateDates = []

  for (const bar of bars) {
    const check = validateDbbPriceBar(bar)
    if (!check.ok) {
      invalidBarCount += 1
      for (const issue of check.issues) {
        if (!issues.includes(issue)) issues.push(issue)
      }
    }
    const date =
      bar && typeof bar === "object" && typeof /** @type {any} */ (bar).date === "string"
        ? String(/** @type {any} */ (bar).date).slice(0, 10)
        : null
    if (date) {
      const n = (seen.get(date) || 0) + 1
      seen.set(date, n)
      if (n === 2) duplicateDates.push(date)
    }
  }

  if (duplicateDates.length) issues.push("duplicate_dates")
  if (invalidBarCount > 0) issues.push("invalid_bars")

  const first = bars[0]
  const last = bars[bars.length - 1]
  const firstDate =
    first && typeof first === "object" && typeof first.date === "string"
      ? first.date.slice(0, 10)
      : null
  const lastDate =
    last && typeof last === "object" && typeof last.date === "string"
      ? last.date.slice(0, 10)
      : null

  return {
    ok: issues.length === 0,
    barCount: bars.length,
    firstDate,
    lastDate,
    duplicateDates,
    invalidBarCount,
    issues,
  }
}

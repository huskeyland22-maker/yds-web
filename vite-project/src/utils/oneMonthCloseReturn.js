/**
 * 기존 /api/stock 일봉으로 약 1개월(30일) 종가 수익률.
 * 기준 종가가 없으면 null. 숫자를 만들지 않는다.
 * @param {{ date?: string, close?: number }[] | null | undefined} bars
 * @returns {number | null}
 */
export function oneMonthCloseReturnPct(bars) {
  if (!Array.isArray(bars) || bars.length < 2) return null
  const parsed = bars
    .map((bar) => ({
      date: String(bar?.date ?? "").replace(/-/g, ""),
      close: Number(bar?.close),
    }))
    .filter((bar) => /^\d{8}$/.test(bar.date) && Number.isFinite(bar.close) && bar.close > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
  if (parsed.length < 2) return null

  const last = parsed[parsed.length - 1]
  const anchorMs = ymdToUtc(last.date) - 30 * 24 * 60 * 60 * 1000
  const anchor = utcToYmd(anchorMs)
  let base = null
  for (const bar of parsed) {
    if (bar.date <= anchor) base = bar
  }
  if (!base || base.date === last.date || !(base.close > 0)) return null
  return ((last.close - base.close) / base.close) * 100
}

export function formatOneMonthReturn(pct) {
  if (pct == null || !Number.isFinite(Number(pct))) return "—"
  const rounded = Math.round(Number(pct) * 10) / 10
  const sign = rounded > 0 ? "+" : ""
  return `${sign}${rounded.toFixed(1)}%`
}

function ymdToUtc(ymd) {
  const year = Number(ymd.slice(0, 4))
  const month = Number(ymd.slice(4, 6))
  const day = Number(ymd.slice(6, 8))
  return Date.UTC(year, month - 1, day)
}

function utcToYmd(ms) {
  const date = new Date(ms)
  const month = String(date.getUTCMonth() + 1).padStart(2, "0")
  const day = String(date.getUTCDate()).padStart(2, "0")
  return `${date.getUTCFullYear()}${month}${day}`
}

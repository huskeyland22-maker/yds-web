/**
 * DBB 종합 신호의 날짜별 건수.
 * 같은 날짜는 덮어써서 중복 행을 만들지 않는다.
 * 관측되지 않은 날짜는 추가하지 않는다.
 */
export const DBB_SIGNAL_DAILY_HISTORY_KEY = "yds.dbbSignalDailyCounts.v1"
export const DBB_SIGNAL_ETF_UNIVERSE = 15
export const DBB_SIGNAL_EQUITY_UNIVERSE = 20

/**
 * @param {unknown} rows
 * @param {{ date?: string, strong?: number, zone?: number }} point
 */
export function upsertDbbSignalDay(rows, point) {
  const current = Array.isArray(rows) ? rows.filter(isSignalDay) : []
  if (!isSignalDay(point)) return current
  const next = current.filter((row) => row.date !== point.date)
  next.push({ date: point.date, strong: point.strong, zone: point.zone })
  next.sort((a, b) => a.date.localeCompare(b.date))
  return next
}

export function readDbbSignalDailyHistory() {
  if (typeof localStorage === "undefined") return []
  try {
    const parsed = JSON.parse(localStorage.getItem(DBB_SIGNAL_DAILY_HISTORY_KEY) || "[]")
    return upsertDbbSignalDay(parsed, null)
  } catch {
    return []
  }
}

/**
 * @param {{ date?: string, strong?: number, zone?: number }} point
 */
export function saveDbbSignalDay(point) {
  const next = upsertDbbSignalDay(readDbbSignalDailyHistory(), point)
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(DBB_SIGNAL_DAILY_HISTORY_KEY, JSON.stringify(next))
  }
  return next
}

function isSignalDay(point) {
  if (!point || typeof point !== "object") return false
  const date = String(point.date || "")
  const strong = Number(point.strong)
  const zone = Number(point.zone)
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isInteger(strong) &&
    strong >= 0 &&
    Number.isInteger(zone) &&
    zone >= 0
  )
}

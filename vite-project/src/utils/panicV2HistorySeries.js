/**
 * panic_index_history → PANIC V2 추이 (읽기 전용).
 * 점수를 DB에 소급 저장하지 않는다. 보간·직전값 복사는 하지 않는다.
 */
import { isUsEquityClosedDay } from "../../../api/_lib/usEquitySessionFreshness.js"
import { getPanicScoreV2 } from "./tradingScores.js"

export const PANIC_V2_TREND_RANGES = Object.freeze([
  { id: "1m", label: "1개월", days: 31 },
  { id: "3m", label: "3개월", days: 93 },
  { id: "6m", label: "6개월", days: 186 },
  { id: "1y", label: "1년", days: 366 },
])

/**
 * 이력 행에서 V2 점수. 신선도 게이트를 피하기 위해 updatedAt을 넣지 않는다.
 * Put/Call 0.35~2.5 및 기존 score*V2 정규화를 getPanicScoreV2가 그대로 적용한다.
 * @param {Record<string, unknown> | null | undefined} row
 * @returns {number | null}
 */
export function panicV2ScoreFromHistoryRow(row) {
  if (!row || typeof row !== "object") return null
  const vix = row.vix
  const fearGreed = row.fearGreed ?? row.fear_greed ?? row.cnn
  const putCall = row.putCall ?? row.put_call
  return getPanicScoreV2({
    vix,
    fearGreed,
    putCall,
    source: "manual",
  })
}

/**
 * @param {unknown} raw
 * @returns {string | null}
 */
export function normalizeHistoryDate(raw) {
  const s = String(raw ?? "").slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null
}

/**
 * @param {Array<Record<string, unknown>> | null | undefined} rows
 * @returns {{ date: string, score: number }[]}
 */
export function buildPanicV2ScorePoints(rows) {
  /** @type {Map<string, number>} */
  const byDate = new Map()
  for (const row of Array.isArray(rows) ? rows : []) {
    const date = normalizeHistoryDate(row?.date ?? row?.tradeDate)
    if (!date) continue
    const score = panicV2ScoreFromHistoryRow(row)
    if (score == null) continue
    byDate.set(date, score)
  }
  return [...byDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, score]) => ({ date, score }))
}

/**
 * @param {string} endYmd
 * @param {number} calendarDays
 */
export function rangeStartDate(endYmd, calendarDays) {
  const end = normalizeHistoryDate(endYmd)
  if (!end || !Number.isFinite(calendarDays) || calendarDays <= 0) return null
  const d = new Date(`${end}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - (calendarDays - 1))
  return d.toISOString().slice(0, 10)
}

/**
 * @param {{ date: string, score: number }[]} points
 * @param {{ rangeId?: string, asOf?: string | null }} [opts]
 */
export function filterPanicV2PointsByRange(points, opts = {}) {
  const list = Array.isArray(points) ? points : []
  const range = PANIC_V2_TREND_RANGES.find((r) => r.id === opts.rangeId) || PANIC_V2_TREND_RANGES[0]
  const newest = normalizeHistoryDate(opts.asOf) || list[list.length - 1]?.date || null
  if (!newest) return { range, points: [], start: null, end: null }
  const start = rangeStartDate(newest, range.days)
  const filtered = list.filter((p) => p.date >= start && p.date <= newest)
  return { range, points: filtered, start, end: newest }
}

/**
 * @param {string} from
 * @param {string} toInclusive
 * @returns {string[]}
 */
export function listUsTradingDaysInclusive(from, toInclusive) {
  const a = normalizeHistoryDate(from)
  const b = normalizeHistoryDate(toInclusive)
  if (!a || !b || a > b) return []
  /** @type {string[]} */
  const out = []
  let cur = new Date(`${a}T12:00:00Z`)
  const end = new Date(`${b}T12:00:00Z`)
  while (cur <= end) {
    const ymd = cur.toISOString().slice(0, 10)
    if (!isUsEquityClosedDay(ymd)) out.push(ymd)
    cur = new Date(cur.getTime() + 86400000)
  }
  return out
}

/**
 * 유효 점수가 없는 거래일 연속 ≥3 구간.
 * @param {{ date: string, score: number }[]} points
 * @param {string | null} start
 * @param {string | null} end
 */
export function findLongMissingTradingGaps(points, start, end) {
  const a = normalizeHistoryDate(start)
  const b = normalizeHistoryDate(end)
  if (!a || !b) return []
  const have = new Set((Array.isArray(points) ? points : []).map((p) => p.date))
  const days = listUsTradingDaysInclusive(a, b)
  /** @type {{ from: string, to: string, tradingDays: number }[]} */
  const gaps = []
  let runStart = null
  let runLen = 0
  let runEnd = null
  const flush = () => {
    if (runStart && runLen >= 3) {
      gaps.push({ from: runStart, to: runEnd, tradingDays: runLen })
    }
    runStart = null
    runLen = 0
    runEnd = null
  }
  for (const day of days) {
    if (have.has(day)) {
      flush()
      continue
    }
    if (!runStart) runStart = day
    runEnd = day
    runLen += 1
  }
  flush()
  return gaps
}

/**
 * @param {Array<Record<string, unknown>> | null | undefined} rows
 * @param {{ rangeId?: string, asOf?: string | null }} [opts]
 */
export function buildPanicV2TrendModel(rows, opts = {}) {
  const allPoints = buildPanicV2ScorePoints(rows)
  const { range, points, start, end } = filterPanicV2PointsByRange(allPoints, opts)
  // 공백은 선택 기간 안, 실제 유효 점수 구간(첫~끝)에서만 본다. 데이터 시작 전을 공백으로 치지 않는다.
  const gapStart = points[0]?.date || start
  const gapEnd = points[points.length - 1]?.date || end
  const gaps = findLongMissingTradingGaps(points, gapStart, gapEnd)
  const scores = points.map((p) => p.score)
  const min = scores.length ? Math.min(...scores) : null
  const max = scores.length ? Math.max(...scores) : null
  return {
    range,
    start,
    end,
    points,
    gaps,
    pointCount: points.length,
    totalHistoryValid: allPoints.length,
    empty: points.length === 0,
    min,
    max,
  }
}

/**
 * panic_index_history → PANIC V2 추이 (읽기 전용).
 * 점수를 DB에 소급 저장하지 않는다. 보간·직전값 복사는 하지 않는다.
 */
import { isUsEquityClosedDay } from "../../../api/_lib/usEquitySessionFreshness.js"
import {
  PANIC_INDEX_STAGE_BANDS,
  getPanicScoreV2,
  resolvePanicIndexStatus,
} from "./tradingScores.js"

export const PANIC_V2_TREND_RANGES = Object.freeze([
  { id: "1m", label: "1개월", days: 31 },
  { id: "3m", label: "3개월", days: 93 },
  { id: "6m", label: "6개월", days: 186 },
  { id: "1y", label: "1년", days: 366 },
  { id: "all", label: "전체", days: null },
])

/** 기존 등급: 공포(40)+ 진입 · 40 미만이면 완화. 등급 경계는 tradingScores와 동일. */
export const PANIC_V2_EVENT_ENTER_MIN = PANIC_INDEX_STAGE_BANDS.find((b) => b.id === "fear")?.min ?? 40
export const PANIC_V2_EVENT_RELIEF_BELOW = PANIC_V2_EVENT_ENTER_MIN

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
  if (range.days == null) {
    const start = list[0]?.date || newest
    const filtered = list.filter((p) => p.date <= newest)
    return { range, points: filtered, start, end: newest }
  }
  const start = rangeStartDate(newest, range.days)
  const filtered = list.filter((p) => p.date >= start && p.date <= newest)
  return { range, points: filtered, start, end: newest }
}

/**
 * @param {number} score
 */
export function panicGradeFromScore(score) {
  return resolvePanicIndexStatus(score)
}

/**
 * 관측 점수만으로 패닉 이벤트 분리. 보간 없음.
 * 진입: 공포(40)+ · 완화: 40 미만 관측. 연속 고점 구간은 1건으로 유지.
 * @param {{ date: string, score: number }[]} points
 */
export function detectPanicV2Events(points) {
  const list = Array.isArray(points) ? points : []
  /** @type {Array<{
   *   id: string
   *   startDate: string
   *   peakDate: string
   *   peakScore: number
   *   peakGrade: string | null
   *   endDate: string
   *   relieved: boolean
   *   reliefDate: string | null
   *   reliefTradingDays: number | null
   *   turnedDownAfterPeak: boolean
   *   pointCount: number
   *   deltaPeakVsPrev: number | null
   * }>} */
  const events = []
  /** @type {{ startDate: string, endDate: string, peakDate: string, peakScore: number, points: {date:string,score:number}[] } | null} */
  let open = null

  const closeOpen = (reliefDate) => {
    if (!open) return
    const peakIdx = open.points.reduce(
      (best, p, i) => (p.score > open.points[best].score ? i : best),
      0,
    )
    const peak = open.points[peakIdx]
    const afterPeak = open.points.slice(peakIdx + 1)
    const turnedDownAfterPeak =
      afterPeak.some((p) => p.score < peak.score) ||
      (reliefDate != null && peak.date < reliefDate)
    let reliefTradingDays = null
    if (reliefDate) {
      const days = listUsTradingDaysInclusive(peak.date, reliefDate)
      reliefTradingDays = Math.max(0, days.length - 1)
    }
    const prev = events[events.length - 1] || null
    events.push({
      id: `evt_${open.startDate}_${peak.date}`,
      startDate: open.startDate,
      peakDate: peak.date,
      peakScore: peak.score,
      peakGrade: resolvePanicIndexStatus(peak.score)?.label || null,
      endDate: open.endDate,
      relieved: Boolean(reliefDate),
      reliefDate: reliefDate || null,
      reliefTradingDays,
      turnedDownAfterPeak,
      pointCount: open.points.length,
      deltaPeakVsPrev: prev ? peak.score - prev.peakScore : null,
    })
    open = null
  }

  for (const point of list) {
    const active = Number(point.score) >= PANIC_V2_EVENT_ENTER_MIN
    if (active) {
      if (!open) {
        open = {
          startDate: point.date,
          endDate: point.date,
          peakDate: point.date,
          peakScore: point.score,
          points: [point],
        }
      } else {
        open.endDate = point.date
        open.points.push(point)
        if (point.score > open.peakScore) {
          open.peakScore = point.score
          open.peakDate = point.date
        }
      }
      continue
    }
    if (open) closeOpen(point.date)
  }
  if (open) closeOpen(null)
  return events
}

/**
 * 급등·완화 구간 (관측점 인덱스, 차트 하이라이트용).
 * @param {{ date: string, score: number }[]} points
 */
export function findPanicV2MoveSpans(points) {
  const list = Array.isArray(points) ? points : []
  /** @type {Array<{ kind: "surge" | "ease", fromIdx: number, toIdx: number, fromDate: string, toDate: string }>} */
  const spans = []
  if (list.length < 2) return spans
  let kind = null
  let fromIdx = 0
  for (let i = 1; i < list.length; i += 1) {
    const delta = list[i].score - list[i - 1].score
    const nextKind = delta > 0 ? "surge" : delta < 0 ? "ease" : kind
    if (nextKind !== kind) {
      if (kind && i - 1 > fromIdx) {
        spans.push({
          kind,
          fromIdx,
          toIdx: i - 1,
          fromDate: list[fromIdx].date,
          toDate: list[i - 1].date,
        })
      }
      kind = nextKind
      fromIdx = i - 1
    }
  }
  if (kind && list.length - 1 > fromIdx) {
    spans.push({
      kind,
      fromIdx,
      toIdx: list.length - 1,
      fromDate: list[fromIdx].date,
      toDate: list[list.length - 1].date,
    })
  }
  return spans
}

/**
 * @param {{ date: string, score: number }[]} points
 */
export function buildPanicV2HistorySummary(points) {
  const list = Array.isArray(points) ? points : []
  const events = detectPanicV2Events(list)
  if (!list.length) {
    return {
      validCount: 0,
      maxScore: null,
      maxDate: null,
      latestScore: null,
      latestDate: null,
      prevScore: null,
      prevDate: null,
      deltaVsPrev: null,
      direction: null,
      eventCount: 0,
      events: [],
    }
  }
  let maxScore = list[0].score
  let maxDate = list[0].date
  for (const p of list) {
    if (p.score > maxScore) {
      maxScore = p.score
      maxDate = p.date
    }
  }
  const latest = list[list.length - 1]
  const prev = list.length >= 2 ? list[list.length - 2] : null
  const deltaVsPrev = prev ? latest.score - prev.score : null
  let direction = null
  if (deltaVsPrev != null) {
    if (deltaVsPrev > 0) direction = "up"
    else if (deltaVsPrev < 0) direction = "down"
    else direction = "flat"
  }
  return {
    validCount: list.length,
    maxScore,
    maxDate,
    latestScore: latest.score,
    latestDate: latest.date,
    prevScore: prev ? prev.score : null,
    prevDate: prev ? prev.date : null,
    deltaVsPrev,
    direction,
    eventCount: events.length,
    events,
  }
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
  const summary = buildPanicV2HistorySummary(allPoints)
  const rangeEvents = detectPanicV2Events(points)
  const moveSpans = findPanicV2MoveSpans(points)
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
    bands: PANIC_INDEX_STAGE_BANDS,
    summary,
    events: rangeEvents,
    moveSpans,
  }
}

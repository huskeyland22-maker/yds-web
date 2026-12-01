/**
 * Frontend bridge to API US-equity session freshness (Task 243 PANIC-FRESHNESS-PORT / PORT-2).
 *
 * Does NOT alter getPanicScoreV2. Score presentation in panicDataFreshness.js stays separate.
 * UI may show session freshness beside (not instead of) score chips.
 *
 * Core triad only: VIX · CNN Fear & Greed · Put/Call.
 * HY / BBB are intentionally ignored here.
 */
import {
  classifyPanicCoreFreshness,
  panicCoreMetricsComplete,
  panicObservationDateKey,
  resolveUsEquitySession,
} from "../../../api/_lib/usEquitySessionFreshness.js"

/** @typedef {'FRESH' | 'WAITING' | 'STALE' | 'MISSING' | 'UNKNOWN'} PanicCoreFreshnessLabel */

/**
 * Map module status → product freshness label (display metadata only).
 * @param {'live' | 'waiting' | 'delayed' | 'error' | string | null | undefined} status
 * @returns {PanicCoreFreshnessLabel}
 */
export function mapPanicCoreFreshnessLabel(status) {
  if (status === "live") return "FRESH"
  if (status === "waiting") return "WAITING"
  if (status === "delayed") return "STALE"
  if (status === "error") return "MISSING"
  return "UNKNOWN"
}

/**
 * Korean UI copy for freshness (score-independent).
 * @param {PanicCoreFreshnessLabel | string | null | undefined} label
 */
export function formatPanicFreshnessKo(label) {
  if (label === "FRESH") return "최신"
  if (label === "WAITING") return "갱신 대기"
  if (label === "STALE") return "지연"
  if (label === "MISSING" || label === "UNKNOWN") return "확인 불가"
  return "확인 불가"
}

/**
 * Korean US-session phase line.
 * @param {ReturnType<typeof resolveUsEquitySession> | null | undefined} session
 */
export function formatUsEquitySessionKo(session) {
  if (!session) return "미국장 상태 확인 불가"
  if (session.calendarStatus === "UNKNOWN") {
    return "미국장 달력 미확보(UNKNOWN)"
  }
  const phase = session.phase
  if (phase === "calendar_closed") return "미국장 휴장"
  if (phase === "pre_open") return "미국장 장전"
  if (phase === "open" && session.earlyClose) return "미국장 거래중(조기폐장일)"
  if (phase === "open") return "미국장 정규장 거래중"
  if (phase === "grace" && session.earlyClose) return "미국장 조기폐장 후(유예)"
  if (phase === "grace") return "미국장 장후(유예)"
  if (phase === "after_grace" && session.earlyClose) return "미국장 조기폐장 후"
  if (phase === "after_grace") return "미국장 장후"
  return "미국장 상태 확인 불가"
}

/**
 * @param {Record<string, unknown> | null | undefined} panicData
 * @param {Date | number | string} [now]
 */
export function evaluatePanicCoreSessionFreshness(panicData, now = new Date()) {
  const asOfDate = panicObservationDateKey(panicData)
  const coreComplete = panicCoreMetricsComplete(panicData)
  const result = classifyPanicCoreFreshness({
    asOfDate,
    coreComplete,
    now,
  })
  const label = mapPanicCoreFreshnessLabel(result.status)
  return {
    ...result,
    label,
    labelKo: formatPanicFreshnessKo(label),
    sessionPhase: result.session?.phase ?? null,
    sessionLabelKo: formatUsEquitySessionKo(result.session),
    observationDate: asOfDate,
    timeZone: "America/New_York",
    scoreInputs: Object.freeze(["vix", "fearGreed", "putCall"]),
    excludesFromScore: Object.freeze(["highYield", "bbb", "bofa"]),
  }
}

export {
  classifyPanicCoreFreshness,
  panicCoreMetricsComplete,
  panicObservationDateKey,
  resolveUsEquitySession,
}

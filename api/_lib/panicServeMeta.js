/**
 * Panic hub serve meta — official metric provenance only (Task 208).
 * Diagnostic keys (e.g. __probe_numeric__) and non-Panic engine keys must not
 * poison meta.sources used by Task 173/203 trust gates.
 *
 * Task 243 PANIC-FRESHNESS-PORT: isStale for manual core triad follows
 * America/New_York session freshness (not raw wall-clock alone). Score formulas
 * are unchanged.
 */
import { PANIC_METRIC_KEYS } from "./panicMetricKeys.js"
import {
  classifyPanicCoreFreshness,
  panicCoreMetricsComplete,
  panicObservationDateKey,
  PANIC_MANUAL_ENTRY_GRACE_MS,
} from "./usEquitySessionFreshness.js"

const STALE_AFTER_MS = Number(process.env.PANIC_STALE_AFTER_MS) || PANIC_MANUAL_ENTRY_GRACE_MS

/** Core triad + other Panic pipeline keys + risk_regime. */
export const PANIC_OFFICIAL_SERVE_METRIC_KEYS = Object.freeze([
  ...PANIC_METRIC_KEYS,
  "risk_regime",
])

const OFFICIAL_KEY_SET = new Set(PANIC_OFFICIAL_SERVE_METRIC_KEYS)

/**
 * Diagnostic / non-served hub keys (never contribute to official meta.sources).
 * @param {string | null | undefined} metricKey
 */
export function isPanicDiagnosticMetricKey(metricKey) {
  const key = String(metricKey ?? "").trim()
  if (!key) return true
  if (key.startsWith("__")) return true
  if (key === "__probe_numeric__") return true
  return false
}

/**
 * Keys whose `source` may appear in official serve meta.
 * @param {string | null | undefined} metricKey
 */
export function isPanicOfficialServeMetricKey(metricKey) {
  const key = String(metricKey ?? "").trim()
  if (!key || isPanicDiagnosticMetricKey(key)) return false
  return OFFICIAL_KEY_SET.has(key)
}

/**
 * @param {Array<Record<string, unknown>> | null | undefined} rows
 * @param {Record<string, unknown> | null | undefined} data
 * @param {{ now?: Date | number | string }} [opts]
 */
export function computePanicServeMeta(rows, data, opts = {}) {
  const list = Array.isArray(rows) ? rows : []
  const officialRows = list.filter((r) => isPanicOfficialServeMetricKey(r?.metric_key))

  const times = officialRows
    .map((r) => Date.parse(String(r.updated_at || "")))
    .filter((n) => Number.isFinite(n))
  const maxTs = times.length ? Math.max(...times) : null
  const updatedAt = data?.updatedAt || (maxTs ? new Date(maxTs).toISOString() : null)
  const now = opts.now ?? new Date()
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime()
  const ageMs = updatedAt ? Math.max(0, nowMs - Date.parse(String(updatedAt))) : null
  const sources = [
    ...new Set(officialRows.map((r) => r.source).filter(Boolean).map((s) => String(s))),
  ]

  const asOfDate = panicObservationDateKey(data)
  const coreComplete = panicCoreMetricsComplete(data)
  const freshness = classifyPanicCoreFreshness({
    asOfDate,
    coreComplete,
    now,
    graceMs: STALE_AFTER_MS,
  })

  // Compat: waiting/live are not stale; delayed/error remain stale for existing clients.
  const isStale = Boolean(freshness.isStaleCompatible)

  return {
    updatedAt,
    ageMs,
    isStale,
    rowCount: list.length,
    officialRowCount: officialRows.length,
    sources,
    staleAfterMs: STALE_AFTER_MS,
    freshness: {
      status: freshness.status,
      asOfDate: freshness.asOfDate,
      expectedObservationDay: freshness.expectedObservationDay,
      phase: freshness.session.phase,
      nyDate: freshness.session.nyDate,
      graceMs: freshness.session.graceMs,
      earlyClose: Boolean(freshness.session.earlyClose),
      earlyCloseModeled: Boolean(freshness.session.earlyCloseModeled),
      holidayListBounded: Boolean(freshness.session.holidayListBounded),
      calendarStatus: freshness.session.calendarStatus ?? null,
      calendarSource: freshness.session.calendarSource ?? null,
      sessionClose: freshness.session.sessionClose ?? null,
      policy: "us_equity_session_manual_core",
    },
  }
}

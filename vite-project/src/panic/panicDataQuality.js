/**
 * Task 203 — PanicDataQuality (orthogonal to Panic V2 math).
 * Does not change weights, thresholds, or getPanicScoreV2 internals.
 * Official score eligibility is gated here; formula stays in tradingScores.js.
 */

import { isValidPutCallRatio } from "../content/ydsHomeSummaryEngine.js"
import { isPanicBusinessDataStale } from "../utils/validatePanicData.js"

/**
 * Local copies of freshness date/value helpers — avoid ESM cycle with
 * panicDataFreshness.js (which imports this module for presentation).
 * Trust rules must stay aligned with Task 173 `isUntrustedPanicSnapshot`.
 */
function dayKeyFrom(value) {
  const text = String(value ?? "")
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null
}

function readFiniteMetric(value) {
  if (value == null || value === "") return null
  if (typeof value === "object") {
    if (Object.prototype.hasOwnProperty.call(value, "value")) return readFiniteMetric(value.value)
    return null
  }
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function panicAsOfDate(panicData) {
  return (
    dayKeyFrom(panicData?.date) ??
    dayKeyFrom(panicData?.asOfDate) ??
    dayKeyFrom(panicData?.updatedAt) ??
    dayKeyFrom(panicData?.updated_at)
  )
}

/** Mirrors Task 173 trust gate (probe / stale / emergency / business-stale). */
function isUntrustedForOfficialScore(data) {
  if (!data || typeof data !== "object") return true
  if (data.__isStale === true || data.isStale === true) return true
  if (data.__meta && data.__meta.isStale === true) return true
  if (data.__emergency === true) return true
  if (isPanicBusinessDataStale(data)) return true
  /** @type {string[]} */
  const sources = []
  if (Array.isArray(data.__serveSources)) {
    for (const s of data.__serveSources) {
      if (s != null && String(s).trim()) sources.push(String(s).trim().toLowerCase())
    }
  }
  if (Array.isArray(data.__meta?.sources)) {
    for (const s of data.__meta.sources) {
      if (s != null && String(s).trim()) sources.push(String(s).trim().toLowerCase())
    }
  }
  if (sources.includes("probe")) return true
  if (sources.length > 0 && sources.every((s) => s === "probe")) return true
  return false
}

/** @typedef {"NORMAL" | "CAUTION" | "DEGRADED" | "BLOCKED"} PanicQualityStatus */
/** @typedef {"official" | "caution" | "reference" | "blocked"} PanicDisplayMode */

/** Same-asOf cross-source comparison only (Task 202 candidates — not score inputs). */
export const PANIC_QUALITY_TOLERANCE = Object.freeze({
  vix: 0.2,
  fearGreed: 2,
  putCall: 0.02,
})

export const PANIC_QUALITY_STATUS = Object.freeze({
  NORMAL: "NORMAL",
  CAUTION: "CAUTION",
  DEGRADED: "DEGRADED",
  BLOCKED: "BLOCKED",
})

const METRIC_KEYS = /** @type {const} */ (["vix", "fearGreed", "putCall"])

function dayKey(value) {
  return dayKeyFrom(value)
}

function collectServeSources(data) {
  /** @type {string[]} */
  const sources = []
  if (!data || typeof data !== "object") return sources
  if (Array.isArray(data.__serveSources)) {
    for (const s of data.__serveSources) {
      if (s != null && String(s).trim()) sources.push(String(s).trim().toLowerCase())
    }
  }
  if (Array.isArray(data.__meta?.sources)) {
    for (const s of data.__meta.sources) {
      if (s != null && String(s).trim()) sources.push(String(s).trim().toLowerCase())
    }
  }
  if (typeof data.source === "string" && data.source.trim()) {
    sources.push(data.source.trim().toLowerCase())
  }
  return sources
}

/**
 * Per-metric US observation date. Never invents a newer label for an older value.
 * @param {object | null | undefined} data
 * @param {"vix"|"fearGreed"|"putCall"} key
 */
export function resolveMetricAsOf(data, key) {
  if (!data || typeof data !== "object") return null
  const fromMap =
    dayKey(data.metricAsOf?.[key]) ||
    dayKey(data.asOfByMetric?.[key]) ||
    dayKey(data[`${key}AsOf`]) ||
    dayKey(data[`${key}_as_of`])
  if (fromMap) return fromMap
  return panicAsOfDate(data)
}

/**
 * @param {object | null | undefined} data
 * @param {"vix"|"fearGreed"|"putCall"} key
 */
function readMetricValue(data, key) {
  if (!data || typeof data !== "object") return null
  if (key === "fearGreed") return readFiniteMetric(data.fearGreed ?? data.cnn)
  return readFiniteMetric(data[key])
}

/**
 * Cross-source samples for CAUTION — same asOf only. Values are never written back.
 * Accepts `sourceComparisons: { vix: { a, b }, ... }` or `{ primary, secondary }`.
 * @param {object | null | undefined} data
 * @param {"vix"|"fearGreed"|"putCall"} key
 */
function readSourceComparisonPair(data, key) {
  const raw = data?.sourceComparisons?.[key]
  if (!raw || typeof raw !== "object") return null
  const a = readFiniteMetric(raw.a ?? raw.primary ?? raw.left)
  const b = readFiniteMetric(raw.b ?? raw.secondary ?? raw.right)
  if (a == null || b == null) return null
  const asOfA = dayKey(raw.asOfA ?? raw.asOf) || resolveMetricAsOf(data, key)
  const asOfB = dayKey(raw.asOfB ?? raw.asOf) || asOfA
  return { a, b, asOfA, asOfB }
}

function withinTolerance(key, a, b) {
  const tol = PANIC_QUALITY_TOLERANCE[key]
  if (tol == null || a == null || b == null) return false
  return Math.abs(a - b) <= tol + 1e-9
}

/**
 * @param {object | null | undefined} data
 * @param {{ now?: Date }} [opts]
 */
export function resolvePanicDataQuality(data, opts = {}) {
  void opts.now
  const snapshotAsOf = panicAsOfDate(data)
  const retrievedAt =
    typeof data?.retrieved_at === "string"
      ? data.retrieved_at
      : typeof data?.__fetchedAt === "number"
        ? new Date(data.__fetchedAt).toISOString()
        : null
  const enteredAt =
    typeof data?.entered_at === "string"
      ? data.entered_at
      : typeof data?.updatedAt === "string"
        ? data.updatedAt
        : typeof data?.updated_at === "string"
          ? data.updated_at
          : null

  const sessionKind =
    typeof data?.sessionKind === "string"
      ? data.sessionKind
      : typeof data?.session_kind === "string"
        ? data.session_kind
        : null

  /** @type {Record<string, { value: number|null, asOf: string|null, ok: boolean, reason: string|null }>} */
  const metrics = {}
  for (const key of METRIC_KEYS) {
    const value = readMetricValue(data, key)
    const asOf = resolveMetricAsOf(data, key)
    let ok = value != null
    /** @type {string|null} */
    let reason = value == null ? "missing" : null
    if (key === "putCall" && value != null && !isValidPutCallRatio(value)) {
      ok = false
      reason = "out_of_ratio_range"
    }
    if ((key === "vix" || key === "fearGreed") && value != null) {
      if (value < 0 || value > 100) {
        ok = false
        reason = "out_of_range"
      }
    }
    metrics[key] = { value, asOf, ok, reason }
  }

  const referencePutCall = (() => {
    const ref = data?.referenceMetrics?.putCall
    if (!ref || typeof ref !== "object") return null
    const value = readFiniteMetric(ref.value ?? ref.putCall)
    const asOf = dayKey(ref.asOf ?? ref.date)
    if (value == null || !asOf) return null
    return { value, asOf, label: "prior_confirmed" }
  })()

  const sources = collectServeSources(data)
  const hasProbe = sources.includes("probe")
  const untrusted = Boolean(data && isUntrustedForOfficialScore(data))

  const missingRequired = METRIC_KEYS.filter((k) => metrics[k].value == null)
  const rangeErrors = METRIC_KEYS.filter((k) => metrics[k].value != null && !metrics[k].ok)

  const asOfSet = new Set(
    METRIC_KEYS.map((k) => metrics[k].asOf).filter((d) => typeof d === "string" && d),
  )
  const mixedAsOf = asOfSet.size > 1
  const anyAsOfMissing =
    METRIC_KEYS.some((k) => metrics[k].value != null && !metrics[k].asOf) ||
    (METRIC_KEYS.every((k) => metrics[k].value != null) && !snapshotAsOf && asOfSet.size === 0)

  /** CAUTION: same-asOf cross-source deltas within tolerance (never mutates inputs). */
  let cautionFromComparison = false
  /** @type {string[]} */
  const cautionNotes = []
  for (const key of METRIC_KEYS) {
    const pair = readSourceComparisonPair(data, key)
    if (!pair) continue
    if (!pair.asOfA || !pair.asOfB || pair.asOfA !== pair.asOfB) {
      cautionNotes.push(`${key}_comparison_date_mismatch`)
      continue
    }
    const delta = Math.abs(pair.a - pair.b)
    const tol = PANIC_QUALITY_TOLERANCE[key]
    if (delta <= tol + 1e-9) {
      cautionFromComparison = true
      cautionNotes.push(`${key}_within_tolerance`)
    } else {
      cautionNotes.push(`${key}_beyond_tolerance`)
    }
  }
  if (sessionKind === "early_close" && !cautionFromComparison) {
    cautionFromComparison = true
    cautionNotes.push("early_close_session")
  }
  if (data?.__qualityHint === "caution" || data?.qualityHint === "caution") {
    cautionFromComparison = true
    cautionNotes.push("quality_hint_caution")
  }

  /** @type {PanicQualityStatus} */
  let qualityStatus = PANIC_QUALITY_STATUS.NORMAL
  /** @type {string} */
  let qualityReason = "triad_ok"
  /** @type {PanicDisplayMode} */
  let displayMode = "official"
  let officialScoreAllowed = true

  if (!data || typeof data !== "object") {
    qualityStatus = PANIC_QUALITY_STATUS.BLOCKED
    qualityReason = "no_snapshot"
    displayMode = "blocked"
    officialScoreAllowed = false
  } else if (missingRequired.length) {
    qualityStatus = PANIC_QUALITY_STATUS.BLOCKED
    qualityReason = `missing:${missingRequired.join(",")}`
    displayMode = "blocked"
    officialScoreAllowed = false
  } else if (rangeErrors.length) {
    qualityStatus = PANIC_QUALITY_STATUS.BLOCKED
    qualityReason = `range:${rangeErrors.join(",")}`
    displayMode = "blocked"
    officialScoreAllowed = false
  } else if (hasProbe || untrusted) {
    qualityStatus = PANIC_QUALITY_STATUS.BLOCKED
    qualityReason = hasProbe ? "provenance_probe" : "untrusted_or_stale"
    displayMode = "blocked"
    officialScoreAllowed = false
  } else if (anyAsOfMissing) {
    qualityStatus = PANIC_QUALITY_STATUS.BLOCKED
    qualityReason = "as_of_unknown"
    displayMode = "blocked"
    officialScoreAllowed = false
  } else if (mixedAsOf) {
    qualityStatus = PANIC_QUALITY_STATUS.DEGRADED
    qualityReason = "mixed_metric_as_of"
    displayMode = "reference"
    officialScoreAllowed = false
  } else if (cautionFromComparison && !cautionNotes.some((n) => n.endsWith("_beyond_tolerance"))) {
    qualityStatus = PANIC_QUALITY_STATUS.CAUTION
    qualityReason = cautionNotes.join("|") || "cross_source_tolerance"
    displayMode = "caution"
    officialScoreAllowed = true
  } else if (cautionNotes.some((n) => n.endsWith("_beyond_tolerance"))) {
    // Same calendar day but sources disagree beyond tolerance → do not silently NORMAL.
    qualityStatus = PANIC_QUALITY_STATUS.CAUTION
    qualityReason = cautionNotes.join("|")
    displayMode = "caution"
    officialScoreAllowed = true
  } else {
    qualityStatus = PANIC_QUALITY_STATUS.NORMAL
    qualityReason = "triad_ok"
    displayMode = "official"
    officialScoreAllowed = true
  }

  // Holiday / weekend: if session marked and as_of is prior session (not inventing today), keep grade.
  if (
    (sessionKind === "holiday" || sessionKind === "weekend") &&
    officialScoreAllowed &&
    qualityStatus === PANIC_QUALITY_STATUS.NORMAL
  ) {
    qualityReason = `${qualityReason}|session_${sessionKind}`
  }

  return {
    schema_version: "panic-data-quality-1.0.0",
    qualityStatus,
    qualityReason,
    officialScoreAllowed,
    displayMode,
    snapshotAsOf,
    retrievedAt,
    enteredAt,
    sessionKind,
    sources: [...new Set(sources)],
    metrics,
    referenceMetrics: {
      putCall: referencePutCall,
    },
    cautionNotes,
    /** UI copy helpers (ko) */
    labels: {
      status_ko:
        qualityStatus === "NORMAL"
          ? "정상 분석"
          : qualityStatus === "CAUTION"
            ? "분석 가능 · 데이터 주의"
            : qualityStatus === "DEGRADED"
              ? "제한적 참고 · 공식 점수 미제공"
              : "분석 불가",
      score_ko: officialScoreAllowed ? "공식 Panic V2 허용" : "공식 Panic V2 null",
    },
  }
}


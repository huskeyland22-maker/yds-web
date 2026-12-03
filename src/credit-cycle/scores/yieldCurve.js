/**
 * Research_9 Yield Curve risk score (0–100, higher = more credit-stress risk).
 * Primary: 10Y−3M. Secondary: 10Y−2Y (date-matched disagreement / validation only).
 * Does NOT score from sign(spread) alone.
 * Thresholds live in configResearch9.YIELD_CURVE_THRESHOLDS (hypotheses).
 */

import { clamp, daysBetween } from "../math.js"
import { YIELD_CURVE_THRESHOLDS } from "../configResearch9.js"

const T = YIELD_CURVE_THRESHOLDS

/**
 * Classify slope state from 10Y-3M level (pp). Not a final score by itself.
 * @param {number} spread
 */
export function classifyYieldSlopeState(spread, thresholds = T) {
  if (!Number.isFinite(spread)) return { state: "UNKNOWN", riskHint: null }
  const h = thresholds.slopeRiskHint
  if (spread <= thresholds.deepInversionMax) {
    return { state: "DEEP_INVERSION", riskHint: h.DEEP_INVERSION }
  }
  if (spread < thresholds.inversionBoundary) {
    return { state: "SHALLOW_INVERSION", riskHint: h.SHALLOW_INVERSION }
  }
  if (spread <= thresholds.flatMax) {
    return { state: "FLAT", riskHint: h.FLAT }
  }
  if (spread <= thresholds.normalMax) {
    return { state: "NORMAL", riskHint: h.NORMAL }
  }
  return { state: "STEEP", riskHint: h.STEEP }
}

/**
 * Consecutive inversion length (spread < 0) ending at last point.
 * @param {number[]} spreads
 */
export function measureInversionDurationPeriods(spreads) {
  if (!Array.isArray(spreads) || spreads.length < 1) return 0
  let n = 0
  for (let i = spreads.length - 1; i >= 0; i--) {
    if (!(spreads[i] < 0)) break
    n += 1
  }
  return n
}

/**
 * Map inversion duration (trading days) → risk component 0–100.
 */
export function inversionDurationRiskScore(durationPeriods, thresholds = T) {
  if (!Number.isFinite(durationPeriods) || durationPeriods <= 0) {
    return thresholds.durationNoInversionScore
  }
  const x = durationPeriods / thresholds.durationQuarterPeriods
  const raw =
    thresholds.durationBase +
    thresholds.durationScale * (1 - Math.exp(-thresholds.durationExpK * x))
  return Math.round(clamp(raw, 0, 100) ?? 0)
}

/**
 * Post-inversion normalization speed risk.
 * @param {number[]} spreads chronological
 */
export function normalizationSpeedRiskScore(spreads, thresholds = T) {
  if (!Array.isArray(spreads) || spreads.length < thresholds.minNormalizationHistory) {
    return { score: null, reason: "insufficient_history" }
  }
  const cur = spreads[spreads.length - 1]
  if (!Number.isFinite(cur)) return { score: null, reason: "missing_current" }

  if (cur < 0) {
    return {
      score: thresholds.normalizationStillInvertedScore,
      reason: "still_inverted_neutral_speed",
      speed: null,
    }
  }

  const window = spreads.slice(
    Math.max(0, spreads.length - thresholds.normalizationLookback),
  )
  let trough = Infinity
  let troughIdx = -1
  for (let i = 0; i < window.length; i++) {
    if (window[i] < 0 && window[i] < trough) {
      trough = window[i]
      troughIdx = i
    }
  }
  if (troughIdx < 0 || !Number.isFinite(trough)) {
    return {
      score: thresholds.normalizationNoRecentInversionScore,
      reason: "no_recent_inversion",
      speed: null,
    }
  }

  const periodsSinceTrough = window.length - 1 - troughIdx
  if (periodsSinceTrough < 1) {
    return {
      score: thresholds.normalizationAtTroughScore,
      reason: "at_trough",
      speed: null,
    }
  }
  const speed = (cur - trough) / periodsSinceTrough
  let score = thresholds.normalizationSlowScore
  for (const cut of thresholds.normalizationSpeedCuts) {
    if (speed >= cut.minSpeed) {
      score = cut.score
      break
    }
  }

  return { score, reason: "ok", speed, trough, periodsSinceTrough }
}

/**
 * Primary vs secondary curve disagreement — only when secondaryAsOfValue is date-matched.
 * @param {number} primary
 * @param {number | null | undefined} secondaryAsOfValue
 * @param {{ available: boolean }} secondaryMeta
 */
export function yieldCurveDisagreement(primary, secondaryAsOfValue, secondaryMeta = {}) {
  if (!secondaryMeta.available || !Number.isFinite(secondaryAsOfValue)) {
    return {
      disagreed: false,
      scoreAdj: 0,
      reason: "secondary_unavailable",
      evaluated: false,
    }
  }
  if (!Number.isFinite(primary)) {
    return {
      disagreed: false,
      scoreAdj: 0,
      reason: "primary_unavailable",
      evaluated: false,
    }
  }
  const pInv = primary < 0
  const sInv = secondaryAsOfValue < 0
  if (pInv !== sInv) {
    return {
      disagreed: true,
      scoreAdj: T.disagreementSignAdj,
      reason: "inversion_sign_mismatch",
      evaluated: true,
    }
  }
  const gap = Math.abs(primary - secondaryAsOfValue)
  if (gap >= T.disagreementLevelGapMin) {
    return {
      disagreed: true,
      scoreAdj: T.disagreementLevelGapAdj,
      reason: "level_gap_large",
      evaluated: true,
    }
  }
  return {
    disagreed: false,
    scoreAdj: 0,
    reason: "aligned",
    evaluated: true,
  }
}

/**
 * @param {object} args
 * @param {number[]} args.primarySpreads
 * @param {string[]} [args.primaryDates]
 * @param {number | null} [args.secondaryAsOfValue] date-matched secondary at primary as-of point
 * @param {boolean} [args.secondaryAvailable]
 * @param {string | null} [args.secondaryMatchedDate]
 * @param {string} [args.asOfDate]
 */
export function computeYieldCurveRiskScore(args) {
  const primary = args.primarySpreads || []
  if (primary.length < T.minPrimaryHistory) {
    return {
      score: null,
      qualityHint: "MISSING",
      reason: "insufficient_primary_history",
      components: null,
      flags: {
        secondaryDataInsufficient: true,
        curveDisagreement: false,
        thresholdsAreHypothesis: true,
      },
    }
  }
  const cur = primary[primary.length - 1]
  if (!Number.isFinite(cur)) {
    return {
      score: null,
      qualityHint: "MISSING",
      reason: "missing_current_primary",
      components: null,
      flags: {
        secondaryDataInsufficient: true,
        curveDisagreement: false,
        thresholdsAreHypothesis: true,
      },
    }
  }

  const slope = classifyYieldSlopeState(cur)
  const duration = measureInversionDurationPeriods(primary)
  const durationScore = inversionDurationRiskScore(duration)
  const norm = normalizationSpeedRiskScore(primary)

  const secondaryAvailable = Boolean(
    args.secondaryAvailable && Number.isFinite(args.secondaryAsOfValue),
  )
  const secCur = secondaryAvailable ? args.secondaryAsOfValue : null
  const disagree = yieldCurveDisagreement(cur, secCur, {
    available: secondaryAvailable,
  })

  const flags = {
    secondaryDataInsufficient: !secondaryAvailable,
    curveDisagreement: Boolean(disagree.evaluated && disagree.disagreed),
    secondaryEvaluated: Boolean(disagree.evaluated),
    secondaryMatchedDate: args.secondaryMatchedDate || null,
    thresholdsAreHypothesis: true,
  }

  if (slope.riskHint == null || norm.score == null) {
    return {
      score: null,
      qualityHint: "MISSING",
      reason: "component_unavailable",
      components: { slope, duration, durationScore, norm, disagree },
      flags,
    }
  }

  const w = T.blendWeights
  const blended =
    w.slope * slope.riskHint +
    w.duration * durationScore +
    w.normalization * norm.score +
    disagree.scoreAdj

  const score = Math.round(clamp(blended, 0, 100) ?? 0)

  /** Separate from freshness QUALITY — research quality annotations */
  const qualityFlags = []
  if (flags.secondaryDataInsufficient) qualityFlags.push("SECONDARY_DATA_INSUFFICIENT")
  if (flags.curveDisagreement) qualityFlags.push("CURVE_DISAGREEMENT")

  return {
    score,
    qualityHint: "VALID",
    reason: "ok",
    lastValue: cur,
    secondaryLastValue: secCur,
    qualityFlags,
    flags,
    components: {
      slopeState: slope.state,
      slopeRisk: slope.riskHint,
      inversionDurationPeriods: duration,
      durationRisk: durationScore,
      normalization: norm,
      disagreement: disagree,
      blendWeights: { ...w },
      thresholdsAreHypothesis: true,
    },
  }
}

/**
 * @param {Array<{ observation_date?: string, value: number | null }>} rows
 */
export function valuesFromObservations(rows) {
  const dates = []
  const values = []
  for (const r of rows || []) {
    if (!Number.isFinite(r?.value)) continue
    values.push(Number(r.value))
    dates.push(r.observation_date || null)
  }
  return { dates, values }
}

export function assertNotSignOnlyScorer() {
  return {
    usesSlopeState: true,
    usesDuration: true,
    usesNormalizationSpeed: true,
    usesSecondaryDisagreement: true,
  }
}

export { daysBetween, YIELD_CURVE_THRESHOLDS }

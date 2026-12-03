/**
 * Independent research_9 CCI path.
 * Does not modify license_safe (5) or research (7) engines / weights / UI.
 */

import { QUALITY, getIndicatorConfig, CCI_POLICY } from "./config.js"
import {
  RESEARCH_9_INDICATORS,
  RESEARCH_9_MODE,
  RESEARCH_9_SERIES_ALIASES,
  research9Indicators,
  research9WeightSum,
} from "./configResearch9.js"
import { scoreIndicatorAt } from "./engine.js"
import { computeCoverageAndConfidence, assessFreshness } from "./quality.js"
import { classifyRegime } from "./regime.js"
import {
  normalizeObservation,
  sortObservations,
  expandingHistoryAsOf,
} from "./normalize.js"
import { computeYieldCurveRiskScore, valuesFromObservations } from "./scores/yieldCurve.js"
import { computeSofrLiquidityRiskScore } from "./scores/sofrLiquidity.js"

export {
  RESEARCH_9_INDICATORS,
  RESEARCH_9_MODE,
  research9Indicators,
  research9WeightSum,
}

/**
 * Merge manual HY/BBB (or any) observation lists into a seriesMap without mutating input.
 *
 * Contract (I5): for each id present in `manualById`, the manual array **fully replaces**
 * any existing series on that key. There is no append/merge of points. Callers that need
 * a union must pre-compose the array themselves. Base `seriesMap` is never mutated.
 * asOf look-ahead blocking remains the responsibility of scoreIndicatorAt / truncateObs.
 *
 * @param {Record<string, object[]>} baseMap
 * @param {Record<string, object[]>} manualById
 */
export function injectManualResearch9Observations(baseMap, manualById) {
  const out = { ...(baseMap || {}) }
  for (const [id, rows] of Object.entries(manualById || {})) {
    if (!Array.isArray(rows)) continue
    // Full replace of this indicator's series (not concat / not merge-by-date).
    out[id] = sortObservations(
      rows.map((r) =>
        normalizeObservation({
          ...r,
          series_id: r.series_id || id,
        }),
      ),
    ).filter((o) => o.value != null)
  }
  return out
}

/**
 * @param {Record<string, object[]>} seriesMap
 * @param {string[]} aliases
 */
function pickSeries(seriesMap, aliases) {
  for (const key of aliases) {
    if (Array.isArray(seriesMap?.[key]) && seriesMap[key].length) {
      return seriesMap[key]
    }
  }
  return []
}

function truncateObs(rows, asOfDate, pitMode) {
  const sorted = sortObservations(rows || [])
  return expandingHistoryAsOf(sorted, asOfDate, { pitMode: pitMode ?? "strict" })
}

/**
 * Score yield_curve composite at asOf.
 */
export function scoreYieldCurveAt(seriesMap, asOfDate, opts = {}) {
  const primaryRows = pickSeries(seriesMap, RESEARCH_9_SERIES_ALIASES.yield_10y3m)
  const secondaryRows = pickSeries(seriesMap, RESEARCH_9_SERIES_ALIASES.yield_10y2y)
  const primaryHist = truncateObs(primaryRows, asOfDate, opts.pitMode)
  const secondaryHist = truncateObs(secondaryRows, asOfDate, opts.pitMode)

  if (primaryHist.values.length < 1) {
    return {
      id: "yield_curve",
      score: null,
      quality: QUALITY.MISSING,
      reason: "no_primary_history",
      lastObservationDate: null,
      lastValue: null,
      retrievedAt: null,
      detail: null,
    }
  }

  const primaryVals = primaryHist.values
  const lastDate = primaryHist.dates[primaryHist.dates.length - 1]

  // Secondary must match the primary as-of observation date (already truncated ≤ asOf).
  // Never fall back to an arbitrary last value from a misaligned secondary series.
  const secMap = new Map()
  for (let i = 0; i < (secondaryHist.dates?.length || 0); i++) {
    secMap.set(secondaryHist.dates[i], secondaryHist.values[i])
  }
  const secondaryAsOfValue = secMap.has(lastDate) ? secMap.get(lastDate) : null
  const secondaryAvailable = Number.isFinite(secondaryAsOfValue)

  const scored = computeYieldCurveRiskScore({
    primarySpreads: primaryVals,
    primaryDates: primaryHist.dates,
    secondaryAsOfValue: secondaryAvailable ? secondaryAsOfValue : null,
    secondaryAvailable,
    secondaryMatchedDate: secondaryAvailable ? lastDate : null,
    asOfDate,
  })

  const lastObs = sortObservations(primaryRows).filter(
    (o) => o.observation_date === lastDate,
  ).pop()
  const fresh = assessFreshness({
    asOfDate,
    lastObservationDate: lastDate,
    frequency: "daily",
    maxStalePeriods: 5,
    releaseDate: lastObs?.release_date || lastObs?.realtime_start || null,
  })
  const quality =
    scored.score == null
      ? QUALITY.MISSING
      : fresh.status === QUALITY.STALE
        ? QUALITY.STALE
        : fresh.status === QUALITY.DELAYED
          ? QUALITY.DELAYED
          : QUALITY.VALID

  return {
    id: "yield_curve",
    score: scored.score,
    quality,
    qualityFlags: scored.qualityFlags || [],
    flags: scored.flags || null,
    reason: scored.reason,
    freshness: fresh,
    lastObservationDate: lastDate,
    lastValue: scored.lastValue ?? primaryVals[primaryVals.length - 1],
    retrievedAt: lastObs?.retrieved_at ?? null,
    detail: scored,
  }
}

/**
 * Score sofr_liquidity composite at asOf.
 */
export function scoreSofrLiquidityAt(seriesMap, asOfDate, opts = {}) {
  const sofrRows = pickSeries(seriesMap, RESEARCH_9_SERIES_ALIASES.sofr)
  const rrpRows = pickSeries(seriesMap, RESEARCH_9_SERIES_ALIASES.on_rrp)
  const policyRows = pickSeries(seriesMap, RESEARCH_9_SERIES_ALIASES.policy_rate)

  const sofrHist = truncateObs(sofrRows, asOfDate, opts.pitMode)
  const rrpHist = truncateObs(rrpRows, asOfDate, opts.pitMode)
  const policyHist = truncateObs(policyRows, asOfDate, opts.pitMode)

  if (sofrHist.values.length < 1 || rrpHist.values.length < 1) {
    return {
      id: "sofr_liquidity",
      score: null,
      quality: QUALITY.MISSING,
      reason: "missing_sofr_or_rrp",
      lastObservationDate: null,
      lastValue: null,
      retrievedAt: null,
      detail: null,
    }
  }

  const scored = computeSofrLiquidityRiskScore({
    sofr: sofrHist.values,
    onRrp: rrpHist.values,
    policyRate: policyHist.values,
  })

  const lastDate =
    [sofrHist.dates.at(-1), rrpHist.dates.at(-1)].filter(Boolean).sort().at(-1) ||
    null
  const lastObs = sortObservations(sofrRows).filter(
    (o) => o.observation_date === lastDate,
  ).pop()
  const fresh = assessFreshness({
    asOfDate,
    lastObservationDate: lastDate,
    frequency: "daily",
    maxStalePeriods: 5,
    releaseDate: lastObs?.release_date || lastObs?.realtime_start || null,
  })
  const quality =
    scored.score == null
      ? QUALITY.MISSING
      : fresh.status === QUALITY.STALE
        ? QUALITY.STALE
        : fresh.status === QUALITY.DELAYED
          ? QUALITY.DELAYED
          : QUALITY.VALID

  return {
    id: "sofr_liquidity",
    score: scored.score,
    quality,
    qualityFlags: scored.qualityFlags || [],
    flags: scored.flags || null,
    reason: scored.reason,
    freshness: fresh,
    lastObservationDate: lastDate,
    lastValue: null,
    retrievedAt: lastObs?.retrieved_at ?? null,
    detail: scored,
  }
}

/**
 * Aggregate research_9 scores with fixed nominal denominator 1.00 (no renorm).
 * @param {Array<{ id: string, score: number | null, quality: string }>} scored
 * @param {string} asOfDate
 * @param {string} [pitStatus]
 */
export function aggregateResearch9Cci(scored, asOfDate, pitStatus = "UNSPECIFIED") {
  const byId = new Map(scored.map((s) => [s.id, s]))
  const parts = RESEARCH_9_INDICATORS.map((cfg) => {
    const got = byId.get(cfg.id)
    return {
      id: cfg.id,
      label: cfg.label,
      weightNominal: cfg.weightNominal,
      score: got?.score ?? null,
      quality: got?.quality ?? QUALITY.MISSING,
      licenseRestricted: false,
      licenseSensitive: !!cfg.licenseSensitive,
      lastObservationDate: got?.lastObservationDate ?? null,
      retrievedAt: got?.retrievedAt ?? null,
      detail: got?.detail ?? null,
      freshness: got?.freshness ?? null,
    }
  })

  const meta = computeCoverageAndConfidence(parts)
  const totalW = parts.reduce((s, p) => s + p.weightNominal, 0)

  let weightedSum = 0
  for (const p of parts) {
    if (p.score == null || !Number.isFinite(p.score)) continue
    if (
      p.quality === QUALITY.MISSING ||
      p.quality === QUALITY.INVALID ||
      p.quality === QUALITY.VINTAGE_UNAVAILABLE ||
      p.quality === QUALITY.LICENSE_RESTRICTED
    ) {
      continue
    }
    // STALE / DELAYED / VALID contribute numerically (same policy as research/license_safe)
    weightedSum += p.score * p.weightNominal
  }

  const cciPartial =
    totalW > 0 ? Math.round((weightedSum / totalW) * 10) / 10 : null
  const held = meta.hold

  return {
    mode: RESEARCH_9_MODE,
    asOfDate,
    cci: held ? null : cciPartial,
    cciPartial,
    cciStatus: held
      ? "HOLD_LOW_COVERAGE"
      : cciPartial == null
        ? "UNAVAILABLE"
        : "OK",
    coverage: meta.coverage,
    confidence: meta.confidence,
    hold: held,
    holdThreshold: CCI_POLICY.coverageHoldBelow,
    availableIndicatorCount: meta.availableCount,
    missingIndicators: meta.missingIndicators,
    staleIndicators: meta.staleIndicators,
    components: parts,
    pitValidationStatus: pitStatus,
    weightsAreHypothesis: true,
    nominalWeightSum: totalW,
    note:
      "research_9 partial CCI divides by full nominal weight 1.00; missing does not renorm; missing ≠ 0.",
  }
}

/**
 * Full research_9 compute at asOf.
 * @param {Record<string, object[]>} seriesMap
 * @param {string} asOfDate
 * @param {{ pitMode?: 'strict'|'obs_date', manual?: Record<string, object[]> }} [opts]
 */
export function computeResearch9CciAt(seriesMap, asOfDate, opts = {}) {
  const map = injectManualResearch9Observations(seriesMap || {}, opts.manual || {})
  const scored = []
  /** @type {string[]} */
  const pitFlags = []

  for (const cfg of RESEARCH_9_INDICATORS) {
    if (cfg.id === "yield_curve") {
      const one = scoreYieldCurveAt(map, asOfDate, opts)
      scored.push(one)
      continue
    }
    if (cfg.id === "sofr_liquidity") {
      const one = scoreSofrLiquidityAt(map, asOfDate, opts)
      scored.push(one)
      continue
    }

    // Reuse existing univariate / bank path — do NOT license-block HY/BBB in research_9
    const rows =
      map[cfg.id] ||
      map[getIndicatorConfig(cfg.id)?.seriesId || ""] ||
      []
    const one = scoreIndicatorAt(cfg.id, rows, asOfDate, {
      pitMode: opts.pitMode,
      forceLicenseBlock: false,
    })
    // Pass through retrieved_at from the as-of observation when present; never invent.
    let retrievedAt = null
    if (one.lastObservationDate) {
      const lastObs = sortObservations(rows || [])
        .filter((o) => o.observation_date === one.lastObservationDate)
        .pop()
      if (typeof lastObs?.retrieved_at === "string" && lastObs.retrieved_at.trim()) {
        retrievedAt = lastObs.retrieved_at
      }
    }
    scored.push({
      id: one.id,
      score: one.score,
      quality: one.quality,
      reason: one.reason,
      freshness: one.freshness,
      lastObservationDate: one.lastObservationDate,
      lastValue: one.lastValue,
      retrievedAt,
      detail: one.detail,
      pitStatus: one.pitStatus,
    })
    if (one.pitStatus) pitFlags.push(one.pitStatus)
  }

  let pitStatus = "PIT"
  if (pitFlags.length === 0) {
    pitStatus = "PARTIAL"
  } else if (pitFlags.includes("EMPTY") && pitFlags.every((p) => p === "EMPTY")) {
    pitStatus = "EMPTY"
  } else if (pitFlags.includes("NON_PIT")) {
    pitStatus = "NON_PIT"
  } else if (pitFlags.includes("EMPTY")) {
    pitStatus = "PARTIAL"
  }

  const cci = aggregateResearch9Cci(scored, asOfDate, pitStatus)

  const worsening = scored.filter((s) => {
    const mom = s.detail?.momentum?.shortDelta
    const cfg = getIndicatorConfig(s.id)
    if (mom == null || !cfg) return false
    return cfg.riskDirection === "higher_is_risk" ? mom > 0 : mom < 0
  }).length
  const elevated = scored.filter((s) => s.score != null && s.score >= 60).length
  const avail = scored.filter((s) => s.score != null).length

  const regime = classifyRegime({
    cci: cci.cci,
    cciMomentum: null,
    worseningCount: worsening,
    indicatorCount: avail || scored.length,
    persistenceShare: avail ? elevated / avail : null,
    priorRegime: null,
  })

  return {
    ...cci,
    indicators: scored,
    regime,
    dataAsOfDate: asOfDate,
  }
}

/** Convenience: values helper re-export for tests / callers */
export { valuesFromObservations }

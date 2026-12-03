/**
 * Persistence analyzer — Phase B.
 * Structure only: does NOT adopt N=1/2/3 as operational thresholds.
 * Default path returns PARAMETER_NOT_SELECTED when history exists but N is unset.
 */

import { isKnownFeatureId, getFeatureById } from "../catalog/featureCatalog.js"
import { DIRECTION } from "./stateCodes.js"
import { interpretFeatureDirection } from "./stateInputAdapter.js"
import {
  evaluateSoftStateFeatureGate,
  runSoftStateQualityGate,
} from "./stateQualityGate.js"
import {
  AVAILABILITY,
  RIGHTS,
  normalizeQualityList,
} from "../quality/statusCodes.js"

export const PERSISTENCE_RESULT = Object.freeze({
  CONFIRMED: "CONFIRMED",
  NOT_CONFIRMED: "NOT_CONFIRMED",
  NOT_ESTIMABLE: "NOT_ESTIMABLE",
  INSUFFICIENT_HISTORY: "INSUFFICIENT_HISTORY",
  DATA_QUALITY_BLOCKED: "DATA_QUALITY_BLOCKED",
  PARAMETER_NOT_SELECTED: "PARAMETER_NOT_SELECTED",
})

export const PERSISTENCE_PARAMETER_STATUS = Object.freeze({
  NOT_SELECTED: "NOT_SELECTED",
  RESEARCH_OVERRIDE: "RESEARCH_OVERRIDE",
  INVALID: "INVALID",
})

function isIsoDate(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s)
}

function cmpDate(a, b) {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

/**
 * Normalize and validate a raw observation history array for one feature_id.
 * Does not invent metadata or fill gaps.
 */
export function validateObservationHistory(history, featureId) {
  const errors = []
  const warnings = []
  if (!Array.isArray(history)) {
    return {
      ok: false,
      errors: ["observation_history must be an array"],
      warnings: [],
      rows: [],
    }
  }
  if (featureId && !isKnownFeatureId(featureId)) {
    errors.push(`unknown feature_id: ${featureId}`)
  }

  const rows = []
  const seenDates = new Set()
  for (let i = 0; i < history.length; i++) {
    const raw = history[i]
    const path = `history[${i}]`
    if (raw == null || typeof raw !== "object") {
      errors.push(`${path}: must be object`)
      continue
    }
    const id = raw.feature_id ?? featureId
    if (featureId && id && id !== featureId) {
      errors.push(`${path}: feature_id mismatch (expected ${featureId})`)
    }
    if (!isIsoDate(raw.observation_date)) {
      errors.push(`${path}.observation_date: ISO date required`)
      continue
    }
    if (seenDates.has(raw.observation_date)) {
      errors.push(`${path}: duplicate observation_date ${raw.observation_date}`)
    }
    seenDates.add(raw.observation_date)

    const gate = evaluateSoftStateFeatureGate(raw)
    const dir = interpretFeatureDirection(id, raw)
    rows.push({
      observation_date: raw.observation_date,
      feature_id: id,
      domain: getFeatureById(id)?.domainId ?? null,
      value: raw.value === undefined ? null : raw.value,
      soft_direction: dir.direction,
      soft_direction_basis: dir.basis,
      availability: raw.availability ?? null,
      freshness: raw.freshness ?? null,
      quality: normalizeQualityList(raw.quality),
      rights: raw.rights_status ?? null,
      release_date: raw.release_date === undefined ? null : raw.release_date,
      pit_class: normalizeQualityList(raw.quality).includes("STRICT_PIT")
        ? gate.forbidStrictClaim
          ? "STRICT_CLAIM_REJECTED"
          : "STRICT_PIT"
        : normalizeQualityList(raw.quality).includes("NON_STRICT_PIT")
          ? "NON_STRICT_PIT"
          : null,
      gate,
      usable:
        gate.usable &&
        raw.value != null &&
        typeof raw.value === "number" &&
        Number.isFinite(raw.value) &&
        raw.availability !== AVAILABILITY.NO_DATA &&
        raw.availability !== AVAILABILITY.LEFT_CENSORED,
    })
  }

  // Time order check on provided order vs sorted
  const sorted = [...rows].sort((a, b) => cmpDate(a.observation_date, b.observation_date))
  let outOfOrder = false
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].observation_date !== sorted[i]?.observation_date) {
      outOfOrder = true
      break
    }
  }
  if (outOfOrder) {
    warnings.push("HISTORY_OUT_OF_ORDER: rows re-sorted chronologically for analysis")
  }

  // Irregular gaps: detect unequal day gaps among consecutive usable sorted rows (informational)
  const usableSorted = sorted.filter((r) => r.usable)
  const gaps = []
  for (let i = 1; i < usableSorted.length; i++) {
    const t0 = Date.parse(usableSorted[i - 1].observation_date)
    const t1 = Date.parse(usableSorted[i].observation_date)
    gaps.push((t1 - t0) / 86400000)
  }
  let irregular = false
  if (gaps.length >= 2) {
    const first = gaps[0]
    irregular = gaps.some((g) => Math.abs(g - first) > 1e-9)
    if (irregular) {
      warnings.push(
        "IRREGULAR_INTERVAL: observation spacing is uneven — not treated as regular consecutive periods",
      )
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    rows: sorted,
    usable_rows: usableSorted,
    irregular_interval: irregular,
    out_of_order: outOfOrder,
  }
}

/**
 * Analyze persistence for one feature.
 * @param {object[]} history
 * @param {string} featureId
 * @param {{ researchPersistenceN?: number|null, asOf?: string }} [options]
 *   researchPersistenceN — optional RESEARCH ONLY; never a default operational N.
 */
export function analyzeFeaturePersistence(history, featureId, options = {}) {
  const validated = validateObservationHistory(history, featureId)
  const reason_codes = []
  const evidence = {
    feature_id: featureId,
    directions: [],
    tightening_or_pressure_streak_tip: null,
  }

  if (!validated.ok) {
    return {
      feature_id: featureId,
      persistence_status: PERSISTENCE_RESULT.NOT_ESTIMABLE,
      persistence_evidence: evidence,
      observation_count: Array.isArray(history) ? history.length : 0,
      valid_observation_count: 0,
      missing_observation_count: 0,
      data_quality_status: "VALIDATION_FAILED",
      parameter_status: PERSISTENCE_PARAMETER_STATUS.NOT_SELECTED,
      reason_codes: [...validated.errors, "HISTORY_VALIDATION_FAILED"],
      warnings: validated.warnings,
      research_only_confirmed: false,
    }
  }

  const rows = validated.rows
  const usable = validated.usable_rows
  const missing = rows.filter((r) => !r.usable).length

  if (rows.some((r) => r.rights === RIGHTS.RIGHTS_FAIL)) {
    reason_codes.push("RIGHTS_FAIL")
    return {
      feature_id: featureId,
      persistence_status: PERSISTENCE_RESULT.DATA_QUALITY_BLOCKED,
      persistence_evidence: evidence,
      observation_count: rows.length,
      valid_observation_count: usable.length,
      missing_observation_count: missing,
      data_quality_status: "RIGHTS_FAIL",
      parameter_status: PERSISTENCE_PARAMETER_STATUS.NOT_SELECTED,
      reason_codes,
      warnings: validated.warnings,
      research_only_confirmed: false,
    }
  }

  if (usable.length === 0) {
    reason_codes.push("NO_USABLE_OBSERVATIONS")
    return {
      feature_id: featureId,
      persistence_status: PERSISTENCE_RESULT.INSUFFICIENT_HISTORY,
      persistence_evidence: evidence,
      observation_count: rows.length,
      valid_observation_count: 0,
      missing_observation_count: missing,
      data_quality_status: missing ? "MISSING_OR_UNUSABLE" : "EMPTY",
      parameter_status: PERSISTENCE_PARAMETER_STATUS.NOT_SELECTED,
      reason_codes,
      warnings: validated.warnings,
      research_only_confirmed: false,
    }
  }

  evidence.directions = usable.map((r) => ({
    observation_date: r.observation_date,
    soft_direction: r.soft_direction,
    value: r.value,
  }))

  // Tip pressure for standards (sign) — descriptive streak count, NOT a threshold decision
  let streak = 0
  for (let i = usable.length - 1; i >= 0; i--) {
    const d = usable[i].soft_direction
    if (d === DIRECTION.TIGHTENING || d === DIRECTION.DECREASING) {
      // DECREASING used for demand weakness; for standards TIGHTENING
      if (
        featureId.includes("STANDARDS") &&
        d === DIRECTION.TIGHTENING
      ) {
        streak += 1
      } else if (featureId.includes("DEMAND") && d === DIRECTION.DECREASING) {
        streak += 1
      } else if (
        (featureId.includes("DELINQUENCY") || featureId.includes("CHARGEOFF")) &&
        i > 0 &&
        usable[i].value > usable[i - 1].value
      ) {
        // realized worsening by pairwise increase — counted below separately
        break
      } else if (featureId.includes("YOY") && d === DIRECTION.DECREASING) {
        streak += 1
      } else {
        break
      }
    } else {
      break
    }
  }
  evidence.descriptive_same_direction_streak_from_tip = streak
  evidence.irregular_interval = validated.irregular_interval

  const n = options.researchPersistenceN
  let parameter_status = PERSISTENCE_PARAMETER_STATUS.NOT_SELECTED
  let persistence_status = PERSISTENCE_RESULT.PARAMETER_NOT_SELECTED
  reason_codes.push("OPERATIONAL_N_NOT_SELECTED")

  if (n != null) {
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1) {
      parameter_status = PERSISTENCE_PARAMETER_STATUS.INVALID
      persistence_status = PERSISTENCE_RESULT.NOT_ESTIMABLE
      reason_codes.push("RESEARCH_N_INVALID")
    } else {
      parameter_status = PERSISTENCE_PARAMETER_STATUS.RESEARCH_OVERRIDE
      reason_codes.push("RESEARCH_N_OVERRIDE_NOT_OPERATIONAL")
      // Research-only comparison — never the default path
      if (streak >= n) {
        persistence_status = PERSISTENCE_RESULT.CONFIRMED
        reason_codes.push("RESEARCH_STREAK_MEETS_N")
      } else {
        persistence_status = PERSISTENCE_RESULT.NOT_CONFIRMED
        reason_codes.push("RESEARCH_STREAK_BELOW_N")
      }
    }
  }

  if (options.asOf && usable.length) {
    const tip = usable[usable.length - 1].observation_date
    if (tip > options.asOf) {
      reason_codes.push("FUTURE_OBSERVATION_VS_AS_OF")
      persistence_status = PERSISTENCE_RESULT.NOT_ESTIMABLE
    }
  }

  const qualityGate = runSoftStateQualityGate(usable)
  return {
    feature_id: featureId,
    persistence_status,
    persistence_evidence: evidence,
    observation_count: rows.length,
    valid_observation_count: usable.length,
    missing_observation_count: missing,
    data_quality_status: qualityGate.primary_block ?? "OK",
    parameter_status,
    reason_codes: [...new Set(reason_codes)],
    warnings: [...validated.warnings, ...(qualityGate.flags ?? [])],
    research_only_confirmed:
      persistence_status === PERSISTENCE_RESULT.CONFIRMED &&
      parameter_status === PERSISTENCE_PARAMETER_STATUS.RESEARCH_OVERRIDE,
  }
}

/**
 * Domain-separated persistence bundle (no averaging across features).
 */
export function analyzeDomainPersistence(historyByFeatureId, options = {}) {
  const ids = Object.keys(historyByFeatureId ?? {})
  const by_feature = {}
  for (const id of ids) {
    by_feature[id] = analyzeFeaturePersistence(
      historyByFeatureId[id],
      id,
      options,
    )
  }

  const statuses = Object.values(by_feature).map((r) => r.persistence_status)
  let aggregate = PERSISTENCE_RESULT.PARAMETER_NOT_SELECTED
  if (statuses.length === 0) aggregate = PERSISTENCE_RESULT.INSUFFICIENT_HISTORY
  else if (statuses.every((s) => s === PERSISTENCE_RESULT.DATA_QUALITY_BLOCKED)) {
    aggregate = PERSISTENCE_RESULT.DATA_QUALITY_BLOCKED
  } else if (statuses.every((s) => s === PERSISTENCE_RESULT.INSUFFICIENT_HISTORY)) {
    aggregate = PERSISTENCE_RESULT.INSUFFICIENT_HISTORY
  } else if (statuses.some((s) => s === PERSISTENCE_RESULT.NOT_ESTIMABLE)) {
    aggregate = PERSISTENCE_RESULT.NOT_ESTIMABLE
  } else if (
    statuses.some((s) => s === PERSISTENCE_RESULT.PARAMETER_NOT_SELECTED)
  ) {
    aggregate = PERSISTENCE_RESULT.PARAMETER_NOT_SELECTED
  }

  return {
    persistence_status: aggregate,
    by_feature,
    parameter_status: PERSISTENCE_PARAMETER_STATUS.NOT_SELECTED,
    note: "No feature averages; operational N not selected; CONFIRMED only via explicit research override",
  }
}

/**
 * Pairwise realized worsening without N (INV-04 support evidence).
 */
export function detectRealizedPairwiseWorsening(history, featureId) {
  const v = validateObservationHistory(history, featureId)
  if (!v.ok || v.usable_rows.length < 2) {
    return {
      worsens: false,
      status: "INSUFFICIENT_HISTORY",
      reason: "need_at_least_two_usable_points",
    }
  }
  const a = v.usable_rows[v.usable_rows.length - 2]
  const b = v.usable_rows[v.usable_rows.length - 1]
  if (b.value > a.value) {
    return {
      worsens: true,
      status: "PAIRWISE_INCREASE",
      from: a.observation_date,
      to: b.observation_date,
      from_value: a.value,
      to_value: b.value,
    }
  }
  if (b.value < a.value) {
    return {
      worsens: false,
      status: "PAIRWISE_DECREASE",
      from: a.observation_date,
      to: b.observation_date,
      from_value: a.value,
      to_value: b.value,
    }
  }
  return {
    worsens: false,
    status: "PAIRWISE_FLAT",
    from: a.observation_date,
    to: b.observation_date,
  }
}

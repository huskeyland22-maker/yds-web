/**
 * Soft State quality gate — Phase A.
 * Reuses CORE §25 status enums; does not invent dates or promote PIT.
 * Does NOT assign Soft State or risk scores.
 */

import {
  AVAILABILITY,
  FRESHNESS,
  QUALITY,
  RIGHTS,
  evaluateFeatureGate,
  normalizeQualityList,
  isKnownEnumValue,
} from "../quality/statusCodes.js"
import { PERSISTENCE_STATUS } from "./stateCodes.js"

/**
 * Evaluate one FeatureObservation for Soft State usability.
 * @param {object} observation
 */
export function evaluateSoftStateFeatureGate(observation) {
  const value = observation?.value
  const availability = observation?.availability
  const releaseDate = observation?.release_date
  const qualityList = normalizeQualityList(observation?.quality)

  // INV-01: NO_DATA / null must not become 0
  if (
    availability === AVAILABILITY.NO_DATA ||
    availability === AVAILABILITY.LEFT_CENSORED
  ) {
    if (value === 0) {
      return {
        usable: false,
        forceValueNull: true,
        reason: "NO_DATA_ZERO_FORBIDDEN",
        inv01_violation: true,
        confidencePenalty: true,
        forbidStrictClaim: true,
      }
    }
  }

  const core = evaluateFeatureGate(observation)

  const nonStrict = qualityList.includes(QUALITY.NON_STRICT_PIT)
  const strict = qualityList.includes(QUALITY.STRICT_PIT)

  // INV-09 / INV-10: never promote NON_STRICT or null release to STRICT
  let forbidStrictClaim = Boolean(core.forbidStrictClaim)
  let pitNote = null
  if (strict && (nonStrict || releaseDate == null)) {
    forbidStrictClaim = true
    pitNote = "STRICT_PIT_CLAIM_REJECTED_NON_STRICT_OR_NULL_RELEASE"
  } else if (strict && releaseDate == null) {
    forbidStrictClaim = true
    pitNote = "STRICT_PIT_REQUIRES_RELEASE_DATE"
  }

  return {
    usable: core.productUsable && !core.excludeFeature,
    excludeFeature: core.excludeFeature,
    forceValueNull: core.forceValueNull,
    reason: pitNote ?? core.reason,
    confidencePenalty: core.confidencePenalty || Boolean(pitNote),
    forbidStrictClaim,
    coverageReduced: Boolean(core.coverageReduced),
    riskAutoDecreaseForbidden: true,
    rights: observation?.rights_status,
    availability,
    freshness: observation?.freshness,
    quality: qualityList,
    release_date: releaseDate === undefined ? null : releaseDate,
    value_preserved:
      value === null || typeof value === "number" ? value : null,
  }
}

/**
 * Aggregate feature gates for Soft State foundation.
 * @param {object[]} observations
 */
export function runSoftStateQualityGate(observations) {
  const list = Array.isArray(observations) ? observations : []
  const perFeature = list.map((obs) => ({
    feature_id: obs?.feature_id ?? null,
    gate: evaluateSoftStateFeatureGate(obs),
  }))

  const flags = []
  let rightsFail = false
  let invalid = false
  let noData = false
  let leftCensored = false
  let partial = false
  let nonStrict = false
  let strictClaimRejected = false
  let unknownFreshness = false
  let releaseNullCount = 0

  for (const row of perFeature) {
    const g = row.gate
    const q = g.quality ?? []
    if (g.rights === RIGHTS.RIGHTS_FAIL) {
      rightsFail = true
      flags.push("RIGHTS_FAIL")
    }
    if (q.includes(QUALITY.INVALID) || g.reason === "INVALID") {
      invalid = true
      flags.push("INVALID")
    }
    if (g.availability === AVAILABILITY.NO_DATA) {
      noData = true
      flags.push("NO_DATA")
    }
    if (g.availability === AVAILABILITY.LEFT_CENSORED) {
      leftCensored = true
      flags.push("LEFT_CENSORED")
    }
    if (g.availability === AVAILABILITY.PARTIAL_COVERAGE || g.coverageReduced) {
      partial = true
      flags.push("PARTIAL_COVERAGE")
    }
    if (q.includes(QUALITY.NON_STRICT_PIT)) {
      nonStrict = true
      flags.push("NON_STRICT_PIT")
    }
    if (g.forbidStrictClaim && q.includes(QUALITY.STRICT_PIT)) {
      strictClaimRejected = true
      flags.push("STRICT_PIT_CLAIM_REJECTED")
    }
    if (g.freshness === FRESHNESS.UNKNOWN_FRESHNESS) {
      unknownFreshness = true
      flags.push("UNKNOWN_FRESHNESS")
    }
    if (g.release_date == null) releaseNullCount += 1
    if (g.inv01_violation) flags.push("NO_DATA_ZERO_FORBIDDEN")
  }

  // Priority summary (informational)
  let primary_block = null
  if (rightsFail) primary_block = "RIGHTS_FAIL"
  else if (invalid) primary_block = "INVALID"
  else if (noData || leftCensored) primary_block = noData ? "NO_DATA" : "LEFT_CENSORED"
  else if (partial) primary_block = "PARTIAL_COVERAGE"
  else if (nonStrict || unknownFreshness || releaseNullCount > 0) {
    primary_block = "PIT_OR_FRESHNESS_LIMIT"
  }

  return {
    per_feature: perFeature,
    flags: [...new Set(flags)],
    primary_block,
    summary: {
      rights_fail: rightsFail,
      invalid,
      no_data: noData,
      left_censored: leftCensored,
      partial_coverage: partial,
      non_strict_pit: nonStrict,
      strict_claim_rejected: strictClaimRejected,
      unknown_freshness: unknownFreshness,
      release_date_null_count: releaseNullCount,
      usable_feature_count: perFeature.filter((r) => r.gate.usable).length,
      total_features: perFeature.length,
    },
    // INV-14: Phase A does not evaluate persistence; missing history ≠ PASS
    persistence_status: PERSISTENCE_STATUS.NOT_ESTIMABLE,
    persistence_note:
      "Phase A foundation: persistence not evaluated; missing history must not be treated as PASS",
    risk_score_adjustment: null,
    notes: [
      "Quality gate does not assign Soft State or risk scores",
      "Conflict flags do not auto-increment any risk score (INV-08)",
      "NON_STRICT_PIT is never treated as STRICT_PIT (INV-09)",
      "null release_date is not invented (INV-10)",
    ],
  }
}

export function isKnownAvailability(v) {
  return isKnownEnumValue(AVAILABILITY, v)
}
export function isKnownFreshness(v) {
  return isKnownEnumValue(FRESHNESS, v)
}
export function isKnownQualityToken(v) {
  return isKnownEnumValue(QUALITY, v)
}
export function isKnownRights(v) {
  return isKnownEnumValue(RIGHTS, v)
}

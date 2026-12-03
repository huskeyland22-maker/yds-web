/**
 * Research_10 §25 status codes — names must match the implementation spec.
 * Different status families stay separate; never collapse into one enum.
 */

export const AVAILABILITY = Object.freeze({
  AVAILABLE: "AVAILABLE",
  NO_DATA: "NO_DATA",
  PARTIAL_COVERAGE: "PARTIAL_COVERAGE",
  LEFT_CENSORED: "LEFT_CENSORED",
})

export const FRESHNESS = Object.freeze({
  FRESH: "FRESH",
  STALE: "STALE",
  RELEASE_DELAYED: "RELEASE_DELAYED",
  UNKNOWN_FRESHNESS: "UNKNOWN_FRESHNESS",
})

export const QUALITY = Object.freeze({
  VALID: "VALID",
  INVALID: "INVALID",
  REVISED: "REVISED",
  NON_STRICT_PIT: "NON_STRICT_PIT",
  STRICT_PIT: "STRICT_PIT",
  UNKNOWN_QUALITY: "UNKNOWN_QUALITY",
})

export const RIGHTS = Object.freeze({
  RIGHTS_PASS: "RIGHTS_PASS",
  RIGHTS_CONDITIONAL: "RIGHTS_CONDITIONAL",
  RIGHTS_UNKNOWN: "RIGHTS_UNKNOWN",
  RIGHTS_FAIL: "RIGHTS_FAIL",
})

export const CROSS_DOMAIN = Object.freeze({
  ALIGNED: "ALIGNED",
  CONFLICT: "CONFLICT",
  MIXED: "MIXED",
  INSUFFICIENT_DATA: "INSUFFICIENT_DATA",
})

export const DOMAIN_STATUS = Object.freeze({
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  NO_DATA: "NO_DATA",
  INSUFFICIENT_DATA: "INSUFFICIENT_DATA",
})

export const VALUE_KIND = Object.freeze({
  RAW: "RAW",
  DERIVED: "DERIVED",
})

/** Explicit uncalibrated markers — not scores. */
export const NOT_CALIBRATED = "NOT_CALIBRATED"

/**
 * Gate priority for product use (spec §3.6). Families stay distinct.
 * Returns a decision object; does not overwrite other status fields.
 */
export function evaluateFeatureGate(observation) {
  const rights = observation?.rights_status
  const availability = observation?.availability
  const qualityList = normalizeQualityList(observation?.quality)
  const freshness = observation?.freshness
  const value = observation?.value

  if (rights === RIGHTS.RIGHTS_FAIL) {
    return {
      productUsable: false,
      excludeFeature: true,
      forceValueNull: true,
      reason: "RIGHTS_FAIL",
      confidencePenalty: true,
    }
  }

  if (qualityList.includes(QUALITY.INVALID)) {
    return {
      productUsable: false,
      excludeFeature: true,
      forceValueNull: false,
      reason: "INVALID",
      confidencePenalty: true,
    }
  }

  if (
    availability === AVAILABILITY.NO_DATA ||
    availability === AVAILABILITY.LEFT_CENSORED
  ) {
    return {
      productUsable: false,
      excludeFeature: true,
      forceValueNull: true,
      reason: availability,
      confidencePenalty: true,
      preserveAvailability: availability,
    }
  }

  if (availability === AVAILABILITY.PARTIAL_COVERAGE) {
    return {
      productUsable: true,
      excludeFeature: false,
      forceValueNull: value == null,
      reason: "PARTIAL_COVERAGE",
      confidencePenalty: true,
      coverageReduced: true,
    }
  }

  const nonStrict = qualityList.includes(QUALITY.NON_STRICT_PIT)
  const strict = qualityList.includes(QUALITY.STRICT_PIT)
  if (nonStrict && strict) {
    return {
      productUsable: true,
      excludeFeature: false,
      forceValueNull: false,
      reason: "PIT_CLAIM_CONFLICT",
      confidencePenalty: true,
      forbidStrictClaim: true,
    }
  }

  if (nonStrict) {
    return {
      productUsable: true,
      excludeFeature: false,
      forceValueNull: false,
      reason: "NON_STRICT_PIT",
      confidencePenalty: false,
      forbidStrictClaim: true,
    }
  }

  if (
    freshness === FRESHNESS.STALE ||
    freshness === FRESHNESS.UNKNOWN_FRESHNESS ||
    freshness === FRESHNESS.RELEASE_DELAYED
  ) {
    return {
      productUsable: true,
      excludeFeature: false,
      forceValueNull: false,
      reason: freshness,
      confidencePenalty: true,
      // Risk must NOT auto-decrease with freshness
      riskAutoDecreaseForbidden: true,
    }
  }

  return {
    productUsable: true,
    excludeFeature: false,
    forceValueNull: false,
    reason: "OK",
    confidencePenalty: false,
  }
}

export function normalizeQualityList(quality) {
  if (quality == null) return []
  if (Array.isArray(quality)) return quality.filter((q) => typeof q === "string")
  if (typeof quality === "string") return [quality]
  return []
}

export function isKnownEnumValue(table, value) {
  return Object.values(table).includes(value)
}

/**
 * Cross-domain relation: never force ALIGNED when either side lacks data.
 */
export function resolveCrossDomainRelation(leftUsable, rightUsable, conflictHint = false) {
  if (!leftUsable || !rightUsable) return CROSS_DOMAIN.INSUFFICIENT_DATA
  if (conflictHint) return CROSS_DOMAIN.CONFLICT
  return CROSS_DOMAIN.MIXED
}

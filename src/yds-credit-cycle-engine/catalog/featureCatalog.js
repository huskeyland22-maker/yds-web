/**
 * CORE Feature Catalog — Research_10 §25.
 * Delinquency / Charge-Off DDP series IDs remain UNKNOWN (no invented IDs).
 */

export const ENGINE_ID = "YDS_CREDIT_CYCLE"
export const SCHEMA_VERSION = "1.0.0"

export const DOMAIN_IDS = Object.freeze({
  CREDIT_SUPPLY: "credit_supply",
  CREDIT_QUANTITY: "credit_quantity",
  CREDIT_DETERIORATION_LOSS: "credit_deterioration_loss",
  FUNDING_LIQUIDITY: "funding_liquidity",
  REAL_ESTATE_CREDIT: "real_estate_credit",
  BANKING_RESILIENCE: "banking_resilience",
})

/** CORE domains active in v1. */
export const CORE_DOMAIN_IDS = Object.freeze([
  DOMAIN_IDS.CREDIT_SUPPLY,
  DOMAIN_IDS.CREDIT_QUANTITY,
  DOMAIN_IDS.CREDIT_DETERIORATION_LOSS,
])

/** Extension slots — inactive until rights/meta clear. */
export const EXTENSION_DOMAIN_IDS = Object.freeze([
  DOMAIN_IDS.FUNDING_LIQUIDITY,
  DOMAIN_IDS.REAL_ESTATE_CREDIT,
  DOMAIN_IDS.BANKING_RESILIENCE,
])

/**
 * @typedef {object} FeatureCatalogEntry
 * @property {string} featureId
 * @property {string} domainId
 * @property {string} displayName
 * @property {string} sourceOwner
 * @property {string} sourceSeriesId
 * @property {"RAW"|"DERIVED"} valueKind
 * @property {string} frequency
 * @property {string} unit
 * @property {string} validationStatus
 * @property {string} rightsStatus
 * @property {string} productStatus
 * @property {string} [historicalStart]
 * @property {string} [sourceReference]
 * @property {boolean} [deprecated]
 */

/** @type {readonly FeatureCatalogEntry[]} */
export const CORE_FEATURES = Object.freeze([
  Object.freeze({
    featureId: "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM",
    domainId: DOMAIN_IDS.CREDIT_SUPPLY,
    displayName: "SLOOS C&I standards net % (L/M)",
    sourceOwner: "Board",
    sourceSeriesId: "SUBLPDCILS_N.Q",
    valueKind: "RAW",
    frequency: "Q",
    unit: "percent_net",
    historicalStart: "1990-06-30",
    validationStatus: "G2A_VALIDATED",
    rightsStatus: "RIGHTS_PASS",
    productStatus: "CORE",
    sourceReference: "https://www.federalreserve.gov/data/sloos.htm",
  }),
  Object.freeze({
    featureId: "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL",
    domainId: DOMAIN_IDS.CREDIT_SUPPLY,
    displayName: "SLOOS C&I standards net % (small)",
    sourceOwner: "Board",
    sourceSeriesId: "SUBLPDCISS_N.Q",
    valueKind: "RAW",
    frequency: "Q",
    unit: "percent_net",
    historicalStart: "1990-06-30",
    validationStatus: "G2A_VALIDATED",
    rightsStatus: "RIGHTS_PASS",
    productStatus: "CORE",
    sourceReference: "https://www.federalreserve.gov/data/sloos.htm",
  }),
  Object.freeze({
    featureId: "CREDIT_SUPPLY_SLOOS_CI_DEMAND_LARGE_MEDIUM",
    domainId: DOMAIN_IDS.CREDIT_SUPPLY,
    displayName: "SLOOS C&I demand net % (L/M)",
    sourceOwner: "Board",
    sourceSeriesId: "SUBLPDCILD_N.Q",
    valueKind: "RAW",
    frequency: "Q",
    unit: "percent_net",
    historicalStart: "1991-12-31",
    validationStatus: "G2A_VALIDATED",
    rightsStatus: "RIGHTS_PASS",
    productStatus: "CORE",
    sourceReference: "https://www.federalreserve.gov/data/sloos.htm",
  }),
  Object.freeze({
    featureId: "CREDIT_SUPPLY_SLOOS_CI_DEMAND_SMALL",
    domainId: DOMAIN_IDS.CREDIT_SUPPLY,
    displayName: "SLOOS C&I demand net % (small)",
    sourceOwner: "Board",
    sourceSeriesId: "SUBLPDCISD_N.Q",
    valueKind: "RAW",
    frequency: "Q",
    unit: "percent_net",
    historicalStart: "1991-12-31",
    validationStatus: "G2A_VALIDATED",
    rightsStatus: "RIGHTS_PASS",
    productStatus: "CORE",
    sourceReference: "https://www.federalreserve.gov/data/sloos.htm",
  }),
  Object.freeze({
    featureId: "CREDIT_QUANTITY_H8_CI_LOANS_SA",
    domainId: DOMAIN_IDS.CREDIT_QUANTITY,
    displayName: "H.8 C&I loans SA level",
    sourceOwner: "Board",
    sourceSeriesId: "B1023NCBA",
    valueKind: "RAW",
    frequency: "W",
    unit: "mil_usd",
    historicalStart: "1973-01-03",
    validationStatus: "G2A_VALIDATED",
    rightsStatus: "RIGHTS_PASS",
    productStatus: "CORE",
    sourceReference: "https://www.federalreserve.gov/releases/h8/",
  }),
  Object.freeze({
    featureId: "CREDIT_QUANTITY_H8_CI_YOY_52W",
    domainId: DOMAIN_IDS.CREDIT_QUANTITY,
    displayName: "H.8 C&I 52w YoY %",
    sourceOwner: "Board",
    sourceSeriesId: "derived:B1023NCBA",
    valueKind: "DERIVED",
    frequency: "W",
    unit: "percent_yoy",
    historicalStart: "UNKNOWN",
    validationStatus: "G2A_VALIDATED",
    rightsStatus: "RIGHTS_PASS",
    productStatus: "CORE",
    sourceReference: "derived from B1023NCBA; requires ≥53 observations",
  }),
  Object.freeze({
    featureId: "CREDIT_REALIZED_CI_DELINQUENCY_SA",
    domainId: DOMAIN_IDS.CREDIT_DETERIORATION_LOSS,
    displayName: "C&I delinquency rate SA",
    sourceOwner: "Board",
    sourceSeriesId: "UNKNOWN",
    valueKind: "RAW",
    frequency: "Q",
    unit: "percent",
    historicalStart: "UNKNOWN",
    validationStatus: "G2A_VALIDATED",
    rightsStatus: "RIGHTS_PASS",
    productStatus: "CORE",
    sourceReference:
      "https://www.federalreserve.gov/releases/chargeoff/delallsa.htm (HTML col CI; DDP series id UNKNOWN)",
  }),
  Object.freeze({
    featureId: "CREDIT_REALIZED_CI_CHARGEOFF_SA",
    domainId: DOMAIN_IDS.CREDIT_DETERIORATION_LOSS,
    displayName: "C&I net charge-off rate SA",
    sourceOwner: "Board",
    sourceSeriesId: "UNKNOWN",
    valueKind: "RAW",
    frequency: "Q",
    unit: "percent",
    historicalStart: "UNKNOWN",
    validationStatus: "G2A_VALIDATED",
    rightsStatus: "RIGHTS_PASS",
    productStatus: "CORE",
    sourceReference:
      "https://www.federalreserve.gov/releases/chargeoff/chgallsa.htm (HTML col CI; DDP series id UNKNOWN)",
  }),
])

const BY_ID = new Map(CORE_FEATURES.map((f) => [f.featureId, f]))

export function getFeatureById(featureId) {
  return BY_ID.get(featureId) ?? null
}

export function listFeatureIds() {
  return CORE_FEATURES.map((f) => f.featureId)
}

export function listFeaturesByDomain(domainId) {
  return CORE_FEATURES.filter((f) => f.domainId === domainId)
}

export function isKnownFeatureId(featureId) {
  return BY_ID.has(featureId)
}

export function assertNoDuplicateFeatureIds(features = CORE_FEATURES) {
  const seen = new Set()
  for (const f of features) {
    if (seen.has(f.featureId)) {
      throw new Error(`Duplicate featureId: ${f.featureId}`)
    }
    seen.add(f.featureId)
  }
  return true
}

/** Reject unknown IDs; does not mutate catalog. */
export function assertKnownFeatureId(featureId) {
  if (!isKnownFeatureId(featureId)) {
    throw new Error(`Unknown featureId: ${featureId}`)
  }
  return getFeatureById(featureId)
}

assertNoDuplicateFeatureIds()

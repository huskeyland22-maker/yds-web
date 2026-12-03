/**
 * Map research short keys ↔ CORE Feature IDs (catalog).
 * Do not invent new Feature IDs.
 */

export const SHORT_TO_FEATURE_ID = Object.freeze({
  STANDARDS_LM: "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM",
  STANDARDS_SMALL: "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL",
  DEMAND_LM: "CREDIT_SUPPLY_SLOOS_CI_DEMAND_LARGE_MEDIUM",
  DEMAND_SMALL: "CREDIT_SUPPLY_SLOOS_CI_DEMAND_SMALL",
  H8_LEVEL: "CREDIT_QUANTITY_H8_CI_LOANS_SA",
  H8_LEVEL_GROWTH: "CREDIT_QUANTITY_H8_CI_LOANS_SA",
  H8_YOY: "CREDIT_QUANTITY_H8_CI_YOY_52W",
  DELINQUENCY: "CREDIT_REALIZED_CI_DELINQUENCY_SA",
  CHARGEOFF: "CREDIT_REALIZED_CI_CHARGEOFF_SA",
})

export const FEATURE_ID_TO_SHORT = Object.freeze(
  Object.fromEntries(
    Object.entries(SHORT_TO_FEATURE_ID).map(([short, id]) => [id, short]),
  ),
)

export function toFeatureId(shortKey) {
  return SHORT_TO_FEATURE_ID[shortKey] ?? null
}

export function toShortKey(featureId) {
  return FEATURE_ID_TO_SHORT[featureId] ?? null
}

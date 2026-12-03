/**
 * Soft State codes — Research_10 §37 / Phase A Foundation.
 * Codes are labels only: no scores, weights, or ordinal risk ranking.
 */

export const SOFT_STATE_SCHEMA_VERSION = "soft-state-foundation-0.1.0"

export const SOFT_STATES = Object.freeze({
  NORMAL: "NORMAL",
  WATCH: "WATCH",
  TIGHTENING_PRESSURE: "TIGHTENING_PRESSURE",
  CREDIT_STRESS: "CREDIT_STRESS",
  CREDIT_DETERIORATION: "CREDIT_DETERIORATION",
  RECOVERY: "RECOVERY",
  INSUFFICIENT_DATA: "INSUFFICIENT_DATA",
})

/** Display copy — not a severity ladder. */
export const SOFT_STATE_DESCRIPTIONS = Object.freeze({
  [SOFT_STATES.NORMAL]:
    "No confirmed persistent supply tightening, clear quantity contraction, or clear realized deterioration (requires sufficient data).",
  [SOFT_STATES.WATCH]:
    "Initial or isolated pressure / anomaly requiring further confirmation.",
  [SOFT_STATES.TIGHTENING_PRESSURE]:
    "Persistent or intensifying supply tightening; realized deterioration may still be unconfirmed.",
  [SOFT_STATES.CREDIT_STRESS]:
    "Credit stress pressure from supply+quantity and/or meaningful realized deterioration.",
  [SOFT_STATES.CREDIT_DETERIORATION]:
    "Confirmed C&I delinquency and/or charge-off deterioration.",
  [SOFT_STATES.RECOVERY]:
    "Easing supply with stabilizing/improving quantity and realized metrics — process state, not NORMAL.",
  [SOFT_STATES.INSUFFICIENT_DATA]:
    "Cannot judge Soft State reliably — not low risk and not NORMAL.",
})

export const STATE_EVALUATION_STATUS = Object.freeze({
  NOT_EVALUATED: "NOT_EVALUATED",
  FOUNDATION_ONLY: "FOUNDATION_ONLY",
})

export const DIRECTION = Object.freeze({
  TIGHTENING: "TIGHTENING",
  EASING: "EASING",
  INCREASING: "INCREASING",
  DECREASING: "DECREASING",
  STABLE: "STABLE",
  MIXED: "MIXED",
  UNKNOWN: "UNKNOWN",
})

export const PERSISTENCE_STATUS = Object.freeze({
  NOT_EVALUATED: "NOT_EVALUATED",
  NOT_ESTIMABLE: "NOT_ESTIMABLE",
})

const SOFT_STATE_SET = new Set(Object.values(SOFT_STATES))

export function isKnownSoftState(code) {
  return typeof code === "string" && SOFT_STATE_SET.has(code)
}

export function assertKnownSoftState(code) {
  if (!isKnownSoftState(code)) {
    throw new Error(`Unknown Soft State code: ${String(code)}`)
  }
  return code
}

export function listSoftStates() {
  return Object.values(SOFT_STATES)
}

export function describeSoftState(code) {
  assertKnownSoftState(code)
  return SOFT_STATE_DESCRIPTIONS[code]
}

/** INSUFFICIENT_DATA must never be treated as NORMAL or LOW risk. */
export function isInsufficientDataState(code) {
  return code === SOFT_STATES.INSUFFICIENT_DATA
}

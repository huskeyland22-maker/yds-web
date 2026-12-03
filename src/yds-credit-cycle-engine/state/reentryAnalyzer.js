/**
 * REENTRY from RECOVERY — Phase C.
 * Non-sequential paths: WATCH / TIGHTENING_PRESSURE / CREDIT_STRESS /
 * CREDIT_DETERIORATION / INSUFFICIENT_DATA.
 * Not a new risk score or weight.
 */

import { DIRECTION, SOFT_STATES } from "./stateCodes.js"
import { detectRealizedPairwiseWorsening } from "./persistenceAnalyzer.js"
import { PERSISTENCE_RESULT } from "./persistenceAnalyzer.js"

export const REENTRY_STATUS = Object.freeze({
  NOT_APPLICABLE: "NOT_APPLICABLE",
  NONE: "NONE",
  CANDIDATE: "CANDIDATE",
  ENTERED: "ENTERED",
  DEFERRED: "DEFERRED",
  BLOCKED_EPHEMERAL: "BLOCKED_EPHEMERAL",
  INSUFFICIENT_DATA: "INSUFFICIENT_DATA",
})

function tipStandards(adapted) {
  const lm = adapted?.domain_inputs?.credit_supply?.standards?.large_medium
  const sm = adapted?.domain_inputs?.credit_supply?.standards?.small
  return { lm, sm }
}

function realizedPair(observation_history = {}) {
  const del = observation_history.CREDIT_REALIZED_CI_DELINQUENCY_SA
  const co = observation_history.CREDIT_REALIZED_CI_CHARGEOFF_SA
  if (!del || !co) {
    return {
      available: false,
      delinquency: null,
      chargeoff: null,
      both_worsen: false,
      conflict: false,
      any_worsen: false,
    }
  }
  const delinquency = detectRealizedPairwiseWorsening(
    del,
    "CREDIT_REALIZED_CI_DELINQUENCY_SA"
  )
  const chargeoff = detectRealizedPairwiseWorsening(
    co,
    "CREDIT_REALIZED_CI_CHARGEOFF_SA"
  )
  const delW = delinquency.worsens === true
  const coW = chargeoff.worsens === true
  const delImprove = delinquency.status === "PAIRWISE_DECREASE"
  const coImprove = chargeoff.status === "PAIRWISE_DECREASE"
  const conflict =
    (delW && coImprove) ||
    (coW && delImprove) ||
    (delW && chargeoff.status === "PAIRWISE_FLAT") ||
    (coW && delinquency.status === "PAIRWISE_FLAT")
  return {
    available: true,
    delinquency,
    chargeoff,
    both_worsen: delW && coW,
    any_worsen: delW || coW,
    conflict,
  }
}

/**
 * @param {object} args
 * @param {object} args.adapted — Soft State adapted input
 * @param {object} [args.observation_history]
 * @param {string|null} args.previous_state
 * @param {boolean} [args.quality_ok]
 * @param {object|null} [args.persistence_by_feature]
 * @param {object|null} [args.conflict_status] — from Phase B if any
 */
export function analyzeReentry({
  adapted,
  observation_history = {},
  previous_state = null,
  quality_ok = true,
  persistence_by_feature = null,
  conflict_status = null,
} = {}) {
  if (previous_state !== SOFT_STATES.RECOVERY) {
    return {
      reentry_status: REENTRY_STATUS.NOT_APPLICABLE,
      target_state: null,
      transition_deferred: false,
      deferred_reason: null,
      reason_codes: ["PREVIOUS_NOT_RECOVERY"],
      evidence: {},
    }
  }

  if (!quality_ok) {
    return {
      reentry_status: REENTRY_STATUS.INSUFFICIENT_DATA,
      target_state: SOFT_STATES.INSUFFICIENT_DATA,
      transition_deferred: false,
      deferred_reason: null,
      reason_codes: ["REENTRY_QUALITY_INSUFFICIENT"],
      evidence: {},
    }
  }

  const { lm, sm } = tipStandards(adapted)
  if (!lm && !sm && !adapted?.domain_inputs?.credit_quantity) {
    return {
      reentry_status: REENTRY_STATUS.INSUFFICIENT_DATA,
      target_state: SOFT_STATES.INSUFFICIENT_DATA,
      transition_deferred: false,
      deferred_reason: null,
      reason_codes: ["REENTRY_HISTORY_OR_INPUT_MISSING"],
      evidence: {},
    }
  }

  const realized = realizedPair(observation_history)
  const lmD = lm?.soft_direction ?? DIRECTION.UNKNOWN
  const smD = sm?.soft_direction ?? DIRECTION.UNKNOWN
  const tightening =
    lmD === DIRECTION.TIGHTENING || smD === DIRECTION.TIGHTENING
  const yoy = adapted?.domain_inputs?.credit_quantity?.yoy_52w?.soft_direction
  const supplyQuantityConflict =
    (tightening && yoy === DIRECTION.INCREASING) ||
    ((!tightening && (lmD === DIRECTION.EASING || smD === DIRECTION.EASING)) &&
      yoy === DIRECTION.DECREASING)

  const reason_codes = []
  const evidence = {
    standards_large_medium: lmD,
    standards_small: smD,
    quantity_yoy: yoy ?? null,
    realized,
    supply_quantity_conflict: supplyQuantityConflict,
    conflict_status,
  }

  // Realized deterioration independent of supply (INV / Phase C)
  if (realized.available && realized.both_worsen) {
    reason_codes.push("REENTRY_REALIZED_BOTH_WORSEN")
    return {
      reentry_status: REENTRY_STATUS.ENTERED,
      target_state: SOFT_STATES.CREDIT_DETERIORATION,
      transition_deferred: false,
      deferred_reason: null,
      reason_codes,
      evidence,
    }
  }

  if (realized.available && realized.conflict) {
    reason_codes.push("REENTRY_DELINQUENCY_CHARGEOFF_CONFLICT")
    return {
      reentry_status: REENTRY_STATUS.DEFERRED,
      target_state: SOFT_STATES.RECOVERY,
      transition_deferred: true,
      deferred_reason: "DELINQUENCY_CHARGEOFF_CONFLICT",
      reason_codes,
      evidence,
      hold_recovery: true,
    }
  }

  if (!realized.available) {
    reason_codes.push("REENTRY_REALIZED_HISTORY_MISSING")
  }

  if (supplyQuantityConflict) {
    reason_codes.push("REENTRY_SUPPLY_QUANTITY_CONFLICT")
    return {
      reentry_status: REENTRY_STATUS.DEFERRED,
      target_state: SOFT_STATES.RECOVERY,
      transition_deferred: true,
      deferred_reason: "SUPPLY_QUANTITY_CONFLICT",
      conflict_preserved: {
        type: "SUPPLY_QUANTITY",
        additive_risk: false,
      },
      reason_codes,
      evidence,
      hold_recovery: true,
    }
  }

  if (tightening) {
    // Persistence of tightening required before TIGHTENING_PRESSURE
    const lmP =
      persistence_by_feature?.CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM
    const smP =
      persistence_by_feature?.CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL
    const persistenceConfirmed =
      lmP?.persistence_status === PERSISTENCE_RESULT.CONFIRMED ||
      smP?.persistence_status === PERSISTENCE_RESULT.CONFIRMED

    if (!persistenceConfirmed) {
      // Single tip re-tightening → WATCH candidate, not auto TIGHTENING_PRESSURE
      reason_codes.push("REENTRY_SUPPLY_RETIGHTEN_WATCH")
      reason_codes.push("TIGHTENING_PRESSURE_REQUIRES_PERSISTENCE")
      return {
        reentry_status: REENTRY_STATUS.ENTERED,
        target_state: SOFT_STATES.WATCH,
        transition_deferred: false,
        deferred_reason: null,
        reason_codes,
        evidence,
        notes: [
          "Ephemeral single-period reverse does not auto-confirm TIGHTENING_PRESSURE",
        ],
      }
    }

    reason_codes.push("REENTRY_SUPPLY_RETIGHTEN_PERSISTENT")
    return {
      reentry_status: REENTRY_STATUS.ENTERED,
      target_state: SOFT_STATES.TIGHTENING_PRESSURE,
      transition_deferred: false,
      deferred_reason: null,
      reason_codes,
      evidence,
    }
  }

  // No reentry signal — remain in RECOVERY
  reason_codes.push("NO_REENTRY_SIGNAL")
  return {
    reentry_status: REENTRY_STATUS.NONE,
    target_state: SOFT_STATES.RECOVERY,
    transition_deferred: false,
    deferred_reason: null,
    reason_codes,
    evidence,
  }
}

/**
 * RECOVERY / RECOVERY→NORMAL analysis — Phase C.
 * Multi-domain evidence required. No operational N; NORMAL never auto-confirmed.
 */

import { DIRECTION, SOFT_STATES } from "./stateCodes.js"
import {
  PERSISTENCE_RESULT,
  detectRealizedPairwiseWorsening,
} from "./persistenceAnalyzer.js"

export const RECOVERY_STATUS = Object.freeze({
  NOT_APPLICABLE: "NOT_APPLICABLE",
  CANDIDATE: "CANDIDATE",
  ENTERED: "ENTERED",
  HELD: "HELD",
  BLOCKED: "BLOCKED",
  DEFERRED: "DEFERRED",
  INSUFFICIENT_DATA: "INSUFFICIENT_DATA",
  NOT_ESTIMABLE: "NOT_ESTIMABLE",
})

export const NORMALIZATION_STATUS = Object.freeze({
  NOT_APPLICABLE: "NOT_APPLICABLE",
  BLOCKED: "BLOCKED",
  DEFERRED_PARAMETER_NOT_SELECTED: "DEFERRED_PARAMETER_NOT_SELECTED",
  DEFERRED_INSUFFICIENT_EVIDENCE: "DEFERRED_INSUFFICIENT_EVIDENCE",
  RESEARCH_ONLY_ELIGIBLE: "RESEARCH_ONLY_ELIGIBLE",
})

function tipStandards(adapted) {
  const lm = adapted?.domain_inputs?.credit_supply?.standards?.large_medium
  const sm = adapted?.domain_inputs?.credit_supply?.standards?.small
  return { lm, sm }
}

function assessSupplyLeg(adapted) {
  const { lm, sm } = tipStandards(adapted)
  const reasons = []
  const lmObs = lm?.observation != null
  const smObs = sm?.observation != null
  if (!lmObs && !smObs) {
    return {
      available: false,
      easing: false,
      tightening: false,
      status: "MISSING",
      reasons: ["SUPPLY_STANDARDS_MISSING"],
    }
  }
  const lmD = lmObs ? (lm?.soft_direction ?? DIRECTION.UNKNOWN) : DIRECTION.UNKNOWN
  const smD = smObs ? (sm?.soft_direction ?? DIRECTION.UNKNOWN) : DIRECTION.UNKNOWN
  const easing =
    lmD === DIRECTION.EASING || smD === DIRECTION.EASING
  const tightening =
    lmD === DIRECTION.TIGHTENING || smD === DIRECTION.TIGHTENING
  if (easing) reasons.push("SUPPLY_STANDARDS_EASING_OBSERVED")
  if (tightening) reasons.push("SUPPLY_STANDARDS_TIGHTENING_OBSERVED")
  if (!easing && !tightening) reasons.push("SUPPLY_STANDARDS_NOT_EASING")
  return {
    available: true,
    easing,
    tightening,
    status: easing && !tightening ? "EASING" : tightening ? "MIXED_OR_TIGHT" : "NEUTRAL",
    large_medium_direction: lmD,
    small_direction: smD,
    reasons,
  }
}

function assessQuantityLeg(adapted) {
  const yoy = adapted?.domain_inputs?.credit_quantity?.yoy_52w
  const level = adapted?.domain_inputs?.credit_quantity?.level
  const reasons = []
  const yoyObs = yoy?.observation != null
  const levelObs = level?.observation != null
  if (!yoyObs && !levelObs) {
    return {
      available: false,
      stable_or_recovering: false,
      status: "MISSING",
      reasons: ["QUANTITY_MISSING"],
    }
  }
  const d = yoyObs ? (yoy?.soft_direction ?? DIRECTION.UNKNOWN) : DIRECTION.UNKNOWN
  // Stable (0 yoy) or increasing — recovery/support leg; missing ≠ stable
  const stable_or_recovering =
    d === DIRECTION.INCREASING || d === DIRECTION.STABLE
  if (d === DIRECTION.INCREASING) reasons.push("QUANTITY_YOY_INCREASING")
  else if (d === DIRECTION.STABLE) reasons.push("QUANTITY_YOY_STABLE")
  else if (d === DIRECTION.DECREASING) reasons.push("QUANTITY_YOY_DECREASING")
  else reasons.push("QUANTITY_YOY_UNKNOWN")
  return {
    available: true,
    stable_or_recovering,
    status: stable_or_recovering
      ? "STABLE_OR_RECOVERING"
      : d === DIRECTION.DECREASING
        ? "WEAKENING"
        : "UNKNOWN",
    yoy_direction: d,
    reasons,
  }
}

function assessRealizedLeg(observationHistory = {}) {
  const del = observationHistory.CREDIT_REALIZED_CI_DELINQUENCY_SA
  const co = observationHistory.CREDIT_REALIZED_CI_CHARGEOFF_SA
  const reasons = []

  if (!del || !co) {
    return {
      available: false,
      stable_or_improving: false,
      worsening: false,
      conflict: false,
      status: "MISSING",
      delinquency: null,
      chargeoff: null,
      reasons: [
        !del ? "DELINQUENCY_HISTORY_MISSING" : null,
        !co ? "CHARGEOFF_HISTORY_MISSING" : null,
      ].filter(Boolean),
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
  // For realized rates: PAIRWISE_DECREASE = improving, FLAT = stable, INCREASE = worsening
  const delImprove = delinquency.status === "PAIRWISE_DECREASE"
  const coImprove = chargeoff.status === "PAIRWISE_DECREASE"
  const delFlat = delinquency.status === "PAIRWISE_FLAT"
  const coFlat = chargeoff.status === "PAIRWISE_FLAT"
  const delOk = delImprove || delFlat
  const coOk = coImprove || coFlat

  // Conflict: one improves while the other worsens (never averaged)
  const conflictLoose =
    (delW && coImprove) ||
    (coW && delImprove) ||
    (delW && coFlat) ||
    (coW && delFlat)

  const worsening = delW || coW
  const bothStableOrImprove = delOk && coOk && !delW && !coW
  const bothImprove = delImprove && coImprove

  if (delW) reasons.push("DELINQUENCY_WORSENING")
  if (coW) reasons.push("CHARGEOFF_WORSENING")
  if (delImprove) reasons.push("DELINQUENCY_IMPROVING")
  if (coImprove) reasons.push("CHARGEOFF_IMPROVING")
  if (conflictLoose) reasons.push("DELINQUENCY_CHARGEOFF_CONFLICT")
  if (bothStableOrImprove) reasons.push("REALIZED_STABLE_OR_IMPROVING")
  if (
    delinquency.status === "INSUFFICIENT_PAIR" ||
    chargeoff.status === "INSUFFICIENT_PAIR"
  ) {
    reasons.push("REALIZED_INSUFFICIENT_PAIR")
  }

  return {
    available: true,
    stable_or_improving: bothStableOrImprove,
    both_improving: bothImprove,
    worsening,
    conflict: conflictLoose,
    status: conflictLoose
      ? "CONFLICT"
      : worsening
        ? "WORSENING"
        : bothStableOrImprove
          ? "STABLE_OR_IMPROVING"
          : "NOT_ESTIMABLE",
    delinquency,
    chargeoff,
    reasons,
  }
}

/**
 * Analyze multi-domain RECOVERY candidacy.
 * Does not invent N or declare NORMAL.
 */
export function analyzeRecoveryCandidate({
  adapted,
  observation_history = {},
  previous_state = null,
  quality_ok = true,
  persistence_status = null,
} = {}) {
  const supply = assessSupplyLeg(adapted)
  const quantity = assessQuantityLeg(adapted)
  const realized = assessRealizedLeg(observation_history)
  const evidence = { supply, quantity, realized }
  const reason_codes = [
    ...supply.reasons,
    ...quantity.reasons,
    ...realized.reasons,
  ]

  const elevatedPrior = new Set([
    SOFT_STATES.WATCH,
    SOFT_STATES.TIGHTENING_PRESSURE,
    SOFT_STATES.CREDIT_STRESS,
    SOFT_STATES.CREDIT_DETERIORATION,
    SOFT_STATES.RECOVERY,
  ])

  if (!quality_ok) {
    return {
      recovery_status: RECOVERY_STATUS.INSUFFICIENT_DATA,
      eligible_for_recovery_entry: false,
      eligible_for_normal: false,
      normalization_status: NORMALIZATION_STATUS.NOT_APPLICABLE,
      transition_deferred: true,
      deferred_reason: "DATA_QUALITY_BLOCKS_RECOVERY",
      domain_legs: {
        supply: supply.status,
        quantity: quantity.status,
        realized: realized.status,
      },
      multi_domain_ok: false,
      evidence,
      reason_codes: [...reason_codes, "QUALITY_GATE_FAILED"],
    }
  }

  if (!supply.available || !quantity.available || !realized.available) {
    return {
      recovery_status: RECOVERY_STATUS.INSUFFICIENT_DATA,
      eligible_for_recovery_entry: false,
      eligible_for_normal: false,
      normalization_status: NORMALIZATION_STATUS.NOT_APPLICABLE,
      transition_deferred: true,
      deferred_reason: "RECOVERY_DOMAIN_DATA_MISSING",
      domain_legs: {
        supply: supply.status,
        quantity: quantity.status,
        realized: realized.status,
      },
      multi_domain_ok: false,
      evidence,
      reason_codes,
    }
  }

  if (realized.conflict) {
    return {
      recovery_status: RECOVERY_STATUS.DEFERRED,
      eligible_for_recovery_entry: false,
      eligible_for_normal: false,
      normalization_status: NORMALIZATION_STATUS.DEFERRED_INSUFFICIENT_EVIDENCE,
      transition_deferred: true,
      deferred_reason: "DELINQUENCY_CHARGEOFF_CONFLICT",
      domain_legs: {
        supply: supply.status,
        quantity: quantity.status,
        realized: realized.status,
      },
      multi_domain_ok: false,
      conflict_blocks_recovery: true,
      evidence,
      reason_codes,
    }
  }

  if (realized.worsening) {
    return {
      recovery_status: RECOVERY_STATUS.BLOCKED,
      eligible_for_recovery_entry: false,
      eligible_for_normal: false,
      normalization_status: NORMALIZATION_STATUS.BLOCKED,
      transition_deferred: false,
      deferred_reason: null,
      domain_legs: {
        supply: supply.status,
        quantity: quantity.status,
        realized: realized.status,
      },
      multi_domain_ok: false,
      block_reason: "REALIZED_WORSENING_BLOCKS_RECOVERY",
      evidence,
      reason_codes: [...reason_codes, "REALIZED_WORSENING_BLOCKS_RECOVERY"],
    }
  }

  // Single-domain prohibitions
  const supplyOnly =
    supply.easing && !quantity.stable_or_recovering && !realized.stable_or_improving
  const quantityOnly =
    quantity.stable_or_recovering && !supply.easing && !realized.stable_or_improving
  const realizedOnly =
    realized.stable_or_improving && !supply.easing && !quantity.stable_or_recovering

  if (supplyOnly || quantityOnly || realizedOnly) {
    return {
      recovery_status: RECOVERY_STATUS.BLOCKED,
      eligible_for_recovery_entry: false,
      eligible_for_normal: false,
      normalization_status: NORMALIZATION_STATUS.BLOCKED,
      transition_deferred: false,
      deferred_reason: null,
      domain_legs: {
        supply: supply.status,
        quantity: quantity.status,
        realized: realized.status,
      },
      multi_domain_ok: false,
      block_reason: supplyOnly
        ? "SUPPLY_ONLY_RECOVERY_FORBIDDEN"
        : quantityOnly
          ? "QUANTITY_ONLY_RECOVERY_FORBIDDEN"
          : "REALIZED_ONLY_RECOVERY_FORBIDDEN",
      evidence,
      reason_codes: [
        ...reason_codes,
        "SINGLE_DOMAIN_RECOVERY_FORBIDDEN",
      ],
    }
  }

  const multi_domain_ok =
    supply.easing &&
    !supply.tightening &&
    quantity.stable_or_recovering &&
    realized.stable_or_improving

  if (!multi_domain_ok) {
    return {
      recovery_status: RECOVERY_STATUS.BLOCKED,
      eligible_for_recovery_entry: false,
      eligible_for_normal: false,
      normalization_status: NORMALIZATION_STATUS.NOT_APPLICABLE,
      transition_deferred: false,
      deferred_reason: null,
      domain_legs: {
        supply: supply.status,
        quantity: quantity.status,
        realized: realized.status,
      },
      multi_domain_ok: false,
      block_reason: "MULTI_DOMAIN_RECOVERY_NOT_MET",
      evidence,
      reason_codes,
    }
  }

  // Multi-domain candidate met
  const canEnter =
    previous_state == null ||
    elevatedPrior.has(previous_state) ||
    previous_state === SOFT_STATES.RECOVERY

  // NORMAL path: only from RECOVERY, never auto without N
  let normalization_status = NORMALIZATION_STATUS.NOT_APPLICABLE
  let eligible_for_normal = false
  if (previous_state === SOFT_STATES.RECOVERY && multi_domain_ok) {
    eligible_for_normal = false // never auto
    const nUnset =
      persistence_status == null ||
      persistence_status === PERSISTENCE_RESULT.PARAMETER_NOT_SELECTED
    normalization_status = nUnset
      ? NORMALIZATION_STATUS.DEFERRED_PARAMETER_NOT_SELECTED
      : NORMALIZATION_STATUS.DEFERRED_PARAMETER_NOT_SELECTED
    // Even research N does not auto-confirm operational NORMAL in Phase C
    reason_codes.push("NORMAL_REQUIRES_SELECTED_N_AND_MULTI_DOMAIN_PERSISTENCE")
    reason_codes.push("PARAMETER_NOT_SELECTED_BLOCKS_NORMAL")
  }

  if (previous_state === SOFT_STATES.NORMAL) {
    return {
      recovery_status: RECOVERY_STATUS.NOT_APPLICABLE,
      eligible_for_recovery_entry: false,
      eligible_for_normal: false,
      normalization_status: NORMALIZATION_STATUS.NOT_APPLICABLE,
      transition_deferred: false,
      deferred_reason: null,
      domain_legs: {
        supply: supply.status,
        quantity: quantity.status,
        realized: realized.status,
      },
      multi_domain_ok: true,
      evidence,
      reason_codes: [...reason_codes, "ALREADY_NORMAL_CONTEXT"],
    }
  }

  // Arbitrary NORMAL without prior RECOVERY forbidden
  if (
    previous_state !== SOFT_STATES.RECOVERY &&
    previous_state !== null &&
    !elevatedPrior.has(previous_state)
  ) {
    reason_codes.push("NO_ELEVATED_PRIOR_FOR_RECOVERY")
  }

  return {
    recovery_status: canEnter
      ? previous_state === SOFT_STATES.RECOVERY
        ? RECOVERY_STATUS.HELD
        : RECOVERY_STATUS.CANDIDATE
      : RECOVERY_STATUS.BLOCKED,
    eligible_for_recovery_entry:
      canEnter && previous_state !== SOFT_STATES.RECOVERY,
    eligible_for_normal: false,
    normalization_status:
      previous_state === SOFT_STATES.RECOVERY
        ? NORMALIZATION_STATUS.DEFERRED_PARAMETER_NOT_SELECTED
        : normalization_status,
    transition_deferred:
      previous_state === SOFT_STATES.RECOVERY /* NORMAL deferred */,
    deferred_reason:
      previous_state === SOFT_STATES.RECOVERY
        ? "PARAMETER_NOT_SELECTED"
        : null,
    domain_legs: {
      supply: supply.status,
      quantity: quantity.status,
      realized: realized.status,
    },
    multi_domain_ok: true,
    evidence,
    reason_codes,
  }
}

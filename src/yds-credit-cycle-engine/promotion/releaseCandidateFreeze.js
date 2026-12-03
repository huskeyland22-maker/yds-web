/**
 * CORE Release Candidate freeze — Task 225.
 * Freezes operational baseline for RC readiness. Does NOT mutate product snapshot.
 * Free-data-first: no paid-data purchase path required for RC posture.
 */

import { PRODUCT_BASELINE_FREEZE, getResearchBaselineFreeze } from "./researchBaselineFreeze.js"

export const RC_FREEZE_SCHEMA = "core_release_candidate_freeze-1.0.0"

export const RC_STATUS = "RELEASE_CANDIDATE_PREP" // not product promotion READY

/** Immutable tip expected by RC regression. */
export const RC_TIP_REGRESSION = Object.freeze({
  R_core: 60,
  DS: 64,
  DQ: 23,
  DR: 93,
})

export const RC_CHANGE_FREEZE = Object.freeze([
  "CORE official formula",
  "Equal Domain weights",
  "Current DS/DQ/DR tip scores",
  "R_core 60",
  "Board history original FULL series",
  "PANIC V2 formula and three inputs (VIX, Fear&Greed, Put/Call)",
  "DBB buy execution logic",
  "Home integration structure",
  "into_r_core_policy BOARD_CORE8_ONLY",
  "FDIC/Treasury/SEC/SOFR/ON RRP into_r_core=false",
  "calibration_status NOT_CALIBRATED until gates PASS",
  "pit_class NON_STRICT_PIT until STRICT evidence",
  "product_promotion NOT_READY until validator READY + approval",
])

export const FREE_DATA_FIRST_POLICY = Object.freeze({
  order: [
    "Government / public free data",
    "Official free API / open statistics",
    "Official free substitute indicators",
    "Combinations of free indicators (alternate analysis — not identical metrics)",
    "Paid data only after free alternatives exhausted and documented",
  ],
  commercial_rights_separate_from_public_access: true,
  do_not_auto_recommend_purchase: true,
})

/**
 * Validate live core_risk tip against RC freeze without writing files.
 * @param {object|null} coreRisk
 */
export function validateRcTipFreeze(coreRisk) {
  const errors = []
  if (!coreRisk) {
    return { ok: false, errors: ["core_risk_missing"], tip: null }
  }
  const ds = coreRisk.domain_scores?.supply
  const dq = coreRisk.domain_scores?.quantity
  const dr = coreRisk.domain_scores?.realized
  const tip = {
    R_core: coreRisk.R_core,
    DS: ds,
    DQ: dq,
    DR: dr,
    calibration_status: coreRisk.calibration_status,
    pit_class: coreRisk.pit_class,
  }
  if (tip.R_core !== RC_TIP_REGRESSION.R_core) errors.push(`R_core=${tip.R_core}≠60`)
  if (tip.DS !== RC_TIP_REGRESSION.DS) errors.push(`DS=${tip.DS}≠64`)
  if (tip.DQ !== RC_TIP_REGRESSION.DQ) errors.push(`DQ=${tip.DQ}≠23`)
  if (tip.DR !== RC_TIP_REGRESSION.DR) errors.push(`DR=${tip.DR}≠93`)
  if (tip.calibration_status !== "NOT_CALIBRATED") {
    errors.push(`calibration_status=${tip.calibration_status}`)
  }
  if (tip.pit_class !== "NON_STRICT_PIT") errors.push(`pit_class=${tip.pit_class}`)
  const equal =
    tip.DS != null &&
    tip.DQ != null &&
    tip.DR != null &&
    Math.round((Number(tip.DS) + Number(tip.DQ) + Number(tip.DR)) / 3) === Number(tip.R_core)
  if (!equal) errors.push("Equal Domain repro failed")
  return { ok: errors.length === 0, errors, tip }
}

export function getReleaseCandidateFreeze() {
  const research = getResearchBaselineFreeze()
  return {
    schema_version: RC_FREEZE_SCHEMA,
    task: 225,
    rc_status: RC_STATUS,
    product_promotion: "NOT_READY",
    note:
      "Release Candidate PREP — not official product promotion. Free-data-first; no paid purchase mandated.",
    tip_regression: RC_TIP_REGRESSION,
    product_baseline: PRODUCT_BASELINE_FREEZE,
    research_optimal_candidate: research.optimal_candidate,
    change_freeze: RC_CHANGE_FREEZE,
    free_data_first: FREE_DATA_FIRST_POLICY,
    into_product: false,
  }
}

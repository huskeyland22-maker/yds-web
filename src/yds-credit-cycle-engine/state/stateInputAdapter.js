/**
 * Soft State input adapter — Phase A.
 * Maps CORE §25 engine output (and optional extras) into Soft State foundation input.
 * Does not run Soft State transitions or invent release dates.
 */

import { getFeatureById, isKnownFeatureId, DOMAIN_IDS } from "../catalog/featureCatalog.js"
import { DIRECTION, PERSISTENCE_STATUS } from "./stateCodes.js"
import { runSoftStateQualityGate } from "./stateQualityGate.js"

const SUPPLY_STANDARDS = Object.freeze([
  "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM",
  "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL",
])
const SUPPLY_DEMAND = Object.freeze([
  "CREDIT_SUPPLY_SLOOS_CI_DEMAND_LARGE_MEDIUM",
  "CREDIT_SUPPLY_SLOOS_CI_DEMAND_SMALL",
])
const QUANTITY_IDS = Object.freeze([
  "CREDIT_QUANTITY_H8_CI_LOANS_SA",
  "CREDIT_QUANTITY_H8_CI_YOY_52W",
])
const REALIZED_IDS = Object.freeze([
  "CREDIT_REALIZED_CI_DELINQUENCY_SA",
  "CREDIT_REALIZED_CI_CHARGEOFF_SA",
])

function cloneObs(obs) {
  if (obs == null || typeof obs !== "object") return obs
  return {
    ...obs,
    quality: Array.isArray(obs.quality) ? [...obs.quality] : obs.quality,
  }
}

/**
 * Tip-only directional hint — NOT a Soft State decision and NOT a score.
 * Level series without history → UNKNOWN (no invented thresholds).
 */
export function interpretFeatureDirection(featureId, observation) {
  if (!featureId || !isKnownFeatureId(featureId)) {
    return { direction: DIRECTION.UNKNOWN, basis: "unknown_feature" }
  }
  const value = observation?.value
  if (value == null || typeof value !== "number" || !Number.isFinite(value)) {
    return { direction: DIRECTION.UNKNOWN, basis: "null_or_non_numeric_value" }
  }

  if (SUPPLY_STANDARDS.includes(featureId)) {
    if (value > 0) return { direction: DIRECTION.TIGHTENING, basis: "standards_net_pct_sign" }
    if (value < 0) return { direction: DIRECTION.EASING, basis: "standards_net_pct_sign" }
    return { direction: DIRECTION.STABLE, basis: "standards_net_pct_zero" }
  }

  if (SUPPLY_DEMAND.includes(featureId)) {
    if (value > 0) return { direction: DIRECTION.INCREASING, basis: "demand_net_pct_sign" }
    if (value < 0) return { direction: DIRECTION.DECREASING, basis: "demand_net_pct_sign" }
    return { direction: DIRECTION.STABLE, basis: "demand_net_pct_zero" }
  }

  if (featureId === "CREDIT_QUANTITY_H8_CI_YOY_52W") {
    if (value > 0) return { direction: DIRECTION.INCREASING, basis: "h8_yoy_sign" }
    if (value < 0) return { direction: DIRECTION.DECREASING, basis: "h8_yoy_sign" }
    return { direction: DIRECTION.STABLE, basis: "h8_yoy_zero" }
  }

  if (featureId === "CREDIT_QUANTITY_H8_CI_LOANS_SA") {
    return {
      direction: DIRECTION.UNKNOWN,
      basis: "h8_level_requires_history_for_change_direction",
    }
  }

  if (REALIZED_IDS.includes(featureId)) {
    return {
      direction: DIRECTION.UNKNOWN,
      basis: "realized_level_requires_history_for_change_direction",
    }
  }

  return { direction: DIRECTION.UNKNOWN, basis: "no_rule" }
}

function pickFeatures(observations, ids) {
  const byId = new Map()
  for (const obs of observations) {
    if (obs?.feature_id && ids.includes(obs.feature_id)) {
      byId.set(obs.feature_id, cloneObs(obs))
    }
  }
  return ids.map((id) => {
    const obs = byId.get(id) ?? null
    const dir = interpretFeatureDirection(id, obs)
    return {
      feature_id: id,
      observation: obs,
      soft_direction: dir.direction,
      soft_direction_basis: dir.basis,
      catalog_domain: getFeatureById(id)?.domainId ?? null,
    }
  })
}

/**
 * @param {object} coreOutput — output from runIntegratedCreditCycle / buildUncalibratedOutput
 * @param {object} [extras]
 */
export function adaptCoreOutputToSoftStateInput(coreOutput, extras = {}) {
  if (coreOutput == null || typeof coreOutput !== "object" || Array.isArray(coreOutput)) {
    throw new Error("adaptCoreOutputToSoftStateInput: coreOutput must be an object")
  }

  const featureObservations = Array.isArray(coreOutput.feature_observations)
    ? coreOutput.feature_observations.map(cloneObs)
    : []

  const domain_inputs = {
    credit_supply: {
      domain_id: DOMAIN_IDS.CREDIT_SUPPLY,
      standards: {
        large_medium: pickFeatures(featureObservations, [
          "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM",
        ])[0],
        small: pickFeatures(featureObservations, [
          "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL",
        ])[0],
      },
      demand: {
        large_medium: pickFeatures(featureObservations, [
          "CREDIT_SUPPLY_SLOOS_CI_DEMAND_LARGE_MEDIUM",
        ])[0],
        small: pickFeatures(featureObservations, [
          "CREDIT_SUPPLY_SLOOS_CI_DEMAND_SMALL",
        ])[0],
      },
      note: "Standards and Demand kept separate; L/M and Small not averaged",
    },
    credit_quantity: {
      domain_id: DOMAIN_IDS.CREDIT_QUANTITY,
      level: pickFeatures(featureObservations, ["CREDIT_QUANTITY_H8_CI_LOANS_SA"])[0],
      yoy_52w: pickFeatures(featureObservations, ["CREDIT_QUANTITY_H8_CI_YOY_52W"])[0],
      note: "H.8 level and YoY kept separate; level change direction UNKNOWN without history",
    },
    realized_deterioration: {
      domain_id: DOMAIN_IDS.CREDIT_DETERIORATION_LOSS,
      delinquency: pickFeatures(featureObservations, [
        "CREDIT_REALIZED_CI_DELINQUENCY_SA",
      ])[0],
      chargeoff: pickFeatures(featureObservations, [
        "CREDIT_REALIZED_CI_CHARGEOFF_SA",
      ])[0],
      note: "Delinquency and Charge-Off never averaged",
    },
  }

  const quality_gate = runSoftStateQualityGate(featureObservations)

  // INV-11: keep last_known distinct; never copy into current Soft State evaluation
  const last_known_state =
    extras.last_known_state === undefined ? null : extras.last_known_state
  const last_known_state_as_of =
    extras.last_known_state_as_of === undefined
      ? null
      : extras.last_known_state_as_of

  return {
    as_of: coreOutput.as_of ?? null,
    feature_observations: featureObservations,
    domain_results: Array.isArray(coreOutput.domain_results)
      ? coreOutput.domain_results.map((d) => ({ ...d }))
      : [],
    domain_inputs,
    coverage: coreOutput.coverage ?? null,
    confidence: coreOutput.confidence
      ? { ...coreOutput.confidence, risk_coupled: false }
      : null,
    conflict_status: coreOutput.conflict_status ?? null,
    flags: Array.isArray(coreOutput.flags)
      ? [...coreOutput.flags]
      : Array.isArray(coreOutput.data_quality_flags)
        ? [...coreOutput.data_quality_flags]
        : [],
    data_quality_flags: Array.isArray(coreOutput.data_quality_flags)
      ? [...coreOutput.data_quality_flags]
      : [],
    rationale: Array.isArray(coreOutput.rationale) ? [...coreOutput.rationale] : [],
    unavailable_domains: Array.isArray(coreOutput.unavailable_domains)
      ? [...coreOutput.unavailable_domains]
      : [],
    overall_credit_risk: coreOutput.overall_credit_risk
      ? { ...coreOutput.overall_credit_risk }
      : null,
    credit_cycle_regime: coreOutput.credit_cycle_regime ?? null,
    quality_gate,
    persistence_status: PERSISTENCE_STATUS.NOT_ESTIMABLE,
    previous_state:
      extras.previous_state === undefined ? null : extras.previous_state,
    last_known_state,
    last_known_state_as_of,
    special_events: Array.isArray(extras.special_events)
      ? [...extras.special_events]
      : [],
    core_signal_direction_note:
      "CORE domain_results.signal_direction is null; soft_direction is Adapter-local and is not a Soft State verdict",
  }
}

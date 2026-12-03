/**
 * 75–79 — CORE Risk + Soft State integrated analysis (no score merge).
 */

import { analyzeRiskTrend } from "../analysis/trendDetect.js"
import { analyzeDomainInteraction } from "../analysis/domainInteraction.js"
import { mapRegimeCandidate } from "../analysis/regimeCandidate.js"
import { buildSoftStateCoreParallelView } from "../analysis/softStateCoreBridge.js"
import { explainCoreRisk } from "../explain/explainCoreRisk.js"
import { SOFT_STATES } from "../state/stateCodes.js"
import {
  analyzeRecoveryCandidate,
} from "../state/recoveryAnalyzer.js"
import { analyzeReentry } from "../state/reentryAnalyzer.js"

const CANDIDATE_TRANSITIONS = Object.freeze([
  "NORMAL_TO_WATCH",
  "WATCH_TO_TIGHTENING",
  "TIGHTENING_TO_DETERIORATION",
  "DETERIORATION_TO_RECOVERY",
  "RECOVERY_TO_NORMAL",
])

/**
 * Map Soft State code (or null) + R_core into parallel axes — never sums them.
 */
export function buildIntegratedCreditAnalysis({
  coreRisk = null,
  softState = null,
  coreSeries = [],
  softStateHistory = [],
  sourceMetadata = null,
} = {}) {
  const scored = (coreSeries || []).filter((r) => r.R_core != null)
  const trend = analyzeRiskTrend(scored)
  const interaction = analyzeDomainInteraction(coreRisk?.domain_scores || {})
  const explanation = explainCoreRisk(coreRisk || {})
  const regimeCandidate = mapRegimeCandidate(coreRisk?.R_core ?? null)
  const parallel = buildSoftStateCoreParallelView({ softState, coreRisk })

  const softLabel =
    softState?.label || softState?.state || softState?.soft_state || null

  const persistence = buildPersistenceWindows(scored)
  const transition = detectCycleTransitionCandidate({
    softLabel,
    softStateHistory,
    trend,
    regimeCandidate,
  })
  const recovery = detectRecoveryReWorsening({
    scored,
    softLabel,
    softState,
  })

  const softAvailable = softLabel != null && softLabel !== SOFT_STATES.INSUFFICIENT_DATA

  return {
    schema_version: "integrated_credit_analysis-0.1.0",
    merge_forbidden: true,
    CREDIT_RISK: {
      namespace: "core_risk",
      R_core: coreRisk?.R_core ?? null,
      r_status: coreRisk?.r_status ?? "INSUFFICIENT_DATA",
      domains: coreRisk?.domain_scores ?? null,
      as_of: coreRisk?.as_of ?? null,
      pit_class: coreRisk?.pit_class || "NON_STRICT_PIT",
      feed_status: coreRisk?.feed_status ?? null,
      source: "Board_CORE8_product_feed",
    },
    CYCLE_STATE: {
      soft_state: softAvailable ? softLabel : "NOT_AVAILABLE",
      soft_state_status: softAvailable ? "PROVIDED" : "NOT_AVAILABLE",
      regime_candidate: regimeCandidate,
      note: "Soft State label ≠ R_core grade; regime_candidate is NOT_CALIBRATED",
      source: softAvailable ? "soft_state_engine_input" : "unavailable",
    },
    TRANSITION_SIGNAL: transition,
    RECOVERY_SIGNAL: recovery,
    persistence,
    DATA_CONFIDENCE: {
      pit_class: coreRisk?.pit_class || "NON_STRICT_PIT",
      release_date_known: false,
      coverage_domains: coreRisk?.confidence?.coverage_domains ?? 0,
      soft_state_available: softAvailable,
      risk_coupled: false,
      series_n: scored.length,
    },
    interaction,
    explanation,
    parallel,
    source_metadata: sourceMetadata || {
      core_feed: "core-r-core-snapshot",
      soft_state: softAvailable ? "caller_provided" : "not_provided",
    },
    calibration: {
      window: "WINDOW_NOT_CALIBRATED",
      weight: "WEIGHT_NOT_CALIBRATED",
      grade: "GRADE_NOT_CALIBRATED",
      regime: "REGIME_NOT_CALIBRATED",
      soft_transition_thresholds: "NOT_CALIBRATED",
    },
  }
}

function buildPersistenceWindows(scored) {
  const windows = [2, 4, 8]
  const out = {}
  for (const n of windows) {
    if (scored.length < n) {
      out[`last_${n}q`] = { status: "INSUFFICIENT_DATA", n: scored.length }
      continue
    }
    const slice = scored.slice(-n)
    const first = slice[0].R_core
    const last = slice[slice.length - 1].R_core
    const delta = last - first
    const ups = slice.slice(1).filter((r, i) => r.R_core > slice[i].R_core).length
    const downs = slice.slice(1).filter((r, i) => r.R_core < slice[i].R_core).length
    out[`last_${n}q`] = {
      status: "OK",
      n,
      first_as_of: slice[0].as_of,
      last_as_of: slice[slice.length - 1].as_of,
      delta,
      rising_steps: ups,
      falling_steps: downs,
      pattern:
        delta >= 10 && ups >= Math.ceil((n - 1) * 0.6)
          ? "PERSISTENT_RISE"
          : delta <= -10 && downs >= Math.ceil((n - 1) * 0.6)
            ? "PERSISTENT_EASE"
            : "MIXED_OR_TRANSIENT",
    }
  }
  return out
}

function detectCycleTransitionCandidate({ softLabel, softStateHistory, trend, regimeCandidate }) {
  const hist = softStateHistory || []
  const prev = hist.length >= 2 ? hist[hist.length - 2] : null
  const curr = softLabel || hist[hist.length - 1]?.state || null

  let candidate = null
  if (prev?.state && curr && prev.state !== curr) {
    const key = `${prev.state}_TO_${curr}`
    candidate = {
      from: prev.state,
      to: curr,
      code: key,
      evidence: "soft_state_history_change",
      locked: false,
    }
  }

  // Core-only descriptive candidates (not Soft State decisions)
  const coreCandidates = []
  if (trend.candidates?.includes("MULTI_Q_DETERIORATION")) {
    coreCandidates.push("CORE_MULTI_Q_DETERIORATION")
  }
  if (trend.candidates?.includes("RECOVERY_CANDIDATE_PERSISTENT")) {
    coreCandidates.push("CORE_RECOVERY_PERSISTENT")
  }
  if (regimeCandidate?.regime) coreCandidates.push(regimeCandidate.regime)

  return {
    status: candidate || coreCandidates.length ? "CANDIDATE" : "NONE",
    soft_transition: candidate,
    core_descriptive: coreCandidates,
    allowed_labels: CANDIDATE_TRANSITIONS,
    note: "Do not mutate Soft State from CORE scores alone",
  }
}

function detectRecoveryReWorsening({ scored, softLabel, softState }) {
  const tip = scored[scored.length - 1]
  const prev = scored[scored.length - 2]
  const singleDown =
    tip && prev && tip.R_core != null && prev.R_core != null && tip.R_core < prev.R_core

  let softRecovery = null
  try {
    if (softState && typeof analyzeRecoveryCandidate === "function") {
      softRecovery = analyzeRecoveryCandidate(softState)
    }
  } catch {
    softRecovery = { status: "NOT_EVALUABLE" }
  }

  let reentry = null
  try {
    if (softState && typeof analyzeReentry === "function") {
      reentry = analyzeReentry(softState)
    }
  } catch {
    reentry = { status: "NOT_EVALUABLE" }
  }

  const trend = analyzeRiskTrend(scored)
  const persistentEase = trend.candidates?.includes("RECOVERY_CANDIDATE_PERSISTENT")
  const transientEase = trend.candidates?.includes("RECOVERY_CANDIDATE_TRANSIENT")
  const reWorsen =
    scored.length >= 3 &&
    scored[scored.length - 1].R_core > scored[scored.length - 2].R_core &&
    scored[scored.length - 2].R_core < scored[scored.length - 3].R_core

  return {
    single_quarter_down_only: Boolean(singleDown) && !persistentEase,
    recovery_declared: false,
    recovery_candidate_persistent: Boolean(persistentEase),
    recovery_candidate_transient: Boolean(transientEase),
    re_worsening_candidate: Boolean(reWorsen),
    soft_state_label: softLabel || null,
    soft_recovery: softRecovery,
    soft_reentry: reentry,
    rule: "Single-quarter R_core drop does not declare recovery",
  }
}

/**
 * 79 — Internal integrated DTO (API-ready, does not break CCI contracts).
 */
export function toIntegratedAnalysisDto(analysis) {
  return {
    namespace: "yds_integrated_credit_analysis",
    schema_version: analysis.schema_version,
    core_risk: analysis.CREDIT_RISK,
    soft_state: analysis.CYCLE_STATE,
    cycle_transition: analysis.TRANSITION_SIGNAL,
    recovery: analysis.RECOVERY_SIGNAL,
    persistence: analysis.persistence,
    data_quality: analysis.DATA_CONFIDENCE,
    source_metadata: analysis.source_metadata,
    explanation: analysis.explanation,
    interaction: analysis.interaction,
    calibration: analysis.calibration,
    merge_forbidden: true,
  }
}

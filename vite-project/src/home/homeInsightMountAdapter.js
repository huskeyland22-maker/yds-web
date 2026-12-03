/**
 * Home insight mount adapter — builds panel-ready props.
 * Soft State must stay null for operational home (research-only policy).
 */

import { buildHomeInsightBundle } from "../../../src/yds-credit-cycle-engine/insight/ydsHomeInsightEngine.js"
import { HOME_INSIGHT_WIRE_PLAN } from "./homeInsightWirePrep.js"

/**
 * Normalize dual-engine inputs into panel props.
 */
export function buildHomeInsightPanelProps({
  coreRisk = null,
  softState = null,
  coreSeries = [],
  panicScore = null,
  panicInputs = null,
  adjustmentConditions = null,
  panicBuyConditions = null,
  loading = false,
  error = null,
  entitlement = null,
} = {}) {
  if (loading) {
    return { bundle: null, loading: true, error: null, entitlement }
  }
  if (error) {
    return { bundle: null, loading: false, error: String(error), entitlement }
  }

  const bundle = buildHomeInsightBundle({
    coreRisk,
    softState,
    coreSeries,
    panicScore,
    panicInputs,
    adjustmentConditions,
    panicBuyConditions,
  })

  return {
    bundle,
    loading: false,
    error: null,
    entitlement,
    meta: {
      combined_score: bundle.combined_score,
      soft: bundle.CYCLE_STATE?.soft_state ?? "NOT_AVAILABLE",
      wired: HOME_INSIGHT_WIRE_PLAN.wired_to_yds_home_page,
    },
  }
}

/**
 * 139 — Minimum change approval plan for YdsHomePage (read-only proposal).
 */
export function buildYdsHomePageWireApprovalPlan() {
  return {
    status: "APPLIED_MINIMAL_MOUNT",
    approval_task: 151,
    target_file: "vite-project/src/pages/YdsHomePage.jsx",
    dirty_preserved: true,
    mount: "<YdsHomeInsightMount panicScore={...} panicInputs={...} /> after home-position",
    soft_state: "forced null — research only",
    combined_score: null,
    wired_to_yds_home_page: HOME_INSIGHT_WIRE_PLAN.wired_to_yds_home_page,
  }
}

/**
 * Product adapter — CORE integration catalog + calibration readiness (Task 220).
 */

import {
  CORE_DATA_INTEGRATION_CATALOG,
} from "../../../src/yds-credit-cycle-engine/integration/coreDataIntegrationCatalog.js"
import { assessCoreCalibrationReadiness } from "../../../src/yds-credit-cycle-engine/integration/coreCalibrationReadiness.js"
import { listPromotionGates } from "../../../src/yds-credit-cycle-engine/promotion/productPromotionGates.js"
import { getResearchBaselineFreeze } from "../../../src/yds-credit-cycle-engine/promotion/researchBaselineFreeze.js"
import { getEvidenceAcquisitionPlan } from "../../../src/yds-credit-cycle-engine/promotion/evidenceAcquisitionPlan.js"
import { getReleaseCandidateFreeze } from "../../../src/yds-credit-cycle-engine/promotion/releaseCandidateFreeze.js"
import { getYdsProductBaseline } from "../../../src/yds-credit-cycle-engine/promotion/ydsProductBaseline.js"

/**
 * @param {{
 *   coreModel?: object | null,
 *   govReference?: object | null,
 *   domainHistory?: object | null,
 *   liquidity?: object | null,
 *   coreSnapshotRaw?: object | null,
 * }} parts
 */
export function buildCoreIntegrationReadiness(parts = {}) {
  const coreRisk = parts.coreModel?.core_risk || null
  const raw = parts.coreSnapshotRaw || null
  const readiness = assessCoreCalibrationReadiness({
    coreSnapshot: raw || {
      feed_status: parts.coreModel?.loadStatus || coreRisk?.feed_status,
      core_risk: coreRisk,
    },
    govReference: parts.govReference || null,
    domainHistory: parts.domainHistory || null,
    liquidity: parts.liquidity || null,
  })

  const promotion = listPromotionGates()
  const baseline = getResearchBaselineFreeze()
  const acquisition = getEvidenceAcquisitionPlan()
  const rc = getReleaseCandidateFreeze()
  const ydsBaseline = getYdsProductBaseline()

  return {
    catalog: {
      schema_version: CORE_DATA_INTEGRATION_CATALOG.schema_version,
      into_r_core_policy: CORE_DATA_INTEGRATION_CATALOG.into_r_core_policy,
      equal_domain_frozen: CORE_DATA_INTEGRATION_CATALOG.equal_domain_frozen,
      domain_role_summary: CORE_DATA_INTEGRATION_CATALOG.domain_role_summary,
      layers: Object.fromEntries(
        Object.entries(CORE_DATA_INTEGRATION_CATALOG.layers).map(([k, v]) => [
          k,
          {
            provider: v.provider,
            role: v.role,
            into_r_core: v.into_r_core,
            domains: v.domains || v.domains_complement || [],
          },
        ]),
      ),
    },
    readiness,
    /**
     * Static registry view — does not run FS validator.
     * Never implies external approvals are complete. Product stays NOT_READY.
     */
    promotion_gates: {
      schema_version: promotion.schema_version,
      product_promotion: promotion.product_baseline.product_promotion,
      optimal_candidate: baseline.optimal_candidate,
      external_evidence_verified: false,
      evidence_acquisition_summary: acquisition.summary,
      gates: promotion.gates.map((g) => ({
        gate_id: g.gate_id,
        status: g.status,
        blocker_type: g.blocker_type || null,
        evidence_request_status: g.evidence_request_status || null,
        pending_external_response: Boolean(g.pending_external_response),
        blocking_reason: g.blocking_reason,
        next_action: g.next_action,
      })),
      validator_command: "node scripts/credit-cycle-validate-promotion-gates.mjs",
    },
    release_candidate: {
      rc_status: rc.rc_status,
      product_promotion: rc.product_promotion,
      tip_regression: rc.tip_regression,
      free_data_first: true,
      readiness_command: "node scripts/credit-cycle-run-release-readiness.mjs",
      doc: "docs/credit-cycle-release-candidate.md",
    },
    yds_product_baseline: {
      schema_version: ydsBaseline.schema_version,
      product_promotion: ydsBaseline.product_promotion,
      panic_inputs_only: ydsBaseline.panic.inputs_only,
      hy_bbb_in_panic: ydsBaseline.panic.hy_bbb_in_panic,
      dbb_merge_scores: ydsBaseline.dbb.merge_core_panic_scores,
      home_combine_grades: ydsBaseline.home.combine_core_panic_into_single_grade,
      doc: ydsBaseline.docs.product_baseline,
    },
  }
}

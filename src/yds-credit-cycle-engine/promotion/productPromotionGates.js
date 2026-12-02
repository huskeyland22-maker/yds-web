/**
 * Product promotion gate registry — Task 223 + Task 224 evidence acquisition fields.
 * Machine-readable; PASS requires real evidence files + required metadata.
 * Report text alone never auto-PASS. External reply ≠ internal memo.
 */

import {
  BLOCKER_ACQUISITION_ROWS,
  EVIDENCE_REQUEST_STATUS,
} from "./evidenceAcquisitionPlan.js"
import { EVIDENCE_LIFECYCLE_STATUS } from "./evidenceRequestStatus.js"

export const PROMOTION_GATE_REGISTRY_SCHEMA = "core_product_promotion_gates-1.2.0"

export const GATE_STATUS = Object.freeze({
  PASS: "PASS",
  PARTIAL: "PARTIAL",
  BLOCKED: "BLOCKED",
  UNKNOWN: "UNKNOWN",
})

/**
 * Canonical required gates for product score promotion.
 * Statuses reflect audited reality — not aspirational.
 */
export const PRODUCT_PROMOTION_GATES = Object.freeze([
  {
    gate_id: "DATA_LINEAGE",
    gate_name: "Data lineage traceability (Board CORE 8)",
    status: GATE_STATUS.PARTIAL,
    evidence_path: [
      "src/yds-credit-cycle-engine/adapters/boardSourceRegistry.js",
      "src/yds-credit-cycle-engine/feeds/coreBoardPanel.js",
      "src/yds-credit-cycle-engine/scoring/rCoreScoreEngine.js",
      "scripts/credit-cycle-build-core-r-core-snapshot.mjs",
      "src/yds-credit-cycle-engine/integration/coreDataIntegrationCatalog.js",
    ],
    evidence_type: "code_lineage",
    evidence_class: "internal_code",
    required_fields: ["source_registry", "panel_build", "scoreAsOf", "snapshot_writer"],
    verification_method: "file_exists + catalog_policy_BOARD_CORE8_ONLY",
    blocking_reason:
      "Lineage code path exists end-to-end, but publication/vintage hops are null — lineage incomplete for STRICT product claims.",
    next_action:
      "Attach release/vintage provenance nodes to each Board observation without inventing dates.",
    required_for_ready: true,
    evidence_owner: "YDS data/ops owner",
    external_provider: "Federal Reserve Board",
    evidence_request_status: EVIDENCE_REQUEST_STATUS.NOT_STARTED,
    request_document: null,
    response_document: null,
    verified_scope: "code_path_only",
    expiry_or_review_date: null,
    blocker_type: "DATA_GAP",
  },
  {
    gate_id: "STRICT_PIT",
    gate_name: "Strict point-in-time reconstruction",
    status: GATE_STATUS.BLOCKED,
    evidence_path: [
      "src/yds-credit-cycle-engine/promotion/pitMetadataSchema.js",
      "src/yds-credit-cycle-engine/promotion/pitEvidenceManifest.js",
      "src/yds-credit-cycle-engine/adapters/boardReleaseDateEvidence.js",
      "docs/research10-credit-architecture/31a-temporal-integrity-pit-audit.md",
      "docs/credit-cycle-evidence/strict-pit-evidence-matrix.md",
      "docs/credit-cycle-evidence/strict-pit-resolution-matrix.md",
      "docs/credit-cycle-evidence/board-release-date-evidence.md",
      "docs/credit-cycle-evidence/board-history-release-date-coverage.md",
      "docs/credit-cycle-evidence/strict-pit-final-assessment.md",
      "docs/credit-cycle-evidence/board-vintage-acquisition-plan.md",
      "docs/credit-cycle-evidence/external-inquiry-final/board-vintage-release-inquiry.md",
    ],
    evidence_type: "pit_audit",
    evidence_class: "internal_memo_plus_send_ready_inquiry",
    required_fields: [
      "observation_date",
      "publication_date",
      "vintage_date",
      "retrieval_timestamp",
      "is_point_in_time_verified",
    ],
    verification_method: "board_tip_publication_vintage_non_null + history_vintage_panel",
    blocking_reason:
      "Tip Board CORE 8 publication_date verified for current tip obs (Task 236 RELEASE_DATE_ONLY); vintage_date still absent; history 106 has no first-print vintage panel. RELEASE_DATE_VERIFIED ≠ STRICT_PIT. Product pit_class=NON_STRICT_PIT.",
    next_action:
      "Acquire first-print vintage panel (Task 237+); user may still send board-vintage-release-inquiry.md; never invent vintage dates.",
    required_for_ready: true,
    evidence_owner: "YDS data/ops owner",
    external_provider: "Federal Reserve Board (primary)",
    evidence_request_status: EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND,
    request_document:
      "docs/credit-cycle-evidence/external-inquiry-final/board-vintage-release-inquiry.md",
    response_document: null,
    verified_scope: null,
    expiry_or_review_date: null,
    blocker_type: "EXTERNAL_EVIDENCE_REQUIRED",
  },
  {
    gate_id: "DATA_RIGHTS",
    gate_name: "Commercial data rights clearance",
    status: GATE_STATUS.BLOCKED,
    evidence_path: [
      "src/yds-credit-cycle-engine/promotion/rightsEvidenceRegistry.js",
      "docs/research10-credit-architecture/01-data-rights-matrix.md",
      "docs/research10-credit-architecture/14-government-data-commercial-rights-revalidation.md",
      "docs/credit-cycle-evidence/data-rights-evidence-matrix.md",
      "docs/credit-cycle-evidence/commercial-display-rights-matrix.md",
      "docs/credit-cycle-evidence/free-data-rights-comparison.md",
      "docs/credit-cycle-evidence/free-data-promotion-options.md",
      "docs/credit-cycle-evidence/official-inquiry-contact-paths.md",
      "docs/credit-cycle-evidence/external-inquiry-final/board-saas-derived-storage-inquiry.md",
      "docs/credit-cycle-evidence/external-inquiry-final/fdic-saas-reference-inquiry.md",
      "docs/credit-cycle-evidence/external-inquiry-final/treasury-fiscal-data-scope-inquiry.md",
      "docs/credit-cycle-evidence/external-inquiry-final/sec-edgar-fair-access-confirm.md",
    ],
    evidence_type: "rights_docs",
    evidence_class: "internal_memo_plus_send_ready_inquiry",
    required_fields: [
      "commercial_display_status",
      "redistribution_status",
      "paid_saas_exposure_status",
      "evidence_document",
      "written_rights_response_or_tos_clause",
    ],
    verification_method:
      "rights_registry_commercial_pass_eligible + written_response + human_scope_confirmed",
    blocking_reason:
      "Board/FDIC/Treasury remain RIGHTS_CONDITIONAL for commercial/SaaS; open access ≠ Rights PASS. No written provider response on file.",
    next_action:
      "User sends institution finals per USER-SEND-CHECKLIST.md; file replies under responses/; legal sign-off before PASS.",
    required_for_ready: true,
    evidence_owner: "YDS legal + product owner",
    external_provider: "Board / FDIC / Treasury / SEC (as applicable)",
    evidence_request_status: EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND,
    request_document:
      "docs/credit-cycle-evidence/external-inquiry-final/board-saas-derived-storage-inquiry.md",
    response_document: null,
    verified_scope: null,
    expiry_or_review_date: null,
    blocker_type: "LEGAL_REVIEW_REQUIRED",
  },
  {
    gate_id: "CALIBRATION",
    gate_name: "Window / weight / threshold calibration lock",
    status: GATE_STATUS.BLOCKED,
    evidence_path: [
      "reports/market-data-ops-221/TASK-221-FINAL.md",
      "reports/market-data-ops-222/TASK-222-FINAL.md",
      "src/yds-credit-cycle-engine/promotion/researchBaselineFreeze.js",
      "docs/credit-cycle-evidence/calibration-lock-criteria.md",
      ".cache/credit-cycle/calibration-research/robustness/latest_summary.json",
    ],
    evidence_type: "research_reports",
    evidence_class: "internal_research",
    required_fields: ["select_optimal_candidate", "calibration_status", "lock_criteria_doc"],
    verification_method: "optimal_NONE + product_NOT_CALIBRATED_preserved + lock_criteria",
    blocking_reason:
      "Task 221–222 selected no optimal weight/window/threshold; product remains NOT_CALIBRATED; formal lock forbidden until PIT+rights.",
    next_action:
      "Keep NOT_CALIBRATED; only after STRICT_PIT + rights PASS run approved methodology lock.",
    required_for_ready: true,
    evidence_owner: "YDS methodology owner",
    external_provider: null,
    evidence_request_status: EVIDENCE_REQUEST_STATUS.DRAFT_READY,
    request_document: "docs/credit-cycle-evidence/calibration-lock-criteria.md",
    response_document: null,
    verified_scope: "research_baseline_freeze_only",
    expiry_or_review_date: null,
    blocker_type: "OWNER_APPROVAL_REQUIRED",
  },
  {
    gate_id: "HISTORICAL_VALIDATION",
    gate_name: "Historical validation under STRICT PIT",
    status: GATE_STATUS.PARTIAL,
    evidence_path: [
      "reports/market-data-ops-222/TASK-222-FINAL.md",
      "src/yds-credit-cycle-engine/research-calibration/historicalValidation.js",
    ],
    evidence_type: "research_validation",
    evidence_class: "internal_research",
    required_fields: ["strict_pit_validated", "episodes"],
    verification_method: "strict_pit_validated_must_be_true_for_PASS",
    blocking_reason:
      "NON_STRICT_PIT descriptive episode stats only; no vintage-aligned crisis reconstruction; no performance metrics (by design).",
    next_action:
      "Re-run historical validation only after vintage panel exists; keep research_only until then.",
    required_for_ready: true,
    evidence_owner: "YDS methodology owner",
    external_provider: null,
    evidence_request_status: EVIDENCE_REQUEST_STATUS.NOT_STARTED,
    request_document: null,
    response_document: null,
    verified_scope: "non_strict_descriptive_only",
    expiry_or_review_date: null,
    blocker_type: "DATA_GAP",
  },
  {
    gate_id: "REPRODUCIBILITY",
    gate_name: "Research & tip reproducibility",
    status: GATE_STATUS.PARTIAL,
    evidence_path: [
      "scripts/credit-cycle-run-calibration-research.mjs",
      "scripts/credit-cycle-run-calibration-robustness.mjs",
      "scripts/credit-cycle-validate-promotion-gates.mjs",
      "src/yds-credit-cycle-engine/research-calibration/calibrationHarness.test.mjs",
    ],
    evidence_type: "scripts_tests",
    evidence_class: "internal_code",
    required_fields: ["harness_script", "robustness_script", "gate_validator"],
    verification_method: "scripts_exist + unit_tests_pass_externally",
    blocking_reason:
      "Tip Equal Domain and harnesses are reproducible locally, but STRICT_PIT historical reconstruction is not reproducible without vintage inputs.",
    next_action:
      "Keep scripts as research entrypoints; add vintage panel loader when data arrives.",
    required_for_ready: true,
    evidence_owner: "YDS eng owner",
    external_provider: null,
    evidence_request_status: EVIDENCE_REQUEST_STATUS.NOT_STARTED,
    request_document: null,
    response_document: null,
    verified_scope: "local_harness_repro",
    expiry_or_review_date: null,
    blocker_type: "DATA_GAP",
  },
  {
    gate_id: "PRODUCT_SAFETY",
    gate_name: "Isolation from Home / PANIC / DBB / research harness",
    status: GATE_STATUS.PARTIAL,
    evidence_path: [
      "src/yds-credit-cycle-engine/integration/coreDataIntegrationCatalog.js",
      "src/yds-credit-cycle-engine/research-calibration/runCalibrationHarness.js",
      "src/yds-credit-cycle-engine/research-calibration/runRobustnessHarness.js",
      "src/yds-credit-cycle-engine/promotion/productIsolationAudit.js",
      "vite-project/src/credit-cycle/coreIntegrationReadiness220.test.js",
    ],
    evidence_type: "isolation_tests",
    evidence_class: "internal_code",
    required_fields: ["into_r_core_false_refs", "research_into_product_false"],
    verification_method: "no_research_calibration_imports_in_product_surfaces + snapshot_unchanged",
    blocking_reason:
      "Isolation holds today, but gate stays PARTIAL until continuous CI proves no research→product bleed and UI never presents research as calibrated grade.",
    next_action:
      "Maintain into_product=false; keep NOT_CALIBRATED labels; expand regression coverage.",
    required_for_ready: true,
    evidence_owner: "YDS eng + product",
    external_provider: null,
    evidence_request_status: EVIDENCE_REQUEST_STATUS.NOT_STARTED,
    request_document: null,
    response_document: null,
    verified_scope: "static_isolation_audit",
    expiry_or_review_date: null,
    blocker_type: "CODE_GAP",
  },
  {
    gate_id: "PROMOTION_APPROVAL",
    gate_name: "Human / legal product promotion approval",
    status: GATE_STATUS.BLOCKED,
    evidence_path: ["docs/credit-cycle-evidence/promotion-approval-checklist.md"],
    evidence_type: "human_approval",
    evidence_class: "internal_template",
    required_fields: ["approver", "approved_at", "scope", "signed_artifact"],
    verification_method: "signed_approval_artifact_required",
    blocking_reason:
      "Checklist template exists; no signed approval artifact. Automated systems must not self-approve.",
    next_action:
      "Complete prerequisite gates; obtain signed FINAL_PROMOTION artifact under docs/credit-cycle-evidence/approvals/.",
    required_for_ready: true,
    evidence_owner: "YDS product owner",
    external_provider: null,
    evidence_request_status: EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND,
    request_document: "docs/credit-cycle-evidence/promotion-approval-checklist.md",
    response_document: null,
    verified_scope: null,
    expiry_or_review_date: null,
    blocker_type: "OWNER_APPROVAL_REQUIRED",
  },
])

export function listPromotionGates() {
  const byGate = Object.fromEntries(
    BLOCKER_ACQUISITION_ROWS.map((b) => [b.gate_id, b]),
  )
  return {
    schema_version: PROMOTION_GATE_REGISTRY_SCHEMA,
    generated_for_task: 226,
    compatible_with_task: "223-225",
    research_only_outputs_do_not_promote: true,
    product_baseline: {
      R_core: 60,
      calibration_status: "NOT_CALIBRATED",
      pit_class: "NON_STRICT_PIT",
      product_promotion: "NOT_READY",
    },
    gates: PRODUCT_PROMOTION_GATES.map((g) => {
      const acq = byGate[g.gate_id]
      return {
        ...g,
        // Prefer gate-local fields; acquisition plan supplements when present
        evidence_request_status:
          g.evidence_request_status ||
          acq?.evidence_request_status ||
          EVIDENCE_REQUEST_STATUS.NOT_STARTED,
        pending_external_response:
          (g.response_document == null || g.response_document === "") &&
          [
            EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND,
            EVIDENCE_LIFECYCLE_STATUS.SENT_BY_USER,
            EVIDENCE_LIFECYCLE_STATUS.PENDING_EXTERNAL_RESPONSE,
            EVIDENCE_REQUEST_STATUS.DRAFT_READY,
          ].includes(g.evidence_request_status) &&
          Boolean(g.external_provider || acq?.external_provider),
      }
    }),
  }
}

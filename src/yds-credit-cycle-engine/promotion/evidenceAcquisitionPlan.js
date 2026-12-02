/**
 * External evidence acquisition plan — Task 224 + Task 226 send-ready upgrade.
 * Does NOT mark external evidence complete. Does NOT send mail. Does NOT change tip.
 */

import {
  EVIDENCE_LIFECYCLE_STATUS,
  canTransitionEvidenceStatus,
  isExternalEvidencePassEligible,
} from "./evidenceRequestStatus.js"

export const EVIDENCE_ACQUISITION_SCHEMA = "core_evidence_acquisition_plan-1.1.0"

export const BLOCKER_TYPE = Object.freeze({
  CODE_GAP: "CODE_GAP",
  DATA_GAP: "DATA_GAP",
  EXTERNAL_EVIDENCE_REQUIRED: "EXTERNAL_EVIDENCE_REQUIRED",
  LEGAL_REVIEW_REQUIRED: "LEGAL_REVIEW_REQUIRED",
  OWNER_APPROVAL_REQUIRED: "OWNER_APPROVAL_REQUIRED",
  COMPLETED: "COMPLETED",
})

/** @deprecated prefer EVIDENCE_LIFECYCLE_STATUS — kept for compatibility aliases */
export const EVIDENCE_REQUEST_STATUS = Object.freeze({
  NOT_STARTED: EVIDENCE_LIFECYCLE_STATUS.NOT_REQUESTED,
  NOT_REQUESTED: EVIDENCE_LIFECYCLE_STATUS.NOT_REQUESTED,
  DRAFT_READY: EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND, // Task 226 upgraded drafts
  READY_TO_SEND: EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND,
  SENT_BY_USER: EVIDENCE_LIFECYCLE_STATUS.SENT_BY_USER,
  PENDING_EXTERNAL_RESPONSE: EVIDENCE_LIFECYCLE_STATUS.PENDING_EXTERNAL_RESPONSE,
  RESPONSE_RECEIVED: EVIDENCE_LIFECYCLE_STATUS.RESPONSE_RECEIVED,
  INTERNAL_REVIEW: EVIDENCE_LIFECYCLE_STATUS.UNDER_REVIEW,
  UNDER_REVIEW: EVIDENCE_LIFECYCLE_STATUS.UNDER_REVIEW,
  VERIFIED: EVIDENCE_LIFECYCLE_STATUS.VERIFIED,
  REJECTED_OR_INSUFFICIENT: EVIDENCE_LIFECYCLE_STATUS.REJECTED,
  REJECTED: EVIDENCE_LIFECYCLE_STATUS.REJECTED,
})

export const BLOCKER_ACQUISITION_ROWS = Object.freeze([
  {
    blocker_id: "STRICT_PIT_VINTAGE_PANEL",
    gate_id: "STRICT_PIT",
    blocker_types: [
      BLOCKER_TYPE.DATA_GAP,
      BLOCKER_TYPE.EXTERNAL_EVIDENCE_REQUIRED,
      BLOCKER_TYPE.CODE_GAP,
    ],
    current_status: "BLOCKED",
    blocking_cause:
      "Tip Board CORE 8 publication_date verified for current tip obs (Task 236); vintage_date absent; history 106 has no first-print panel. RELEASE_DATE_ONLY ≠ STRICT_PIT.",
    evidence_required: [
      "vintage_date / first-print identifier aligned to each observation_date",
      "revision history policy",
      "Machine-readable vintage panel covering tip + history 106",
      "Per-observation publication_date for non-tip history points still null",
    ],
    evidence_issuer: "Federal Reserve Board; optionally ALFRED/FRED if mapped",
    acquisition_path: [
      "Board release pages / XML",
      "DDP–FRED partnership + ALFRED",
      "Send-ready inquiry board-vintage-release-inquiry.md",
    ],
    internal_solvable: ["Schemas, matrices, validators, send-ready letters"],
    external_required: ["Authoritative vintage/release answers or datasets"],
    completion_criteria: [
      "Tip CORE 8 non-null publication+vintage from real panel",
      "Human verification — no invented dates",
    ],
    evidence_request_status: EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND,
    request_document:
      "docs/credit-cycle-evidence/external-inquiry-final/board-vintage-release-inquiry.md",
    draft_document:
      "docs/credit-cycle-evidence/external-inquiry-drafts/01-historical-vintage-release-inquiry.md",
    response_document: null,
    evidence_owner: "YDS data/ops owner",
    external_provider: "Federal Reserve Board",
    official_contact: "Contact Us Open Data / ogda-data@frb.gov",
  },
  {
    blocker_id: "COMMERCIAL_SAAS_DATA_RIGHTS",
    gate_id: "DATA_RIGHTS",
    blocker_types: [
      BLOCKER_TYPE.LEGAL_REVIEW_REQUIRED,
      BLOCKER_TYPE.EXTERNAL_EVIDENCE_REQUIRED,
    ],
    current_status: "BLOCKED",
    blocking_cause:
      "Board/FDIC/Treasury remain RIGHTS_CONDITIONAL for commercial/SaaS; no written response_document.",
    evidence_required: [
      "Written ToS/permission for commercial SaaS, derived display, storage, redistribution scope",
      "Per-source applicability",
    ],
    evidence_issuer: "Board / FDIC / Treasury / SEC + YDS legal",
    acquisition_path: [
      "external-inquiry-final/board-saas-derived-storage-inquiry.md",
      "external-inquiry-final/fdic-saas-reference-inquiry.md",
      "external-inquiry-final/treasury-fiscal-data-scope-inquiry.md",
      "external-inquiry-final/sec-edgar-fair-access-confirm.md",
    ],
    internal_solvable: ["Send-ready packets, rights comparison, review checklist"],
    external_required: ["Provider written replies + legal sign-off"],
    completion_criteria: [
      "isExternalEvidencePassEligible true per source",
      "No public-access-only PASS",
    ],
    evidence_request_status: EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND,
    request_document:
      "docs/credit-cycle-evidence/external-inquiry-final/board-saas-derived-storage-inquiry.md",
    draft_document:
      "docs/credit-cycle-evidence/external-inquiry-drafts/02-commercial-saas-display-inquiry.md",
    response_document: null,
    evidence_owner: "YDS legal + product owner",
    external_provider: "Board / FDIC / Treasury / SEC",
    official_contact: "See official-inquiry-contact-paths.md",
  },
  {
    blocker_id: "CALIBRATION_LOCK",
    gate_id: "CALIBRATION",
    blocker_types: [BLOCKER_TYPE.DATA_GAP, BLOCKER_TYPE.OWNER_APPROVAL_REQUIRED],
    current_status: "BLOCKED",
    blocking_cause: "optimal=NONE; product NOT_CALIBRATED until PIT+rights+approval",
    evidence_required: ["Lock criteria + signed methodology after PIT/rights"],
    evidence_issuer: "YDS methodology owner",
    acquisition_path: ["docs/credit-cycle-evidence/calibration-lock-criteria.md"],
    internal_solvable: ["Criteria freeze done"],
    external_required: ["Upstream PIT+rights evidence"],
    completion_criteria: ["Formal lock only after STRICT_PIT + DATA_RIGHTS PASS"],
    evidence_request_status: EVIDENCE_LIFECYCLE_STATUS.NOT_REQUESTED,
    request_document: "docs/credit-cycle-evidence/calibration-lock-criteria.md",
    response_document: null,
    evidence_owner: "YDS methodology owner",
    external_provider: null,
    official_contact: null,
  },
  {
    blocker_id: "PROMOTION_APPROVAL",
    gate_id: "PROMOTION_APPROVAL",
    blocker_types: [BLOCKER_TYPE.OWNER_APPROVAL_REQUIRED],
    current_status: "BLOCKED",
    blocking_cause: "No signed approval artifact",
    evidence_required: ["Signed checklist artifact"],
    evidence_issuer: "YDS product owner + legal",
    acquisition_path: ["docs/credit-cycle-evidence/promotion-approval-checklist.md"],
    internal_solvable: ["Checklist template"],
    external_required: ["Human signatures"],
    completion_criteria: ["Signed FINAL_PROMOTION after prerequisite gates"],
    evidence_request_status: EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND,
    request_document: "docs/credit-cycle-evidence/promotion-approval-checklist.md",
    response_document: null,
    evidence_owner: "YDS product owner",
    external_provider: null,
    official_contact: null,
  },
])

export function getEvidenceAcquisitionPlan() {
  const sendReady = BLOCKER_ACQUISITION_ROWS.filter(
    (b) => b.evidence_request_status === EVIDENCE_LIFECYCLE_STATUS.READY_TO_SEND,
  )
  return {
    schema_version: EVIDENCE_ACQUISITION_SCHEMA,
    task: 226,
    product_promotion: "NOT_READY",
    note:
      "Send-ready inquiry finals prepared. No mail sent. No external response verified. Free-data-first.",
    lifecycle: EVIDENCE_LIFECYCLE_STATUS,
    blockers: BLOCKER_ACQUISITION_ROWS,
    user_send_checklist: "docs/credit-cycle-evidence/USER-SEND-CHECKLIST.md",
    summary: {
      completed: 0,
      ready_to_send: sendReady.length,
      draft_ready: sendReady.length, // alias
      pending_external: BLOCKER_ACQUISITION_ROWS.filter(
        (b) =>
          b.evidence_request_status ===
          EVIDENCE_LIFECYCLE_STATUS.PENDING_EXTERNAL_RESPONSE,
      ).length,
      any_verified_external_response: false,
      any_response_document: false,
    },
    helpers: {
      canTransitionEvidenceStatus,
      isExternalEvidencePassEligible,
    },
  }
}

export {
  EVIDENCE_LIFECYCLE_STATUS,
  canTransitionEvidenceStatus,
  isExternalEvidencePassEligible,
}

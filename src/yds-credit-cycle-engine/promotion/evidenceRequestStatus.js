/**
 * External evidence request status machine — Task 226.
 * Presence of a draft ≠ SENT. Presence of a file ≠ VERIFIED legal clearance.
 */

export const EVIDENCE_LIFECYCLE_STATUS = Object.freeze({
  NOT_REQUESTED: "NOT_REQUESTED",
  READY_TO_SEND: "READY_TO_SEND",
  SENT_BY_USER: "SENT_BY_USER",
  PENDING_EXTERNAL_RESPONSE: "PENDING_EXTERNAL_RESPONSE",
  RESPONSE_RECEIVED: "RESPONSE_RECEIVED",
  UNDER_REVIEW: "UNDER_REVIEW",
  VERIFIED: "VERIFIED",
  REJECTED: "REJECTED",
})

/** Allowed transitions (from → to[]). */
export const EVIDENCE_STATUS_TRANSITIONS = Object.freeze({
  NOT_REQUESTED: ["READY_TO_SEND"],
  READY_TO_SEND: ["SENT_BY_USER", "NOT_REQUESTED"],
  SENT_BY_USER: ["PENDING_EXTERNAL_RESPONSE"],
  PENDING_EXTERNAL_RESPONSE: ["RESPONSE_RECEIVED", "REJECTED"],
  RESPONSE_RECEIVED: ["UNDER_REVIEW", "REJECTED"],
  UNDER_REVIEW: ["VERIFIED", "REJECTED", "RESPONSE_RECEIVED"],
  VERIFIED: ["UNDER_REVIEW"], // re-review on ToS change
  REJECTED: ["READY_TO_SEND", "UNDER_REVIEW"],
})

/**
 * @param {string} from
 * @param {string} to
 */
export function canTransitionEvidenceStatus(from, to) {
  const allowed = EVIDENCE_STATUS_TRANSITIONS[from] || []
  return allowed.includes(to)
}

/**
 * Gate PASS eligibility for rights/PIT external evidence.
 * File existence alone is insufficient — requires VERIFIED + response_document + human review flags.
 */
export function isExternalEvidencePassEligible(record) {
  if (!record) return false
  if (record.status !== EVIDENCE_LIFECYCLE_STATUS.VERIFIED) return false
  if (!record.response_document) return false
  if (record.human_scope_confirmed !== true) return false
  if (record.legal_or_owner_signoff !== true) return false
  return true
}

/**
 * Build review checklist for an incoming response (does not auto-verify).
 */
export function buildResponseReviewChecklist(partial = {}) {
  return {
    schema_version: "evidence_response_review-1.0.0",
    issuer_trusted: partial.issuer_trusted ?? null,
    authenticity_checkable: partial.authenticity_checkable ?? null,
    applies_to_datasets: partial.applies_to_datasets ?? [],
    applies_period: partial.applies_period ?? null,
    commercial_use_scope: partial.commercial_use_scope ?? null,
    saas_display_scope: partial.saas_display_scope ?? null,
    derived_data_scope: partial.derived_data_scope ?? null,
    storage_redistribution_scope: partial.storage_redistribution_scope ?? null,
    restrictions: partial.restrictions ?? [],
    expiry_or_review_date: partial.expiry_or_review_date ?? null,
    partial_clearance_only: partial.partial_clearance_only ?? true,
    auto_verified: false,
    note:
      "Do not set status=VERIFIED until every applicable scope field is explicit for the datasets in use.",
  }
}

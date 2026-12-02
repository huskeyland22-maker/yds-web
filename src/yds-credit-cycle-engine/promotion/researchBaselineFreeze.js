/**
 * Task 220–222 research conclusions — frozen baseline (Task 223).
 * Does NOT select optimal weight/window/threshold.
 * Does NOT mutate product CORE scores.
 */

export const RESEARCH_BASELINE_SCHEMA = "core_research_baseline_freeze-1.0.0"

/** Product-facing frozen state after Task 218–222. */
export const PRODUCT_BASELINE_FREEZE = Object.freeze({
  R_core: 60,
  DS: 64,
  DQ: 23,
  DR: 93,
  weight_scheme: "EQUAL_DOMAIN",
  window_years_candidate: 10,
  calibration_status: "NOT_CALIBRATED",
  pit_class: "NON_STRICT_PIT",
  product_promotion: "NOT_READY",
  into_r_core_policy: "BOARD_CORE8_ONLY",
  reference_into_r_core: false,
})

/** Alternatives evaluated in research — NOT adopted for product. */
export const RESEARCH_ALTERNATIVES_NOT_ADOPTED = Object.freeze([
  {
    id: "QUANTITY_HEAVY_WEIGHT",
    tip_R: 51,
    reason_not_adopted:
      "Tip level shifts (−9 vs Equal) without STRICT_PIT / rights / methodology clearance; Spearman high but tip reordering material.",
  },
  {
    id: "REALIZED_HEAVY_WEIGHT",
    tip_R: 68,
    reason_not_adopted:
      "Tip level shifts (+8 vs Equal); no approval to replace Equal Domain product baseline.",
  },
  {
    id: "ENGINE_WINDOW_5Y",
    tip_R: 53,
    mad_vs_10: 9.17,
    reason_not_adopted:
      "MAD≈9.17 vs 10y; early-tercile contribution largest; window not calibrated for product.",
  },
  {
    id: "ENGINE_WINDOW_7Y",
    tip_R: 55,
    mad_vs_10: 5.99,
    reason_not_adopted: "Tip and path differ from product 10y candidate; not locked as optimal.",
  },
  {
    id: "THRESHOLD_BANDS_ANY",
    flip_rate_range: [0.29, 0.46],
    reason_not_adopted:
      "Descriptive bands only; flips mix real score moves and cut-edge sensitivity; GRADE_NOT_CALIBRATED.",
  },
  {
    id: "HYSTERESIS_CONFIRMATION_2Q",
    reason_not_adopted:
      "Research-only comparison reduced flip_rate; must not be applied to product CORE without approval.",
  },
])

/** Open / undecided items — require external evidence or approval. */
export const RESEARCH_UNRESOLVED = Object.freeze([
  "STRICT_PIT Board publication/vintage panel",
  "Commercial display / redistribution rights clearance (Board/FDIC/Treasury)",
  "Official window/weight/threshold calibration lock",
  "STRICT PIT historical validation of crisis episodes",
  "Product promotion human approval",
])

/** Why official product promotion remains deferred. */
export const PROMOTION_HOLD_REASONS = Object.freeze([
  "pit_class remains NON_STRICT_PIT — tip publication_date RELEASE_DATE_ONLY (Task 236); vintage_date absent; no history first-print panel",
  "rights remain RIGHTS_CONDITIONAL for Board commercial product path (RIGHTS_C_PASS false)",
  "calibration_status NOT_CALIBRATED — window/weight/grade not locked; Task 221–222 selected no optimal",
  "historical validation is NON_STRICT_PIT descriptive only — not performance-backed",
  "PROMOTION_APPROVAL gate requires explicit human sign-off — absent",
])

/** Change policy after freeze. */
export const CHANGE_POLICY = Object.freeze({
  may_change_with_research_only: [
    "research-calibration harness outputs under .cache/credit-cycle/calibration-research/",
    "promotion gate registry evidence paths and next_actions",
    "PIT metadata schema (empty / unverified fields only)",
    "rights evidence registry documentation links",
  ],
  must_not_change_without_approval: [
    "product R_core / DS / DQ / DR tip values",
    "Equal Domain product weight scheme",
    "Board history original FULL series values",
    "into_r_core_policy BOARD_CORE8_ONLY",
    "FDIC/Treasury/SEC/SOFR/ON RRP into_r_core=false",
    "PANIC V2 formula and inputs",
    "DBB buy execution logic",
    "Home summary structure",
    "calibration_status / pit_class product labels until gates PASS",
  ],
})

export function getResearchBaselineFreeze() {
  return {
    schema_version: RESEARCH_BASELINE_SCHEMA,
    task_span: "220-222",
    frozen_at_task: 223,
    product_baseline: PRODUCT_BASELINE_FREEZE,
    alternatives_not_adopted: RESEARCH_ALTERNATIVES_NOT_ADOPTED,
    unresolved: RESEARCH_UNRESOLVED,
    promotion_hold_reasons: PROMOTION_HOLD_REASONS,
    change_policy: CHANGE_POLICY,
    select_optimal_candidate: false,
    optimal_candidate: "NONE",
    research_only: true,
    into_product: false,
  }
}

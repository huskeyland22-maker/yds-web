/**
 * CORE data integration catalog — Task 220.
 * Freezes role of each connected feed. Does not change scores or formulas.
 */

/** @typedef {"CORE_CALC_CANDIDATE"|"CROSSCHECK_REFERENCE"|"FUNDING_ENVIRONMENT_REFERENCE"|"CORPORATE_FUNDAMENTALS_REFERENCE"|"LIQUIDITY_REFERENCE"|"DEFERRED"} IntegrationRole */

export const CORE_INTEGRATION_SCHEMA = "core_data_integration-1.0.0"

/**
 * Authoritative role map for currently connected government/public feeds.
 * New providers must not be added here without a dedicated connection Task.
 */
export const CORE_DATA_INTEGRATION_CATALOG = Object.freeze({
  schema_version: CORE_INTEGRATION_SCHEMA,
  equal_domain_frozen: true,
  into_r_core_policy: "BOARD_CORE8_ONLY",
  layers: {
    board_core8: {
      provider: "Federal_Reserve_Board",
      role: "CORE_CALC_CANDIDATE",
      domains: ["DS", "DQ", "DR"],
      features: [
        "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM",
        "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL",
        "CREDIT_SUPPLY_SLOOS_CI_DEMAND_LARGE_MEDIUM",
        "CREDIT_SUPPLY_SLOOS_CI_DEMAND_SMALL",
        "CREDIT_QUANTITY_H8_CI_LOANS_SA",
        "CREDIT_QUANTITY_H8_CI_YOY_52W",
        "CREDIT_REALIZED_CI_DELINQUENCY_SA",
        "CREDIT_REALIZED_CI_CHARGEOFF_SA",
      ],
      tip_scores_example: { DS: 64, DQ: 23, DR: 93, R_core: 60 },
      into_r_core: true,
      notes: [
        "Only Board CORE 8 features enter Equal Domain R_core.",
        "observation_value and risk percentile scores stay separate fields.",
      ],
    },
    fdic_industry: {
      provider: "FDIC",
      role: "CROSSCHECK_REFERENCE",
      domains_complement: ["DR"],
      into_r_core: false,
      never_do: [
        "Do not average into DR domain score",
        "Do not replace Board CI delinquency/charge-off",
        "Do not treat industry NCL as product risk grade",
      ],
      notes: [
        "Banking industry aggregate cross-check for realized stress.",
        "Different unit/universe/seasonality vs Board CI SA series.",
      ],
    },
    treasury_curve: {
      provider: "US_Treasury",
      role: "FUNDING_ENVIRONMENT_REFERENCE",
      domains_complement: [],
      into_r_core: false,
      never_do: [
        "Do not map yields into DS credit-supply scores",
        "Do not merge with SOFR/ON RRP into one liquidity score for R_core",
      ],
      notes: ["Funding/rate environment only.", "Distinct from NY Fed SOFR / ON RRP (λ=0)."],
    },
    sec_company_facts_sample: {
      provider: "SEC_EDGAR",
      role: "CORPORATE_FUNDAMENTALS_REFERENCE",
      domains_complement: ["DR"],
      into_r_core: false,
      never_do: [
        "Do not generalize AAPL/JPM/XOM sample to all corporates",
        "Do not treat period-end values as known before filed date",
      ],
      notes: ["Firm-level sample fundamentals.", "filed ≠ period end."],
    },
    sofr_onrrp: {
      provider: "NY_Fed",
      role: "LIQUIDITY_REFERENCE",
      domains_complement: [],
      into_r_core: false,
      lambda: 0,
      notes: ["Existing separate liquidity layer.", "Not part of Equal Domain."],
    },
  },
  domain_role_summary: {
    DS: {
      core_calc: ["Board SLOOS standards/demand"],
      reference: [],
      deferred: ["FDIC", "Treasury", "SEC"],
    },
    DQ: {
      core_calc: ["Board H.8 C&I YoY/WoW"],
      reference: [],
      deferred: ["FDIC", "Treasury", "SEC"],
    },
    DR: {
      core_calc: ["Board CI delinquency/charge-off"],
      reference: ["FDIC industry NCL/charge-off aggregates", "SEC firm fundamentals sample"],
      deferred: ["Treasury"],
    },
  },
})

export function listCoreCalcFeatureIds() {
  return [...CORE_DATA_INTEGRATION_CATALOG.layers.board_core8.features]
}

export function assertBoardOnlyIntoRcore(featureId) {
  return listCoreCalcFeatureIds().includes(featureId)
}

/**
 * YDS product baseline freeze — Task 227.
 * Documents frozen product policy for CORE / PANIC / DBB / Home.
 * Does NOT mutate snapshots, formulas, or weights.
 */

import { PRODUCT_BASELINE_FREEZE } from "./researchBaselineFreeze.js"
import { RC_STATUS, FREE_DATA_FIRST_POLICY } from "./releaseCandidateFreeze.js"

export const YDS_PRODUCT_BASELINE_SCHEMA = "yds_product_baseline-1.0.0"

export const YDS_PANIC_BASELINE = Object.freeze({
  inputs_only: ["VIX", "CNN_FEAR_GREED", "PUT_CALL"],
  input_mode: "MANUAL_PREFERRED",
  formula: "PANIC_V2",
  hy_bbb_in_panic: false,
  auto_collect_must_not_replace_v2_inputs: true,
  note:
    "Legacy getFinalScore may still exist for older callers; official Panic Index uses getPanicScoreV2 only.",
})

export const YDS_DBB_BASELINE = Object.freeze({
  independent_buy_strategy: true,
  merge_core_panic_scores: false,
  core_auto_triggers_buy: false,
  panic_auto_triggers_buy: false,
})

export const YDS_HOME_BASELINE = Object.freeze({
  combine_core_panic_into_single_grade: false,
  show_engines_separately: true,
  uncalibrated_must_not_look_like_official_grade: true,
  research_scores_not_official: true,
})

export const YDS_FEATURE_COMPLETION = Object.freeze([
  {
    id: "CORE_TIP_CALC",
    status: "COMPLETE",
    note: "Board CORE 8 Equal Domain tip live",
  },
  {
    id: "CORE_PRODUCT_PROMOTION",
    status: "BLOCKED",
    note: "NOT_READY — external evidence / PIT / rights / approval",
  },
  {
    id: "PANIC_V2_MANUAL",
    status: "COMPLETE",
    note: "VIX/CNN/P-C manual triad + V2 scoring",
  },
  {
    id: "DBB_INDEPENDENT",
    status: "COMPLETE",
    note: "Buy signal independent of CORE/PANIC merge",
  },
  {
    id: "HOME_THREE_ENGINE",
    status: "COMPLETE",
    note: "Separate CORE / Panic / DBB presentation",
  },
  {
    id: "PROMOTION_GATES",
    status: "COMPLETE",
    note: "Registry + validator operational; verdict NOT_READY expected",
  },
  {
    id: "EXTERNAL_EVIDENCE",
    status: "PARTIAL",
    note: "Send-ready inquiries prepared; awaiting user send + replies",
  },
  {
    id: "STRICT_PIT",
    status: "BLOCKED",
    note: "Vintage panel missing",
  },
])

export function getYdsProductBaseline() {
  return {
    schema_version: YDS_PRODUCT_BASELINE_SCHEMA,
    task: 227,
    rc_status: RC_STATUS,
    product_promotion: "NOT_READY",
    free_data_first: FREE_DATA_FIRST_POLICY,
    core: {
      ...PRODUCT_BASELINE_FREEZE,
      role: "중장기 신용위험 분석 (Board Equal Domain)",
    },
    panic: YDS_PANIC_BASELINE,
    dbb: YDS_DBB_BASELINE,
    home: YDS_HOME_BASELINE,
    features: YDS_FEATURE_COMPLETION,
    docs: {
      product_baseline: "docs/yds-product-baseline.md",
      release_candidate: "docs/credit-cycle-release-candidate.md",
      promotion_gates: "docs/credit-cycle-product-promotion-gates.md",
      evidence: "docs/credit-cycle-evidence/",
      user_send: "docs/credit-cycle-evidence/USER-SEND-CHECKLIST.md",
    },
    into_product_mutation: false,
  }
}

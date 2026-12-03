/**
 * CORE calibration readiness — Task 220.
 * Evaluates whether Board tip + history can enter calibration research.
 * Never mutates R_core, domain scores, weights, or history series.
 */

import {
  CORE_DATA_INTEGRATION_CATALOG,
  CORE_INTEGRATION_SCHEMA,
} from "./coreDataIntegrationCatalog.js"

export const CALIBRATION_READINESS_SCHEMA = "core_calibration_readiness-1.0.0"

/**
 * @param {{
 *   coreSnapshot?: object | null,
 *   govReference?: object | null,
 *   domainHistory?: object | null,
 *   liquidity?: object | null,
 * }} input
 */
export function assessCoreCalibrationReadiness(input = {}) {
  const core = input.coreSnapshot?.core_risk || input.coreSnapshot || null
  const gov = input.govReference || null
  const hist = input.domainHistory || null
  const liq = input.liquidity || null

  const gates = []
  const push = (id, ok, detail, requiredFor) => {
    gates.push({ id, ok: Boolean(ok), detail, required_for: requiredFor })
  }

  const rCore = core?.R_core
  const ds = core?.domain_scores?.supply
  const dq = core?.domain_scores?.quantity
  const dr = core?.domain_scores?.realized
  const feedOk =
    (input.coreSnapshot?.feed_status || core?.feed_status) === "VERIFIED_PRODUCT_FEED"
  const domainsOk = [ds, dq, dr].every((v) => v != null && Number.isFinite(Number(v)))
  const features = core?.feature_scores_by_id || {}
  const featureIds = Object.keys(features)
  const tipObsOk =
    featureIds.length >= 8 &&
    featureIds.every((id) => {
      const row = features[id]
      return (
        row &&
        row.observation_value != null &&
        Number.isFinite(Number(row.observation_value)) &&
        row.observation_date
      )
    })

  push("BOARD_FEED_VERIFIED", feedOk, `feed_status=${input.coreSnapshot?.feed_status || core?.feed_status || "—"}`, [
    "calc",
    "calibration_research",
    "product",
  ])
  push(
    "DS_DQ_DR_TIP_PRESENT",
    domainsOk && rCore != null,
    `DS=${ds} DQ=${dq} DR=${dr} R_core=${rCore}`,
    ["calc", "calibration_research", "product"],
  )
  push(
    "EQUAL_DOMAIN_REPRO",
    domainsOk &&
      rCore != null &&
      Math.round((Number(ds) + Number(dq) + Number(dr)) / 3) === Number(rCore),
    "R_core === round((DS+DQ+DR)/3)",
    ["calc", "calibration_research", "product"],
  )
  push(
    "TIP_OBSERVATION_VALUES",
    tipObsOk,
    tipObsOk ? "Board tip observation_value/date present for CORE 8" : "missing tip observations",
    ["calibration_research", "product"],
  )
  push(
    "NOT_CALIBRATED_FLAG_PRESERVED",
    (core?.calibration_status || "NOT_CALIBRATED") === "NOT_CALIBRATED",
    core?.calibration_status || "NOT_CALIBRATED",
    ["product"],
  )
  push(
    "NON_STRICT_PIT_PRESERVED",
    (core?.pit_class || "NON_STRICT_PIT") === "NON_STRICT_PIT",
    core?.pit_class || "NON_STRICT_PIT",
    ["product"],
  )

  const histSeries = Array.isArray(hist?.series)
    ? hist.series
    : Array.isArray(hist?.rCoreSeries)
      ? hist.rCoreSeries
      : []
  const rCorePoints = histSeries.filter(
    (p) => p && p.R_core != null && Number.isFinite(Number(p.R_core)),
  )
  const histN = rCorePoints.length
  const histFirst = rCorePoints[0]?.as_of || rCorePoints[0]?.observation_date || null
  const histTip =
    rCorePoints.at(-1)?.as_of || rCorePoints.at(-1)?.observation_date || null
  push(
    "HISTORY_RCORE_COVERAGE",
    histN >= 80,
    `finite R_core points=${histN} first=${histFirst} tip=${histTip}`,
    ["calibration_research", "product"],
  )
  push(
    "CRISIS_ERA_SPAN",
    Boolean(histFirst && histFirst <= "2008-12-31" && histTip && histTip >= "2020-03-31"),
    `span ${histFirst || "—"} → ${histTip || "—"}`,
    ["calibration_research", "product"],
  )
  push(
    "STRICT_PIT",
    false,
    "Board release/vintage panel not attached — STRICT_PIT not proven",
    ["product"],
  )
  push(
    "PUBLICATION_DATE_PANEL",
    false,
    "publication_date largely null/unverified on Board tip features",
    ["product"],
  )
  push(
    "RIGHTS_C_PASS",
    false,
    "Board/FDIC/Treasury remain RIGHTS_CONDITIONAL for commercial product clearance",
    ["product"],
  )
  push(
    "WINDOW_WEIGHT_GRADE_CALIBRATED",
    false,
    "WINDOW/WEIGHT/GRADE still NOT_CALIBRATED by design",
    ["product"],
  )

  const govInto = gov?.into_r_core === true
  const govConnected = gov?.connected || gov?.providers || null
  push(
    "REF_NOT_MERGED_INTO_RCORE",
    !govInto,
    `gov.into_r_core=${gov?.into_r_core ?? false}`,
    ["calc", "calibration_research", "product"],
  )
  push(
    "FDIC_REF_AVAILABLE",
    Boolean(gov?.connected?.fdic || gov?.providers?.fdic?.ok),
    "FDIC cross-check layer present (reference only)",
    ["calibration_research"],
  )
  push(
    "TREASURY_REF_AVAILABLE",
    Boolean(gov?.connected?.treasury || gov?.providers?.treasury?.ok),
    "Treasury funding environment reference present",
    ["calibration_research"],
  )
  push(
    "SEC_REF_AVAILABLE",
    Boolean(gov?.connected?.sec || gov?.providers?.sec?.ok),
    "SEC sample fundamentals reference present",
    ["calibration_research"],
  )
  push(
    "LIQUIDITY_LAMBDA_ZERO",
    liq == null || liq.lambda === 0 || liq.r_core_includes_liquidity === false,
    `lambda=${liq?.lambda ?? 0}`,
    ["calc", "product"],
  )

  const required = (kind) => gates.filter((g) => g.required_for.includes(kind))
  const allOk = (kind) => required(kind).every((g) => g.ok)

  const calcReady = allOk("calc")
  // Calibration research can start if calc + history + tip obs + ref isolation hold,
  // even while STRICT_PIT / rights / rights calibration remain false.
  const calibrationResearchGates = required("calibration_research").filter(
    (g) =>
      ![
        "STRICT_PIT",
        "PUBLICATION_DATE_PANEL",
        "RIGHTS_C_PASS",
        "WINDOW_WEIGHT_GRADE_CALIBRATED",
      ].includes(g.id),
  )
  // Note: STRICT_PIT etc. are product-only; calibration_research list includes research gates only in push() above.
  const calibrationResearchReady = calibrationResearchGates.every((g) => g.ok)
  const productReady = allOk("product")

  const missingForProduct = required("product")
    .filter((g) => !g.ok)
    .map((g) => ({ id: g.id, detail: g.detail }))

  const missingForCalibrationStart = calibrationResearchGates
    .filter((g) => !g.ok)
    .map((g) => ({ id: g.id, detail: g.detail }))

  let verdict = "NOT_READY"
  let verdict_ko = "보정·제품화 모두 미준비"
  if (productReady) {
    verdict = "PRODUCT_SCORE_READY"
    verdict_ko = "공식 제품 점수 승격 가능 (현재 게이트상 도달 불가 예상)"
  } else if (calibrationResearchReady && calcReady) {
    verdict = "CALIBRATION_RESEARCH_READY"
    verdict_ko =
      "Board Equal Domain 보정 연구 시작 가능 · 공식 제품 점수 승격은 아직 불가"
  } else if (calcReady) {
    verdict = "CALC_ONLY"
    verdict_ko = "현재 tip 계산은 가능하나 보정 연구 게이트 미충족"
  }

  return {
    schema_version: CALIBRATION_READINESS_SCHEMA,
    catalog_schema: CORE_INTEGRATION_SCHEMA,
    assessed_at: new Date().toISOString(),
    into_r_core_policy: CORE_DATA_INTEGRATION_CATALOG.into_r_core_policy,
    catalog: CORE_DATA_INTEGRATION_CATALOG.domain_role_summary,
    tip: {
      as_of: core?.as_of || null,
      retrieval_date: core?.retrieval_date || null,
      DS: ds ?? null,
      DQ: dq ?? null,
      DR: dr ?? null,
      R_core: rCore ?? null,
      calibration_status: core?.calibration_status || "NOT_CALIBRATED",
      pit_class: core?.pit_class || "NON_STRICT_PIT",
      feed_status: input.coreSnapshot?.feed_status || core?.feed_status || null,
    },
    history: {
      r_core_n: histN,
      first: histFirst,
      tip: histTip,
      pit_class: hist?.quality?.pit_class || hist?.pit_class || "NON_STRICT_PIT",
    },
    reference_layers: {
      fdic: Boolean(gov?.connected?.fdic || gov?.providers?.fdic?.ok),
      treasury: Boolean(gov?.connected?.treasury || gov?.providers?.treasury?.ok),
      sec: Boolean(gov?.connected?.sec || gov?.providers?.sec?.ok),
      sofr_onrrp: Boolean(liq),
      into_r_core: Boolean(govInto),
    },
    gates,
    readiness: {
      core_calc_inputs: calcReady,
      calibration_research: calibrationResearchReady && calcReady,
      product_score_promotion: productReady,
    },
    verdict,
    verdict_ko,
    missing_for_calibration_start: missingForCalibrationStart,
    missing_for_product_promotion: missingForProduct,
    next_implementation: [
      "Freeze Board CORE 8 as sole Equal Domain inputs (done)",
      "Calibration research + robustness harness complete (Task 221–222) — optimal=NONE",
      "Run promotion gate validator: node scripts/credit-cycle-validate-promotion-gates.mjs",
      "Keep FDIC/Treasury/SEC as non-additive cross-check / environment / fundamentals",
      "Attach Board publication/vintage panel before any STRICT_PIT claim",
      "Do not clear NOT_CALIBRATED until promotion gates PASS with real evidence",
      "See docs/credit-cycle-product-promotion-gates.md",
    ],
    scores_unchanged: true,
    notes: [
      "This assessment does not modify DS/DQ/DR/R_core.",
      "Reference layers must remain into_r_core=false.",
      "No backtest returns or performance figures are produced here.",
    ],
  }
}

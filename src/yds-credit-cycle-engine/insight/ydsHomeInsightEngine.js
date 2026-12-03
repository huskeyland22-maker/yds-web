/**
 * 95–97 — Home / AI insight engine from computed fields only (no LLM, no invented facts).
 */

import { explainCoreRisk } from "../explain/explainCoreRisk.js"
import {
  classifyPanicCreditCombo,
  flagHighCredit,
  flagHighPanic,
  PANIC_INPUTS_ONLY,
} from "../strategy/panicCreditContract.js"
import { buildIntegratedCreditAnalysis } from "../integration/buildIntegratedCreditAnalysis.js"

export function buildHomeInsightBundle({
  coreRisk = null,
  softState = null,
  coreSeries = [],
  panicScore = null,
  panicInputs = null,
  adjustmentConditions = null,
  panicBuyConditions = null,
} = {}) {
  const integrated = buildIntegratedCreditAnalysis({
    coreRisk,
    softState,
    coreSeries,
  })
  const explain = explainCoreRisk(coreRisk || {})
  const combo = classifyPanicCreditCombo({
    creditHigh: flagHighCredit(coreRisk?.R_core),
    panicHigh: flagHighPanic(panicScore),
    creditAvailable: coreRisk?.R_core != null,
    panicAvailable: panicScore != null,
  })

  const softLabel = integrated.CYCLE_STATE?.soft_state ?? "NOT_AVAILABLE"

  return {
    schema_version: "yds_home_insight-0.2.0",
    combined_score: null,
    buy_amount: null,
    allocation: null,
    CREDIT_CYCLE: integrated.CREDIT_RISK,
    CYCLE_STATE: integrated.CYCLE_STATE,
    // 107 — normalized home data model aliases
    credit_cycle: integrated.CREDIT_RISK,
    panic_index: {
      score: panicScore,
      inputs_allowed: PANIC_INPUTS_ONLY,
      inputs_present: panicInputs ? Object.keys(panicInputs) : [],
      hy_bbb_forbidden: true,
    },
    adjustment_buy: adjustmentConditions || { status: "NOT_CALIBRATED" },
    panic_buy: panicBuyConditions || { status: "NOT_CALIBRATED" },
    integrated_insight: null, // reserved — no calibrated combined formula
    source_metadata: integrated.source_metadata || null,
    limitations: explain.limits || [],
    PANIC: {
      score: panicScore,
      inputs_allowed: PANIC_INPUTS_ONLY,
      inputs_present: panicInputs ? Object.keys(panicInputs) : [],
      hy_bbb_forbidden: true,
    },
    COMBO: combo,
    STRATEGIES: {
      adjustment: adjustmentConditions || { status: "NOT_CALIBRATED" },
      panic_buy: panicBuyConditions || { status: "NOT_CALIBRATED" },
    },
    AI_INSIGHT: {
      summary: summarize(coreRisk, panicScore, combo, softLabel),
      risk_up: explain.rise_drivers,
      risk_down: explain.ease_drivers,
      recent_change: integrated.persistence?.last_2q || null,
      credit_cycle: integrated.CYCLE_STATE,
      soft_state: softLabel,
      domains: {
        supply: coreRisk?.domain_scores?.supply ?? null,
        quantity: coreRisk?.domain_scores?.quantity ?? null,
        realized: coreRisk?.domain_scores?.realized ?? null,
      },
      panic: combo.code,
      signal_conflict: combo.code?.includes("CREDIT_HIGH_PANIC_LOW") ||
        combo.code?.includes("CREDIT_LOW_PANIC_HIGH")
        ? combo.code
        : null,
      strategy_note: combo.guidance,
      adjustment_status: adjustmentConditions?.status || "NOT_CALIBRATED",
      panic_buy_status: panicBuyConditions?.status || "NOT_CALIBRATED",
      watch_next: [
        "SLOOS standards/demand next print",
        "H.8 C&I YoY",
        "Delinquency / Charge-off",
        "Panic triad (VIX, F&G, Put/Call)",
      ],
      limits: explain.limits,
    },
    data_confidence: integrated.DATA_CONFIDENCE,
  }
}

function summarize(coreRisk, panicScore, combo, softLabel = "NOT_AVAILABLE") {
  if (coreRisk?.R_core == null && panicScore == null) {
    return "신용·패닉 데이터 부족 — 통합 판단을 보류합니다."
  }
  return `CORE R_core=${coreRisk?.R_core ?? "null"} · Soft=${softLabel} · Panic=${panicScore ?? "null"} · combo=${combo.code}`
}

/** 98 — Report section contracts (generators fill from bundle). */
export function buildReportTemplates(bundle) {
  return {
    daily_briefing: {
      title: "일일 시장 위험 브리핑",
      body_from: ["AI_INSIGHT.1_summary", "COMBO", "data_confidence"],
    },
    credit_cycle_report: {
      title: "신용 사이클 분석 리포트",
      body_from: ["CREDIT_CYCLE", "CYCLE_STATE", "AI_INSIGHT"],
    },
    panic_report: {
      title: "패닉 분석 리포트",
      body_from: ["PANIC", "COMBO"],
    },
    bottom_buy_report: {
      title: "저점 매수 전략 리포트",
      body_from: ["STRATEGIES", "COMBO"],
      auto_amount: null,
    },
    integrated_report: {
      title: "통합 투자 환경 리포트",
      body_from: ["AI_INSIGHT", "COMBO", "data_confidence"],
      combined_score: bundle?.combined_score ?? null,
    },
  }
}

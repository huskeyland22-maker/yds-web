/**
 * 90–92 — Panic × Credit Cycle contract (no engine mutation, no HY/BBB in Panic).
 */

export const PANIC_INPUTS_ONLY = Object.freeze(["VIX", "CNN_FEAR_GREED", "PUT_CALL"])

export function assertPanicInputs(inputs) {
  const keys = Object.keys(inputs || {})
  for (const k of keys) {
    if (k === "HY" || k === "BBB" || k === "hy" || k === "bbb") {
      throw new Error("HY/BBB must not be included in Panic Index inputs")
    }
  }
  return true
}

/**
 * Qualitative combination — no combined numeric score.
 */
export function classifyPanicCreditCombo({
  creditHigh = null,
  panicHigh = null,
  creditAvailable = true,
  panicAvailable = true,
} = {}) {
  if (!creditAvailable || !panicAvailable || creditHigh == null || panicHigh == null) {
    return {
      code: "INSUFFICIENT_DATA",
      combined_score: null,
      guidance:
        "데이터 부족 — 통합 점수를 생성하지 않습니다. 각 엔진을 따로 확인하세요.",
    }
  }
  if (creditHigh && panicHigh) {
    return {
      code: "CREDIT_HIGH_PANIC_HIGH",
      combined_score: null,
      guidance:
        "신용 위험과 시장 공포가 동시에 높음 — 조건 확인 후 신중. 자동 매수 금액 없음.",
    }
  }
  if (creditHigh && !panicHigh) {
    return {
      code: "CREDIT_HIGH_PANIC_LOW",
      combined_score: null,
      guidance:
        "신용 압력은 있으나 공포는 낮음 — 신용 사이클 신호를 우선 관찰. 패닉 매수 조건과 혼동 금지.",
    }
  }
  if (!creditHigh && panicHigh) {
    return {
      code: "CREDIT_LOW_PANIC_HIGH",
      combined_score: null,
      guidance:
        "공포는 높고 신용 점수는 상대적으로 낮음 — 패닉 매수 후보 검토, 신용 악화 여부 재확인.",
    }
  }
  return {
    code: "CREDIT_LOW_PANIC_LOW",
    combined_score: null,
    guidance: "두 축 모두 낮은 편 — 강제 진입 신호 없음.",
  }
}

export function buildStrategyRoles() {
  return {
    adjustment_buy: {
      inputs: ["core_risk", "soft_state", "market_drawdown_context"],
      panic_inputs: false,
      thresholds: "NOT_CALIBRATED",
    },
    panic_buy: {
      inputs: [...PANIC_INPUTS_ONLY],
      hy_bbb: false,
      thresholds: "NOT_CALIBRATED",
    },
    merge_scores: false,
  }
}

/** Heuristic high flags — research only, not operational cuts. */
export function flagHighCredit(R_core) {
  if (R_core == null) return null
  return R_core >= 60
}

export function flagHighPanic(panicScore) {
  if (panicScore == null) return null
  return panicScore >= 60
}

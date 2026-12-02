/**
 * Investor-facing copy for Credit Cycle overview/detail.
 * Does not change scores, formulas, or λ. Technical codes stay in detail/risk.
 */

export const FEATURE_SHORT_KEY = {
  CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM: "STANDARDS_LM",
  CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL: "STANDARDS_SMALL",
  CREDIT_SUPPLY_SLOOS_CI_DEMAND_LARGE_MEDIUM: "DEMAND_LM",
  CREDIT_SUPPLY_SLOOS_CI_DEMAND_SMALL: "DEMAND_SMALL",
  CREDIT_QUANTITY_H8_CI_LOANS_SA: "H8_LEVEL_GROWTH",
  CREDIT_QUANTITY_H8_CI_YOY_52W: "H8_YOY",
  CREDIT_REALIZED_CI_DELINQUENCY_SA: "DELINQUENCY",
  CREDIT_REALIZED_CI_CHARGEOFF_SA: "CHARGEOFF",
}

export const FEATURE_INVESTOR_META = {
  CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM: {
    title: "대·중견기업 대출 기준",
    means: "은행이 대·중견기업 C&I 대출 기준을 얼마나 강화·완화했는지 봅니다.",
    high: "대출 기준 강화 쪽으로 기울면 신용 공급이 빡빡해질 수 있습니다.",
    low: "대출 기준 완화 쪽이면 공급 여건이 상대적으로 우호적일 수 있습니다.",
    limit: "설문 기반(SLOOS)이며 실제 대출 실행량과 시차가 있습니다.",
  },
  CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL: {
    title: "소기업 대출 기준",
    means: "소기업 C&I 대출 기준 강화·완화 방향입니다.",
    high: "소기업 쪽 대출 문턱이 높아진 신호로 읽을 수 있습니다.",
    low: "소기업 대출 기준이 상대적으로 완화 쪽일 수 있습니다.",
    limit: "대·중견과 소기업 기준은 따로 봅니다. 하나로 합치지 않습니다.",
  },
  CREDIT_SUPPLY_SLOOS_CI_DEMAND_LARGE_MEDIUM: {
    title: "대·중견기업 대출 수요",
    means: "대·중견기업의 대출 수요 변화입니다. 공급(기준)과 다른 개념입니다.",
    high: "수요가 약화되는 쪽이면 기업 자금 수요 위축 신호로 해석할 수 있습니다.",
    low: "수요 위축 압력이 상대적으로 약한 편일 수 있습니다.",
    limit: "수요 약화 ≠ 즉시 부실. 기준 강화와 혼동하지 않습니다.",
  },
  CREDIT_SUPPLY_SLOOS_CI_DEMAND_SMALL: {
    title: "소기업 대출 수요",
    means: "소기업 대출 수요 변화입니다.",
    high: "소기업 자금 수요가 약해지는 쪽으로 기울 수 있습니다.",
    low: "소기업 수요 위축이 상대적으로 제한적일 수 있습니다.",
    limit: "수요와 대출 기준은 별도 신호입니다.",
  },
  CREDIT_QUANTITY_H8_CI_LOANS_SA: {
    title: "C&I 대출 잔액 성장",
    means: "은행 C&I 대출 잔액의 성장 압력(위험 점수)입니다.",
    high: "대출 규모 쪽 위험 점수가 높으면 성장 둔화·위축 압력이 크다는 쪽입니다.",
    low: "대출 규모 쪽 압력이 상대적으로 낮은 편입니다.",
    limit: "잔액 증가만으로 신용위험이 낮다고 보지 않습니다.",
  },
  CREDIT_QUANTITY_H8_CI_YOY_52W: {
    title: "C&I 대출 전년비 변화",
    means: "C&I 대출의 전년 대비 변화 방향(위험 점수)입니다.",
    high: "전년비 성장이 둔화·위축되는 쪽이면 주의가 필요합니다.",
    low: "전년비 성장 압력이 상대적으로 완화 쪽일 수 있습니다.",
    limit: "전년비 둔화만으로 위기를 단정하지 않습니다.",
  },
  CREDIT_REALIZED_CI_DELINQUENCY_SA: {
    title: "C&I 연체율",
    means: "기업 대출의 연체율 악화 압력입니다. 상환이 늦어지는지 봅니다.",
    high: "연체 압력이 높으면 실제 상환 여건이 나빠지고 있을 수 있습니다.",
    low: "연체 압력이 상대적으로 낮은 편입니다.",
    limit: "연체 ≠ 상각. 상각률과 같은 의미로 보지 않습니다.",
  },
  CREDIT_REALIZED_CI_CHARGEOFF_SA: {
    title: "C&I 상각률",
    means: "금융기관이 인식한 대출 손실(상각) 압력입니다.",
    high: "상각 압력이 높으면 실현된 손실이 커지고 있을 수 있습니다.",
    low: "상각 압력이 상대적으로 낮은 편입니다.",
    limit: "상각은 연체보다 늦은 단계의 손실 인식입니다.",
  },
}

export function investorDomainStatus(score) {
  if (score == null || !Number.isFinite(Number(score))) {
    return { label: "데이터 부족", tone: "muted" }
  }
  const s = Number(score)
  if (s >= 70) return { label: "높은 위험 신호", tone: "red" }
  if (s >= 45) return { label: "주의", tone: "yellow" }
  return { label: "상대적 안정", tone: "green" }
}

export function scoreDirection(current, previous) {
  if (current == null || previous == null) {
    return { label: "비교 보류", detail: "이전 관측값이 없어 변화를 계산하지 않습니다." }
  }
  const delta = Number(current) - Number(previous)
  if (!Number.isFinite(delta)) {
    return { label: "비교 보류", detail: "변화율을 산출할 수 없습니다." }
  }
  if (Math.abs(delta) < 0.5) {
    return { label: "큰 변화 없음", detail: `직전 대비 ${delta > 0 ? "+" : ""}${delta.toFixed(0)}점` }
  }
  if (delta > 0) {
    return { label: "위험 점수 상승", detail: `직전 대비 +${delta.toFixed(0)}점` }
  }
  return { label: "위험 점수 하락", detail: `직전 대비 ${delta.toFixed(0)}점` }
}

export function interpretFeatureForInvestor(featureId, score) {
  const meta = FEATURE_INVESTOR_META[featureId]
  if (!meta) return { easy: "참고 지표", meaning: "—", limit: "—" }
  const s = score == null ? null : Number(score)
  const toneLine =
    s == null
      ? "점수 산출 불가"
      : s >= 70
        ? meta.high
        : s >= 45
          ? `${meta.high} (중간 구간 · 단정 금지)`
          : meta.low
  return {
    easy: meta.means,
    meaning: toneLine,
    limit: meta.limit,
    title: meta.title,
  }
}

export function buildInvestorConflictNote(conflicts = []) {
  const codes = conflicts.map((c) => c?.code || c).filter(Boolean)
  if (codes.includes("SUPPLY_QUANTITY_CONFLICT")) {
    return "신용 공급과 대출 규모 지표의 방향이 서로 다릅니다."
  }
  if (codes.length) {
    return "일부 신용 지표의 방향이 서로 다릅니다. 단일 국면으로 단정하지 않습니다."
  }
  return null
}

export function overviewBannerNote({ uncalibrated, dateSplit, asOfIntegrity = null }) {
  const parts = []
  if (uncalibrated) parts.push("현재 점수는 참고용이며 확정 위험등급이 아닙니다.")
  if (dateSplit?.core_observation) {
    parts.push(`관측 기준일 ${dateSplit.core_observation}`)
  }
  if (
    dateSplit?.core_retrieval &&
    dateSplit?.core_observation &&
    dateSplit.core_retrieval !== dateSplit.core_observation
  ) {
    parts.push(
      `수집일 ${dateSplit.core_retrieval} (관측일과 다름 · 최신 실시간으로 오인 금지)`,
    )
  } else if (dateSplit?.core_retrieval && !dateSplit?.core_observation) {
    parts.push("관측일 미확인 — 수집일을 기준일로 대체하지 않음")
  }
  if (asOfIntegrity?.freshness === "STALE") {
    parts.push(asOfIntegrity.labels?.freshness_ko || "관측 시점이 수집보다 이전")
  } else if (asOfIntegrity?.freshness === "RECONSTRUCTED") {
    parts.push("재구성/연구 참고 데이터")
  } else if (asOfIntegrity?.freshness === "UNKNOWN") {
    parts.push("신선도 미확인")
  } else if (asOfIntegrity?.freshness === "CURRENT") {
    parts.push("관측·수집일 정합")
  } else if (asOfIntegrity?.freshness === "UNAVAILABLE") {
    parts.push("CORE 데이터 없음")
  }
  if (asOfIntegrity?.flags?.non_strict_pit) {
    parts.push("NON_STRICT_PIT")
  }
  if (dateSplit?.sofr_observation || dateSplit?.on_rrp_observation) {
    parts.push("단기 유동성 지표 기준일은 신용 지표와 다를 수 있습니다.")
  }
  return parts.join(" · ")
}

/**
 * Task 176 — always-visible CORE data-trust chip (display only).
 * Reuses Task 174 as_of_integrity; does not invent freshness policy.
 *
 * @param {object|null|undefined} asOfIntegrity
 * @returns {{ code: string, label: string, tone: string, hint: string }}
 */
export function coreDataTrustChip(asOfIntegrity = null) {
  const code = String(asOfIntegrity?.freshness || "UNKNOWN")
  const labelKo = asOfIntegrity?.labels?.freshness_ko || null
  const nonStrict = Boolean(asOfIntegrity?.flags?.non_strict_pit)
  const reconstructed = Boolean(asOfIntegrity?.flags?.reconstructed)

  /** @type {Record<string, { label: string, tone: string, hint: string }>} */
  const map = {
    CURRENT: {
      label: labelKo || "정상(정합)",
      tone: "ok",
      hint: "관측일과 수집일이 같아 최신 관측으로 표시합니다.",
    },
    STALE: {
      label: labelKo || "오래됨(STALE)",
      tone: "stale",
      hint: "관측일이 수집일보다 이전입니다. 최근 수집만으로 최신 데이터로 보지 마세요.",
    },
    RECONSTRUCTED: {
      label: labelKo || "재구성",
      tone: "recon",
      hint: "재구성·연구 참고 데이터입니다. 실시간 관측과 구분합니다.",
    },
    UNAVAILABLE: {
      label: labelKo || "데이터 없음",
      tone: "missing",
      hint: "CORE 관측을 표시할 수 없습니다.",
    },
    UNKNOWN: {
      label: labelKo || "상태 미확인",
      tone: "unknown",
      hint: "관측·수집 기준을 확인하지 못했습니다.",
    },
  }

  const base = map[code] || map.UNKNOWN
  const extras = []
  if (reconstructed && code !== "RECONSTRUCTED") extras.push("재구성")
  if (nonStrict) extras.push("NON_STRICT_PIT")
  return {
    code,
    label: extras.length ? `${base.label} · ${extras.join(" · ")}` : base.label,
    tone: base.tone,
    hint: base.hint,
  }
}

/** Role line for CORE screens (Task 176). */
export const CORE_ROLE_LINE = "중장기 신용 여건과 구조적 위험을 분석합니다."

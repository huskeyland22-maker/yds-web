/**
 * YDS 인사이트 대시보드 표시 모델 — 합산 점수 없음, license-safe만.
 * CORE를 주 엔진으로 표시하고 CCI는 보조다.
 */
import { REGIME_SCORE_BANDS_HYPOTHESIS } from "../../../src/credit-cycle/config.js"
import { REGIME_GUIDE } from "../credit-cycle/creditCycleContent.js"
import { resolvePanicIndexStatus } from "../utils/tradingScores.js"
import { resolveHomeRegimeLabel } from "./ydsHomeSummaryEngine.js"

const CREDIT_STAGE_BAR = [
  { id: "low", label: "안정" },
  { id: "below_avg", label: "정상" },
  { id: "watch", label: "경계" },
  { id: "elevated", label: "경고" },
  { id: "extreme", label: "위기" },
]

const REGIME_KO = {
  Expansion: "확장 국면",
  Overheating: "과열 국면",
  Tightening: "긴축 국면",
  Crisis: "위기 국면",
  Recovery: "회복 국면",
}

function rCoreOf(coreRisk) {
  const n = Number(coreRisk?.R_core)
  return Number.isFinite(n) ? n : null
}

/**
 * 홈 히어로 통합 게이지 — combined_score는 항상 null.
 * Panic/CORE 숫자를 게이지 중앙에 올리지 않는다.
 * @param {{ bands?: unknown[] } | null | undefined} [panicGauge]
 */
export function buildInsightCombinedGaugeModel(_panicGauge = null) {
  return {
    axis: "combined",
    ready: false,
    loading: false,
    score: null,
    scoreDisplay: "—",
    unit: "",
    deg: null,
    stageLabel: null,
    stageColor: null,
    stageBlurb: null,
    asOf: null,
    // 통합 점수 미확정 시 구간 범례를 숫자처럼 오해하지 않도록 비움
    bands: [],
    footnotes: [],
    emptyLabel: "미확정",
    emptyHint: "통합 점수는 아직 확정되지 않았습니다. CORE와 패닉을 합산하지 않습니다.",
    emptyScoreDisplay: "미확정",
    emptyStageLabel: "시장 위험 지수",
  }
}

function creditToneFromScore(score) {
  if (score == null) return "muted"
  if (score >= 80) return "bad"
  if (score >= 60) return "warn"
  if (score >= 40) return "caution"
  return "good"
}

function phaseFromCoreOrPanic(coreRisk, credit, panicGauge) {
  const r = rCoreOf(coreRisk)
  if (r != null) {
    const uncal = coreRisk?.calibration_status === "NOT_CALIBRATED" || !coreRisk?.risk_grade
    if (uncal) {
      return { phaseLabel: "시장 국면 미확정", phaseTone: "muted" }
    }
    // 시장 개요 4국면(확장·정상·조정·패닉) — 신용 5단계 바(안정~위기)와 라벨은 분리 유지
    if (r >= 80) return { phaseLabel: "패닉 국면", phaseTone: "bad" }
    if (r >= 60) return { phaseLabel: "조정 국면", phaseTone: "warn" }
    if (r >= 40) return { phaseLabel: "정상 국면", phaseTone: "caution" }
    return { phaseLabel: "확장 국면", phaseTone: "good" }
  }
  const regime = resolveHomeRegimeLabel(credit?.regime)
  if (credit?.cci != null && regime) {
    return {
      phaseLabel: REGIME_KO[regime] || regime,
      phaseTone: creditToneFromScore(credit.cci),
    }
  }
  if (panicGauge?.ready && panicGauge.score != null) {
    if (panicGauge.score >= 60) return { phaseLabel: "패닉 국면", phaseTone: "bad" }
    if (panicGauge.score >= 40) return { phaseLabel: "조정 국면", phaseTone: "warn" }
    if (panicGauge.score >= 20) return { phaseLabel: "정상 국면", phaseTone: "neutral" }
    return { phaseLabel: "확장 국면", phaseTone: "good" }
  }
  return { phaseLabel: "데이터 확인 중", phaseTone: "muted" }
}

/**
 * @param {ReturnType<import("./ydsHomeSummaryEngine.js").buildHomeCreditSummary>} credit
 * @param {ReturnType<import("./ydsPositionGaugeModel.js").buildPanicPositionGaugeModel>} panicGauge
 * @param {ReturnType<import("./ydsHomeSummaryEngine.js").buildHomeEtfDbbSummary>} etf
 * @param {object | null} [coreRisk]
 */
export function buildInsightHeroCopy(credit, panicGauge, etf, coreRisk = null) {
  const phase = phaseFromCoreOrPanic(coreRisk, credit, panicGauge)
  const regime = resolveHomeRegimeLabel(credit?.regime)
  const guide = REGIME_GUIDE.find((g) => g.id === regime)
  const r = rCoreOf(coreRisk)
  const uncal =
    coreRisk?.calibration_status === "NOT_CALIBRATED" || !coreRisk?.risk_grade

  if (r != null) {
    return {
      phaseLabel: phase.phaseLabel,
      phaseTone: phase.phaseTone,
      lead: uncal
        ? "CORE는 중장기 신용위험을 보는 미보정 연구용 참고 축입니다. 공식 투자 위험 점수나 시장 국면으로 확정하지 않습니다."
        : "중장기 신용위험(CORE)과 단기 공포(Panic)를 분리해 확인하세요.",
      detail:
        etf?.candidateCount > 0
          ? "DBB 매수 후보는 실행 힌트일 뿐이며 CORE·Panic 위험을 상쇄하지 않습니다."
          : guide?.investorCheck || "세 축 점수를 평균·합산하지 않습니다.",
    }
  }

  if (credit?.cci != null && regime) {
    return {
      phaseLabel: phase.phaseLabel,
      phaseTone: phase.phaseTone,
      lead: guide?.meaning || "신용 사이클 국면을 확인하세요.",
      detail: guide?.investorCheck || "CORE가 우선이며 CCI는 보조 참고입니다.",
    }
  }

  if (panicGauge?.ready && panicGauge.stageLabel) {
    return {
      phaseLabel: phase.phaseLabel,
      phaseTone: phase.phaseTone,
      lead: panicGauge.stageBlurb || "시장 공포 지표를 확인하세요.",
      detail: "신용 사이클과 합산하지 않습니다.",
    }
  }

  return {
    phaseLabel: "데이터 확인 중",
    phaseTone: "muted",
    lead: "축별 데이터가 충분할 때 국면 설명을 표시합니다.",
    detail: "임의 통합 판단을 만들지 않습니다.",
  }
}

/**
 * @param {ReturnType<import("./ydsHomeSummaryEngine.js").buildHomeCreditSummary>} credit
 * @param {ReturnType<import("./ydsPositionGaugeModel.js").buildPanicPositionGaugeModel>} panicGauge
 * @param {ReturnType<import("./ydsHomeSummaryEngine.js").buildHomeEtfDbbSummary>} etf
 * @param {object | null} [coreRisk]
 */
export function buildInsightStatusPills(credit, panicGauge, etf, coreRisk = null) {
  const r = rCoreOf(coreRisk)
  const creditPill = (() => {
    if (credit?.loading) return { id: "credit", label: "CORE 중장기", value: "로딩", tone: "muted" }
    if (r != null) {
      const uncal = coreRisk?.calibration_status === "NOT_CALIBRATED" || !coreRisk?.risk_grade
      if (uncal) {
        return {
          id: "credit",
          label: "CORE 중장기",
          value: "미보정 참고",
          tone: "caution",
        }
      }
      const band = CREDIT_STAGE_BAR.find((b) => {
        const src = REGIME_SCORE_BANDS_HYPOTHESIS.find((x) => x.id === b.id)
        return src && r >= src.min && r <= src.max
      })
      return {
        id: "credit",
        label: "CORE 중장기",
        value: band?.label || "확인",
        tone: creditToneFromScore(r),
      }
    }
    if (credit?.cci == null) return { id: "credit", label: "CORE 중장기", value: "대기", tone: "muted" }
    const band = CREDIT_STAGE_BAR.find((b) => {
      const src = REGIME_SCORE_BANDS_HYPOTHESIS.find((x) => x.id === b.id)
      return src && credit.cci >= src.min && credit.cci <= src.max
    })
    return {
      id: "credit",
      label: "CORE 중장기",
      value: band?.label || "확인",
      tone: creditToneFromScore(credit.cci),
    }
  })()

  const fearPill = (() => {
    if (!panicGauge?.ready || panicGauge.score == null) {
      return { id: "fear", label: "Panic 단기", value: "데이터 미확정", tone: "muted" }
    }
    const score = panicGauge.score
    let value = panicGauge.stageLabel || "확인"
    if (score < 20) value = "안정"
    else if (score < 40) value = "중립"
    else if (score < 60) value = "경계"
    else if (score < 80) value = "공포"
    else value = "패닉"
    return {
      id: "fear",
      label: "Panic 단기",
      value,
      tone: panicTone(score),
    }
  })()

  const dbbPill = (() => {
    if (etf?.loading) return { id: "dbb", label: "DBB 실행", value: "로딩", tone: "muted" }
    if (!etf?.ready) return { id: "dbb", label: "DBB 실행", value: "없음", tone: "muted" }
    if (etf.candidateCount > 0) {
      return { id: "dbb", label: "DBB 실행", value: "관심", tone: "good" }
    }
    if (etf.watchCount > 0) {
      return { id: "dbb", label: "DBB 실행", value: "관찰", tone: "good" }
    }
    return { id: "dbb", label: "DBB 실행", value: "관망", tone: "neutral" }
  })()

  return [creditPill, fearPill, dbbPill]
}

/**
 * @param {ReturnType<import("./ydsHomeSummaryEngine.js").buildHomeCreditSummary>} credit
 * @param {object | null} [coreRisk]
 */
export function buildInsightCreditStageBar(credit, coreRisk = null) {
  const score = rCoreOf(coreRisk) ?? credit?.cci
  const activeId =
    score == null
      ? null
      : REGIME_SCORE_BANDS_HYPOTHESIS.find((b) => score >= b.min && score <= b.max)?.id || null

  return CREDIT_STAGE_BAR.map((stage) => ({
    ...stage,
    active: stage.id === activeId,
  }))
}

/**
 * @param {ReturnType<import("./ydsHomeSummaryEngine.js").buildHomeCreditSummary>} credit
 * @param {ReturnType<import("./ydsPositionGaugeModel.js").buildPanicPositionGaugeModel>} panicGauge
 * @param {object | null} [coreRisk]
 */
export function buildInsightPhaseGuide(credit, panicGauge, coreRisk = null) {
  const steps = [
    { id: "expansion", label: "확장" },
    { id: "normal", label: "정상" },
    { id: "adjust", label: "조정" },
    { id: "panic", label: "패닉" },
  ]

  return {
    steps: steps.map((s) => ({ ...s, active: false })),
    currentLabel: "미확정",
    strategy:
      "개념 단계 안내용입니다. 검증된 심리·밸류에이션 근거와 위치 산식이 아직 없어 현재 시장 국면을 확정하지 않습니다.",
  }
}

/**
 * @param {object | null | undefined} portfolio
 * @param {boolean} isLoggedIn
 * @param {number | null} cashAmount
 */
export function buildInsightPortfolioCard(portfolio, isLoggedIn, cashAmount) {
  const rows = Array.isArray(portfolio?.rows)
    ? portfolio.rows
    : Array.isArray(portfolio?.holdings)
      ? portfolio.holdings
      : []

  if (!isLoggedIn) {
    return {
      mode: "guest",
      title: "내 포트폴리오",
      subtitle: "보유 현황과 수익률",
      body: "로그인하면 실제 보유·수익률을 확인할 수 있습니다.",
      holdingCount: 0,
      totalReturnPct: null,
      totalValue: null,
      unrealizedPnl: null,
      cashPct: null,
      showNumbers: false,
    }
  }

  if (!rows.length) {
    return {
      mode: "empty",
      title: "내 포트폴리오",
      subtitle: "보유 현황과 수익률",
      body: "등록된 보유가 없습니다. 포트폴리오에서 계좌를 확인하세요.",
      holdingCount: 0,
      totalReturnPct: null,
      totalValue: null,
      unrealizedPnl: null,
      cashPct: cashAmount > 0 ? portfolio?.cashPct ?? null : null,
      showNumbers: false,
    }
  }

  const unrealized =
    portfolio?.unrealizedPnl != null && Number.isFinite(portfolio.unrealizedPnl)
      ? portfolio.unrealizedPnl
      : portfolio?.totalPnl != null && Number.isFinite(portfolio.totalPnl)
        ? portfolio.totalPnl
        : null

  return {
    mode: "ready",
    title: "내 포트폴리오",
    subtitle: "보유 현황과 수익률",
    body: null,
    holdingCount: rows.length,
    totalReturnPct:
      portfolio?.totalReturnPct != null && Number.isFinite(portfolio.totalReturnPct)
        ? portfolio.totalReturnPct
        : null,
    totalValue:
      portfolio?.totalValue != null && Number.isFinite(portfolio.totalValue)
        ? portfolio.totalValue
        : null,
    unrealizedPnl: unrealized,
    cashPct: portfolio?.cashPct ?? null,
    showNumbers: true,
  }
}

function panicTone(score) {
  const st = resolvePanicIndexStatus(score)
  if (!st) return "muted"
  if (score >= 60) return "bad"
  if (score >= 40) return "warn"
  if (score >= 20) return "neutral"
  return "good"
}

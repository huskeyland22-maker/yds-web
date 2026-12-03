/**
 * 저점 매수 전략(DBB) — 표시용 카피·탭만.
 * Panic / DBB 산식은 변경하지 않는다. 신용 사이클 판정에 사용하지 않는다.
 */

export const BUY_STRATEGY_TABS = [
  { id: "overview", label: "종합 대시보드" },
  { id: "panic", label: "패닉 매수" },
  { id: "etf", label: "ETF 매수" },
  { id: "equity", label: "개별 종목 매수" },
  { id: "guide", label: "전략 가이드" },
  { id: "validation", label: "성과 검증" },
]

export const BUY_STRATEGY_DEFAULT_TAB = "overview"

export const BUY_STRATEGY_TITLE = "저점 매수 전략"
export const BUY_STRATEGY_TITLE_EN = "(DBB)"
/** Three engines / two buy paths — not a DBB third tranche. See docs/dbb-strategy-baseline.md */
export const BUY_STRATEGY_SUBTITLE =
  "시장의 공포와 조정을 기회로 바꾸는 3단계 매수 시스템"

/** 시장 국면 가이드 4단 — Panic 축만. */
export const BUY_STRATEGY_PHASE_STEPS = [
  {
    id: "expanding",
    label: "확장",
    en: "Expanding",
    tone: "green",
    blurb: "공포 낮음 · 정상 적립 유지",
  },
  {
    id: "normal",
    label: "정상",
    en: "Normal",
    tone: "blue",
    blurb: "일반 변동 · 모니터링",
  },
  {
    id: "correcting",
    label: "조정",
    en: "Correcting",
    tone: "yellow",
    blurb: "공포 상승 · 분할 검토",
  },
  {
    id: "panic",
    label: "패닉",
    en: "Panic",
    tone: "red",
    blurb: "강한 공포 · 단계 매수",
  },
]

/**
 * @param {number | null | undefined} score
 */
export function resolveBuyStrategyPhaseId(score) {
  if (score == null || !Number.isFinite(Number(score))) return null
  const s = Number(score)
  if (s < 20) return "expanding"
  if (s < 40) return "normal"
  if (s < 60) return "correcting"
  return "panic"
}

/**
 * @param {{
 *   score: number | null | undefined
 *   dca: import("../utils/panicBottomDcaSignal.js").PanicBottomDcaSignal | null
 *   etfCount: number | null
 *   equityCount: number | null
 *   etfReady?: boolean
 *   equityReady?: boolean
 * }} input
 */
export function buildBuyStrategyTodaySummary(input) {
  const score = input?.score
  const dca = input?.dca
  const phaseId = resolveBuyStrategyPhaseId(score)
  const phase = BUY_STRATEGY_PHASE_STEPS.find((s) => s.id === phaseId) || null
  const panicReady = score != null && Number.isFinite(Number(score))

  const etfText =
    input?.etfReady === false
      ? "ETF 신호 확인 중"
      : `ETF 매수 신호 ${input?.etfCount ?? 0}건`
  const equityText =
    input?.equityReady === false
      ? "개별 종목 신호 확인 중"
      : `개별 종목 매수 신호 ${input?.equityCount ?? 0}건`

  const lines = [
    {
      id: "panic",
      ok: panicReady,
      text: panicReady
        ? `패닉지수 ${Math.round(Number(score))} · ${phase?.label || "—"}`
        : "패닉지수 판단 유보",
    },
    {
      id: "etf",
      ok: input?.etfReady !== false,
      text: etfText,
    },
    {
      id: "equity",
      ok: input?.equityReady !== false,
      text: equityText,
    },
  ]

  let strategy = "패닉과 DBB는 독립 신호입니다. 점수를 합산하지 마세요."
  if (dca?.stage >= 1) {
    strategy = `${dca.bandLabel} · ${dca.addLabel} ${dca.addPct}% (누적 ${dca.cumulativePct}%)`
  } else if (phaseId === "correcting") {
    strategy = "조정 구간 · ETF·개별 종목 저점 조건을 함께 확인하세요."
  } else if (phaseId === "expanding" || phaseId === "normal") {
    strategy = "정상 유지 · 패닉 분할매수 대기"
  }

  return { phaseId, phase, lines, strategy }
}

export const BUY_STRATEGY_GUIDE_BLOCKS = [
  {
    id: "dbb",
    title: "DBB 조정 매수 (ETF·개별)",
    body: [
      "일상 조정 매수(DBB)는 RSI · Stoch · BB%B · MA20 괴리 4조건을 사용합니다.",
      "조건 3개 충족 → 1차 매수 후보(50%) · 조건 4개 충족 → 추가 매수 후보(50%).",
      "제품 DBB에는 3차 트랜치가 없습니다. 4개 없이 반등하면 잔여 50%는 자동 사용하지 않습니다.",
      "신호 발생 후 추가 하락할 수 있습니다. 확정 매수·자동 주문이 아닙니다.",
    ],
  },
  {
    id: "panic-split",
    title: "패닉 분할 매수 (별도 경로)",
    body: [
      "패닉지수는 VIX · CNN Fear & Greed · Put/Call Ratio만 사용합니다.",
      "패닉 DCA 참고 비중: 1차 40% · 2차 27% · 3차 33% (패닉 경로 전용 · 표시/참고 · 자동 주문 없음).",
      "이 1·2·3차는 DBB 조정 매수(1차 50%·추가 50%)와 다른 경로입니다. 합산하지 마세요.",
      "HY·BBB·BofA는 패닉지수에 포함하지 않습니다.",
    ],
  },
  {
    id: "independence",
    title: "신호 독립성",
    body: [
      "패닉 매수와 ETF·개별 종목 DBB는 독립적으로 표시합니다. 점수를 합산하지 않습니다.",
      "CORE(신용) 점수는 이 페이지에서 자동 매수를 실행하지 않으며, 참고 축으로만 연결됩니다.",
      "데이터 지연 시 정상 데이터처럼 표시하지 않으며, 결측을 0으로 바꾸지 않습니다.",
      "신용 사이클 분석은 별도 메뉴에서 확인합니다. 이 페이지 판정에 합산하지 않습니다.",
    ],
  },
]

export const BUY_STRATEGY_VALIDATION_LINKS = [
  {
    id: "prospective",
    title: "DBB 전향적 검증",
    path: "/dbb-prospective-v12",
    note: "관찰·기록 기반 검증 화면",
  },
  {
    id: "perf",
    title: "성과 검증 홈",
    path: "/performance-validation",
    note: "백테스트·트랙레코드 (실제 제공분만)",
  },
]

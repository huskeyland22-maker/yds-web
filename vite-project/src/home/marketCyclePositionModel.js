/**
 * Task 210 — Home market-cycle position model (psychology / valuation).
 * Does NOT invent a position when valuation + formula are unavailable.
 * Never merges CORE + PANIC into a market-cycle coordinate.
 */

export const MARKET_CYCLE_ZONES = Object.freeze([
  {
    id: "optimism",
    label: "낙관·과열",
    en: "Optimism / Excess",
    blurb: "심리·밸류 과열 구간 (개념)",
  },
  {
    id: "risk_build",
    label: "위험 축적",
    en: "Risk Build-up",
    blurb: "위험이 쌓이는 구간 (개념)",
  },
  {
    id: "pessimism",
    label: "비관·침체",
    en: "Pessimism / Stress",
    blurb: "공포·저평가 가능 구간 (개념)",
  },
  {
    id: "recovery",
    label: "회복",
    en: "Recovery",
    blurb: "회복 국면 (개념)",
  },
])

/**
 * @returns {{
 *   ready: boolean
 *   positionKnown: boolean
 *   activeZoneId: string | null
 *   status: "UNAVAILABLE" | "READY"
 *   title: string
 *   subtitle: string
 *   statusLabel: string
 *   detail: string
 *   zones: typeof MARKET_CYCLE_ZONES
 *   valuationDataAvailable: false
 *   formulaAvailable: false
 * }}
 */
export function buildMarketCyclePositionModel() {
  return {
    ready: true,
    positionKnown: false,
    activeZoneId: null,
    status: "UNAVAILABLE",
    title: "YDS MARKET CYCLE POSITION",
    subtitle: "투자자 심리 · 밸류에이션 사이클 위치",
    statusLabel: "위치 산정 준비 중",
    detail:
      "검증된 밸류에이션 시계열과 통합 위치 산식이 아직 없습니다. 임의 파동 위치는 표시하지 않습니다. Panic·CORE 점수를 합산해 위치를 만들지 않습니다.",
    zones: MARKET_CYCLE_ZONES,
    valuationDataAvailable: false,
    formulaAvailable: false,
  }
}

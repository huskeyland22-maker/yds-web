import { describe, expect, it } from "vitest"
import { buildHomeThreeEngineDecision } from "./homeThreeEngineDecision.js"
import { buildHomeJudgmentNarrative } from "../content/ydsHomeSummaryEngine.js"
import { getHomeInsightWirePlan } from "./homeInsightWirePrep.js"

describe("Task 175 home three-engine decision", () => {
  it("never averages scores and keeps combined_score null", () => {
    const d = buildHomeThreeEngineDecision({
      coreRisk: { R_core: 60, calibration_status: "NOT_CALIBRATED" },
      panicScore: 72,
      fear: {
        vix: { display: "28", missing: false },
        cnn: { display: "20", missing: false },
        putCall: { display: "1.1", missing: false, ok: true },
      },
      etf: { ready: true, candidateCount: 2, watchCount: 1 },
    })

    expect(d.trust.combined_score).toBeNull()
    expect(d.trust.market_regime_computed).toBeNull()
    expect(d.trust.score_averaging).toBe(false)
    expect(d.trust.dbb_offsets_risk).toBe(false)
    expect(d.trust.hy_bbb_in_panic).toBe(false)
    expect(d.axes.core.score).toBe(60)
    expect(d.axes.panic.score).toBe(72)
    expect(d.axes.dbb.candidateCount).toBe(2)
    expect(d.axes.core.summary).toMatch(/공식 투자 위험 점수는 아닙니다/)
    expect(d.headline).toMatch(/참고 점수|보수|단기 공포|저점/)
  })

  it("does not let DBB opportunity lower CORE or Panic scores", () => {
    const d = buildHomeThreeEngineDecision({
      coreRisk: { R_core: 70 },
      panicScore: 55,
      etf: { ready: true, candidateCount: 5, watchCount: 0 },
    })
    expect(d.axes.core.score).toBe(70)
    expect(d.axes.panic.score).toBe(55)
    expect(d.axes.dbb.status).toBe("OPPORTUNITY")
    expect(d.guidance).toMatch(/보수|분할/)
  })

  it("marks Panic blocked when score is null", () => {
    const d = buildHomeThreeEngineDecision({
      panicScore: null,
      fear: {
        vix: { display: "데이터 없음", missing: true },
        cnn: { display: "30", missing: false },
        putCall: { display: "1.0", missing: false, ok: true },
      },
      etf: { ready: true, candidateCount: 0, watchCount: 0 },
    })
    expect(d.axes.panic.status).toBe("BLOCKED_MISSING_INPUT")
    expect(d.axes.panic.score).toBeNull()
  })

  it("judgment narrative exposes three-engine trust without inventing composite", () => {
    const j = buildHomeJudgmentNarrative({
      coreRisk: { R_core: 45, as_of: "2026-06-30" },
      panicScore: 30,
      fear: {
        vix: { missing: false },
        cnn: { missing: false },
        putCall: { ok: true, missing: false },
      },
      etf: { ready: true, candidateCount: 0, watchCount: 1 },
      fearAsOf: "2026-11-27",
      creditAsOf: "2026-06-30",
    })
    expect(j.trust.combined_score).toBeNull()
    expect(j.trust.score_averaging).toBe(false)
    expect(j.trust.dbb_offsets_risk).toBe(false)
    expect(j.threeEngine?.axes?.core?.score).toBe(45)
    expect(j.lines.length).toBeGreaterThan(0)
  })

  it("wire plan records Home triad owner and no averaging", () => {
    const plan = getHomeInsightWirePlan()
    expect(plan.wired_to_yds_home_page).toBe(true)
    expect(plan.score_averaging).toBe(false)
    expect(plan.dbb_offsets_risk).toBe(false)
    expect(plan.combined_score_policy).toMatch(/null/)
    expect(plan.triad_owner).toBe("YdsHomePage")
  })
})

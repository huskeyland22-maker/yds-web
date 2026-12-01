import { describe, expect, it } from "vitest"
import {
  buildInsightCombinedGaugeModel,
  buildInsightCreditStageBar,
  buildInsightHeroCopy,
  buildInsightPhaseGuide,
  buildInsightStatusPills,
} from "./ydsInsightDashboardModel.js"

describe("ydsInsightDashboardModel (Task 161)", () => {
  it("prefers CORE R_core for hero phase without inventing combined scores", () => {
    const copy = buildInsightHeroCopy(
      { cci: null, regime: null, loading: false },
      { ready: false },
      { ready: true, candidateCount: 0, watchCount: 0 },
      { R_core: 60, calibration_status: "NOT_CALIBRATED" },
    )
    expect(copy.phaseLabel).toBe("시장 국면 미확정")
    expect(copy.lead).toMatch(/미보정/)
  })

  it("builds credit stage bar from R_core", () => {
    const stages = buildInsightCreditStageBar({ cci: null }, { R_core: 60 })
    expect(stages.find((s) => s.active)?.id).toBe("elevated")
    expect(stages.find((s) => s.active)?.label).toBe("경고")
  })

  it("keeps status pills separate for CORE / panic / DBB", () => {
    const pills = buildInsightStatusPills(
      { loading: false, cci: null },
      { ready: true, score: 30, stageLabel: "경계" },
      { ready: true, loading: false, candidateCount: 0, watchCount: 2 },
      { R_core: 93, calibration_status: "NOT_CALIBRATED" },
    )
    expect(pills).toHaveLength(3)
    expect(pills[0].value).toBe("미보정 참고")
    expect(pills[1].value).toBe("중립")
    expect(pills[2].value).toBe("관찰")
  })

  it("marks panic pill as 데이터 미확정 when gauge is not ready", () => {
    const pills = buildInsightStatusPills(
      { loading: false, cci: null },
      { ready: false, score: null },
      { ready: true, loading: false, candidateCount: 0, watchCount: 0 },
      { R_core: 60 },
    )
    expect(pills[1].value).toBe("데이터 미확정")
  })

  it("keeps combined hero gauge null even when panic score exists", () => {
    const gauge = buildInsightCombinedGaugeModel({
      ready: true,
      score: 59,
      bands: [{ id: "fear", min: 40, max: 59, label: "공포", color: "#eab308" }],
    })
    expect(gauge.ready).toBe(false)
    expect(gauge.score).toBeNull()
    expect(gauge.emptyScoreDisplay).toBe("미확정")
    expect(gauge.emptyStageLabel).toBe("시장 위험 지수")
  })

  it("keeps market phase guide conceptual when validated market-cycle position is unavailable", () => {
    const guide = buildInsightPhaseGuide(
      { cci: 60, regime: "Tightening" },
      { ready: true, score: 72, stageLabel: "공포" },
      { R_core: 60, calibration_status: "NOT_CALIBRATED" },
    )
    expect(guide.currentLabel).toBe("미확정")
    expect(guide.steps.every((step) => step.active === false)).toBe(true)
    expect(guide.strategy).toMatch(/확정하지 않습니다/)
  })
})

import { describe, expect, it } from "vitest"
import { buildMarketCyclePositionModel } from "./marketCyclePositionModel.js"

describe("Task 210 market cycle position", () => {
  it("does not invent a position without valuation formula", () => {
    const m = buildMarketCyclePositionModel()
    expect(m.positionKnown).toBe(false)
    expect(m.activeZoneId).toBeNull()
    expect(m.valuationDataAvailable).toBe(false)
    expect(m.formulaAvailable).toBe(false)
    expect(m.status).toBe("UNAVAILABLE")
  })
})

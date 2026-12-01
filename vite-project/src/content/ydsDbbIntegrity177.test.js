import { describe, expect, it } from "vitest"
import {
  buildHomeEtfDbbSummary,
  buildHomeEquityDbbSummary,
} from "./ydsHomeSummaryEngine.js"
import {
  DAILY_BOTTOM_BUY_ETFS,
  DAILY_BOTTOM_BUY_LEGACY_CORE_SIX,
  DAILY_BOTTOM_THRESHOLDS,
  SPLIT_BUY_GUIDE,
  buildEtfCard,
  evaluateBars,
  stageFromCount,
} from "./ydsDailyBottomBuyEngine.js"
import { DAILY_BOTTOM_BUY_ETFS as UNIVERSE_SSOT } from "./ydsDailyBottomBuyUniverse.js"

describe("Task 177 DBB integrity (display + packaging, no formula change)", () => {
  it("keeps frozen N/4 thresholds", () => {
    expect(DAILY_BOTTOM_THRESHOLDS).toEqual({
      rsiMax: 36,
      stochKMax: 15.4,
      bbPctBMax: 0.01,
      ma20DevMax: -4.2,
    })
  })

  it("maps count to stage without inventing signals", () => {
    expect(stageFromCount(4).id).toBe("strong")
    expect(stageFromCount(3).id).toBe("primary")
    expect(stageFromCount(2).id).toBe("watch")
    expect(stageFromCount(1).id).toBe("wait")
    expect(stageFromCount(0).id).toBe("wait")
  })

  it("product ETF list matches SSOT 15 and includes legacy core six", () => {
    expect(DAILY_BOTTOM_BUY_ETFS).toHaveLength(15)
    expect(DAILY_BOTTOM_BUY_ETFS.map((e) => e.symbol)).toEqual(
      UNIVERSE_SSOT.map((e) => e.symbol),
    )
    for (const s of DAILY_BOTTOM_BUY_LEGACY_CORE_SIX) {
      expect(DAILY_BOTTOM_BUY_ETFS.some((e) => e.symbol === s)).toBe(true)
    }
    expect([...DAILY_BOTTOM_BUY_LEGACY_CORE_SIX]).toEqual([
      "SMH",
      "GRID",
      "IGV",
      "BOTZ",
      "CIBR",
      "VOO",
    ])
  })

  it("Home ETF summary distinguishes UNMET (scored 0/0) from NO_DATA", () => {
    const unmet = buildHomeEtfDbbSummary({
      source: "api",
      updatedAt: "2026-11-28T10:00:00.000Z",
      all: [
        { symbol: "SMH", ok: true, count: 1, quality: { asOfDate: "2026-11-27" } },
        { symbol: "VOO", ok: true, count: 0, quality: { asOfDate: "2026-11-27" } },
      ],
    })
    expect(unmet.statusKind).toBe("UNMET")
    expect(unmet.candidateCount).toBe(0)
    expect(unmet.watchCount).toBe(0)
    expect(unmet.scoredCount).toBe(2)
    expect(unmet.observationAsOf).toBe("2026-11-27")
    expect(unmet.message).toMatch(/조건 미충족/)

    const missing = buildHomeEtfDbbSummary(null)
    expect(missing.statusKind).toBe("NO_DATA")
    expect(missing.candidateDisplay).toBe("—")
  })

  it("Home equity summary treats AMZN 0/4 as UNMET not missing", () => {
    const s = buildHomeEquityDbbSummary({
      ok: true,
      universe: Array.from({ length: 20 }, (_, i) => ({ symbol: `S${i}` })),
      view: { ok: true, symbol: "AMZN", score: 0, asOf: "2026-11-27", state: { id: "wait" } },
    })
    expect(s.universeCount).toBe(20)
    expect(s.sampleScore).toBe(0)
    expect(s.statusKind).toBe("UNMET")
    expect(s.message).toMatch(/조건 미충족/)
    expect(s.message).toMatch(/운영 워치/)
  })

  it("evaluateBars count stays 0..4 for unmet bars fixture shape", () => {
    const bars = Array.from({ length: 80 }, (_, i) => {
      const close = 100 + Math.sin(i / 5) * 2
      return { close, high: close + 1, low: close - 1 }
    })
    const result = evaluateBars(bars)
    expect(result.ok).toBe(true)
    expect(result.count).toBeGreaterThanOrEqual(0)
    expect(result.count).toBeLessThanOrEqual(4)
  })

  it("SPLIT_BUY_GUIDE stays 50/50 with no third tranche", () => {
    expect(SPLIT_BUY_GUIDE.at3).toBe(0.5)
    expect(SPLIT_BUY_GUIDE.at4).toBe(0.5)
    expect(Object.keys(SPLIT_BUY_GUIDE).sort()).toEqual(["at3", "at4", "note"].sort())
  })

  it("buildEtfCard quality packaging does not change count/stage", () => {
    const evaluation = {
      ok: true,
      asOfDate: "2026-11-27",
      close: 100,
      rsi14: 30,
      stochK: 10,
      bbPctB: 0,
      ma20DevPct: -5,
      flags: { rsi: true, stoch: true, bb: true, ma20: true },
      count: 4,
      stage: stageFromCount(4),
    }
    const card = buildEtfCard({ symbol: "SMH", theme: "반도체·AI 컴퓨팅" }, evaluation)
    expect(card.count).toBe(4)
    expect(card.stage.id).toBe("strong")
    expect(card.qualityStatus).toBeTruthy()
    expect(card.qualityLabel).toBeTruthy()
    expect(typeof card.quality).toBe("object")
  })
})

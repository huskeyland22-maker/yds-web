import { describe, expect, it } from "vitest"
import { getPanicScoreV2 } from "../utils/tradingScores.js"
import { describePanicScorePresentation } from "../utils/panicDataFreshness.js"
import { resolvePanicDataQuality } from "./panicDataQuality.js"
import { resolveOfficialPanicScore, resolvePanicQualityPresentation } from "./panicOfficialScore.js"

const DAY = "2026-11-27"
const FRESH = `${DAY}T12:00:00.000Z`

function trustedTriad(extra = {}) {
  return {
    vix: 22.5,
    fearGreed: 28,
    putCall: 1.05,
    date: DAY,
    updatedAt: FRESH,
    __serveSources: ["manual"],
    __meta: { isStale: false, sources: ["manual"] },
    __isStale: false,
    ...extra,
  }
}

describe("Task 203 PanicDataQuality", () => {
  it("1 normal triad → NORMAL + official score", () => {
    const data = trustedTriad()
    const q = resolvePanicDataQuality(data)
    expect(q.qualityStatus).toBe("NORMAL")
    expect(q.officialScoreAllowed).toBe(true)
    expect(resolveOfficialPanicScore(data)).toBe(getPanicScoreV2(data))
    expect(resolveOfficialPanicScore(data)).toBe(48)
  })

  it("2 same-asOf cross-source within tolerance → CAUTION", () => {
    const data = trustedTriad({
      sourceComparisons: {
        vix: { a: 23.81, b: 23.9, asOf: DAY },
        fearGreed: { a: 25, b: 26, asOf: DAY },
        putCall: { a: 0.98, b: 0.99, asOf: DAY },
      },
    })
    const q = resolvePanicDataQuality(data)
    expect(q.qualityStatus).toBe("CAUTION")
    expect(q.officialScoreAllowed).toBe(true)
    expect(resolveOfficialPanicScore(data)).toBe(48)
    const p = describePanicScorePresentation(data, 48)
    expect(p.scoreStatus).toBe("CAUTION_OK")
    expect(p.emptyGauge).toBe(false)
  })

  it("3 prior-day putCall asOf → DEGRADED · official null · no relabel", () => {
    const data = trustedTriad({
      vix: 23.81,
      fearGreed: 25,
      putCall: 0.98,
      metricAsOf: {
        vix: "2026-11-27",
        fearGreed: "2026-11-27",
        putCall: "2026-11-25",
      },
    })
    const q = resolvePanicDataQuality(data)
    expect(q.qualityStatus).toBe("DEGRADED")
    expect(q.officialScoreAllowed).toBe(false)
    expect(q.metrics.putCall.asOf).toBe("2026-11-25")
    expect(q.metrics.vix.asOf).toBe("2026-11-27")
    expect(resolveOfficialPanicScore(data)).toBeNull()
    // Formula alone would still compute — quality gate must block official path
    expect(getPanicScoreV2(data)).not.toBeNull()
    const p = describePanicScorePresentation(data, getPanicScoreV2(data))
    expect(p.scoreStatus).toBe("DEGRADED")
    expect(p.emptyGauge).toBe(true)
  })

  it("4 putCall 11 → BLOCKED range", () => {
    const data = trustedTriad({ putCall: 11 })
    const q = resolvePanicDataQuality(data)
    expect(q.qualityStatus).toBe("BLOCKED")
    expect(q.qualityReason).toMatch(/range/)
    expect(resolveOfficialPanicScore(data)).toBeNull()
  })

  it("5–7 missing any triad → BLOCKED missing", () => {
    for (const key of ["vix", "fearGreed", "putCall"]) {
      const data = trustedTriad({ [key]: null })
      const q = resolvePanicDataQuality(data)
      expect(q.qualityStatus).toBe("BLOCKED")
      expect(q.qualityReason).toMatch(/missing/)
      expect(resolveOfficialPanicScore(data)).toBeNull()
    }
  })

  it("8 probe provenance → BLOCKED", () => {
    const data = trustedTriad({
      __serveSources: ["probe"],
      __meta: { sources: ["probe"], isStale: false },
    })
    expect(resolvePanicDataQuality(data).qualityStatus).toBe("BLOCKED")
    expect(resolveOfficialPanicScore(data)).toBeNull()
  })

  it("9 holiday session with last session as_of stays score-eligible when trusted", () => {
    const data = trustedTriad({
      sessionKind: "holiday",
      date: "2026-11-26",
      updatedAt: "2026-11-26T12:00:00.000Z",
    })
    const q = resolvePanicDataQuality(data)
    expect(q.officialScoreAllowed).toBe(true)
    expect(q.sessionKind).toBe("holiday")
    expect(resolveOfficialPanicScore(data)).toBe(48)
  })

  it("10 Home/MA shared presentation helper agrees", () => {
    const data = trustedTriad()
    const a = resolvePanicQualityPresentation(data)
    const b = resolvePanicQualityPresentation(data)
    expect(a.quality.qualityStatus).toBe(b.quality.qualityStatus)
    expect(a.officialScore).toBe(b.officialScore)
  })

  it("11-27 case: missing P/C + reference prior day → BLOCKED missing, reference kept", () => {
    const data = trustedTriad({
      vix: 23.81,
      fearGreed: 25,
      putCall: null,
      date: "2026-11-27",
      referenceMetrics: { putCall: { value: 0.98, asOf: "2026-11-25" } },
    })
    const q = resolvePanicDataQuality(data)
    expect(q.qualityStatus).toBe("BLOCKED")
    expect(q.qualityReason).toMatch(/missing:putCall/)
    expect(q.referenceMetrics.putCall).toEqual({
      value: 0.98,
      asOf: "2026-11-25",
      label: "prior_confirmed",
    })
    expect(resolveOfficialPanicScore(data)).toBeNull()
  })

  it("does not mutate inputs when CAUTION comparisons present", () => {
    const data = trustedTriad({
      vix: 23.81,
      sourceComparisons: { vix: { a: 23.81, b: 23.9, asOf: DAY } },
    })
    resolvePanicDataQuality(data)
    expect(data.vix).toBe(23.81)
  })

  it("weights unchanged: HY/BBB ignored by official score path", () => {
    const base = trustedTriad()
    const withHy = trustedTriad({ highYield: 9, bbbSpread: 2 })
    expect(resolveOfficialPanicScore(base)).toBe(resolveOfficialPanicScore(withHy))
  })
})

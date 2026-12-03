import { describe, expect, it } from "vitest"
import {
  adaptCoreDomainHistory,
  buildFeatureDateMeta,
} from "./coreDomainHistoryAdapter.js"

describe("coreDomainHistoryAdapter", () => {
  it("preserves null R_core and partial coverage", () => {
    const hist = adaptCoreDomainHistory({
      series: [
        {
          as_of: "1995-03-31",
          DS: null,
          DQ: 40,
          DR: null,
          R_core: null,
          coverage: "PARTIAL_COVERAGE",
        },
        {
          as_of: "2020-06-30",
          DS: 55,
          DQ: 40,
          DR: 70,
          R_core: 55,
          coverage: "FULL",
        },
      ],
      tip: { as_of: "2020-06-30", R_core: 55 },
      notes: ["test"],
    })
    expect(hist.ready).toBe(true)
    expect(hist.series[0].R_core).toBeNull()
    expect(hist.series[0].DS).toBeNull()
    expect(hist.rCoreSeries).toHaveLength(1)
    expect(hist.quality.partial_n).toBe(1)
    expect(hist.quality.full_n).toBe(1)
  })

  it("surfaces release_metadata without inventing publication dates", () => {
    const hist = adaptCoreDomainHistory({
      quality: {
        pit_class: "NON_STRICT_PIT",
        release_date_coverage: {
          RELEASE_DATE_VERIFIED: 1,
          RELEASE_DATE_PARTIAL: 32,
          RELEASE_DATE_UNAVAILABLE: 73,
          vintage_available: false,
        },
      },
      series: [
        {
          as_of: "2026-06-30",
          DS: 64,
          DQ: 23,
          DR: 93,
          R_core: 60,
          coverage: "FULL",
          pit_class: "NON_STRICT_PIT",
          release_metadata: {
            evidence_status: "RELEASE_DATE_VERIFIED",
            vintage_date: null,
          },
        },
      ],
      tip: { as_of: "2026-06-30", R_core: 60 },
    })
    expect(hist.tip_point.release_evidence_status).toBe("RELEASE_DATE_VERIFIED")
    expect(hist.quality.release_date_coverage.RELEASE_DATE_PARTIAL).toBe(32)
    expect(hist.quality.vintage_available).toBe(false)
    expect(hist.quality.strict_pit).toBe("STRICT_PIT_BLOCKED")
    expect(hist.release_reliability.principle).toMatch(/발표일/)
    expect(hist.release_reliability.history.vintage_status).toBe("VINTAGE_UNAVAILABLE")
  })

  it("maps feature observation dates without inventing release_date", () => {
    const meta = buildFeatureDateMeta(
      {
        H8_YOY: { last: "2026-11-11", n: 100, n_future_vs_retrieval: 0 },
        DELINQUENCY: { last: "2026-06-30", n: 50, n_future_vs_retrieval: 0 },
      },
      "2026-11-27",
    )
    expect(meta.CREDIT_QUANTITY_H8_CI_YOY_52W.observation_date).toBe("2026-11-11")
    expect(meta.CREDIT_QUANTITY_H8_CI_YOY_52W.release_date).toBeNull()
    expect(meta.CREDIT_REALIZED_CI_DELINQUENCY_SA.observation_date).toBe("2026-06-30")
    expect(meta.CREDIT_REALIZED_CI_DELINQUENCY_SA.retrieval_date).toBe("2026-11-27")
    expect(meta.CREDIT_REALIZED_CI_DELINQUENCY_SA.rights_status).toBe("RIGHTS_CONDITIONAL")
  })
})

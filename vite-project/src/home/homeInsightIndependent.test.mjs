import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  buildHomeInsightPanelProps,
  buildYdsHomePageWireApprovalPlan,
} from "./homeInsightMountAdapter.js"

describe("136-139 home insight independent", () => {
  it("CORE only — soft/panic null — combined_score null", () => {
    const p = buildHomeInsightPanelProps({
      coreRisk: {
        R_core: 60,
        r_status: "OK",
        domain_scores: { supply: 64, quantity: 23, realized: 93 },
        as_of: "2026-06-30",
      },
      softState: null,
      panicScore: null,
    })
    assert.equal(p.bundle.combined_score, null)
    assert.equal(p.bundle.CYCLE_STATE.soft_state, "NOT_AVAILABLE")
    assert.equal(p.meta.wired, true)
  })

  it("signal conflict path keeps combined null", () => {
    const p = buildHomeInsightPanelProps({
      coreRisk: { R_core: 80, domain_scores: { supply: 80, quantity: 80, realized: 80 } },
      panicScore: 10,
    })
    assert.equal(p.bundle.combined_score, null)
    assert.ok(p.bundle.COMBO.code)
  })

  it("loading and error states", () => {
    assert.equal(buildHomeInsightPanelProps({ loading: true }).loading, true)
    assert.equal(buildHomeInsightPanelProps({ error: "x" }).error, "x")
  })

  it("home wire plan applied minimal mount", () => {
    const plan = buildYdsHomePageWireApprovalPlan()
    assert.equal(plan.status, "APPLIED_MINIMAL_MOUNT")
    assert.equal(plan.wired_to_yds_home_page, true)
    assert.equal(plan.soft_state.includes("research"), true)
  })
})

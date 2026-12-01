/**
 * node --test scripts/yds-shell-nav-config.test.mjs
 */
import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  SHELL_NAV_DOCK,
  SHELL_NAV_MAIN,
  getShellNavHub,
  shellNavItemIsActive,
} from "../vite-project/src/content/ydsShellNavConfig.js"

describe("ydsShellNavConfig 7-menu IA (Task 161)", () => {
  it("exposes seven primary menus including 내 투자 plus PRO/settings dock", () => {
    const labels = SHELL_NAV_MAIN.map((entry) => entry.label)
    assert.deepEqual(labels, [
      "홈",
      "신용 사이클",
      "저점 매수 전략",
      "연구·검증",
      "AI 투자 인사이트",
      "AI 투자 리포트",
      "내 투자",
    ])
    assert.equal(labels.includes("시장 브리핑"), false)
    assert.deepEqual(
      SHELL_NAV_DOCK.map((entry) => entry.label),
      ["PRO 멤버십", "설정"],
    )
    const home = SHELL_NAV_MAIN.find((entry) => entry.id === "home")
    assert.equal(home?.path, "/")
    assert.equal(home?.englishLabel, "HOME")
    assert.equal(getShellNavHub("market-briefing")?.title, "YDS 인사이트")
    const portfolio = SHELL_NAV_MAIN.find((entry) => entry.id === "my-invest")
    assert.equal(portfolio?.path, "/portfolio")
  })

  it("keeps root active exact and activates buy cluster under 저점 매수 전략", () => {
    const home = SHELL_NAV_MAIN.find((entry) => entry.id === "home")
    const buy = SHELL_NAV_MAIN.find((entry) => entry.id === "bottom-buy")
    assert.equal(shellNavItemIsActive(home, { pathname: "/" }), true)
    assert.equal(shellNavItemIsActive(home, { pathname: "/market-analysis" }), false)
    assert.equal(shellNavItemIsActive(buy, { pathname: "/daily-bottom-buy" }), true)
    assert.equal(shellNavItemIsActive(buy, { pathname: "/market-analysis" }), true)
  })
})

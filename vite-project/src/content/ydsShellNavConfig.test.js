import { describe, expect, it } from "vitest"
import {
  SHELL_NAV_DOCK,
  SHELL_NAV_MAIN,
  getShellNavHub,
  shellNavItemIsActive,
  shellNavMainContainsPath,
} from "./ydsShellNavConfig.js"

function findItem(id) {
  for (const main of SHELL_NAV_MAIN) {
    if (main.id === id && main.kind === "link") {
      return {
        id: main.id,
        label: main.label,
        path: main.path,
        matchPaths: main.matchPaths,
        emphasis: main.emphasis,
        englishLabel: main.englishLabel,
        icon: main.icon,
      }
    }
    for (const item of main.items ?? []) {
      if (item.id === id) return item
    }
    for (const section of main.sections ?? []) {
      for (const item of section.items ?? []) {
        if (item.id === id) return item
      }
    }
  }
  return null
}

describe("ydsShellNavConfig — 홈 IA", () => {
  it("exposes seven top-level menus including 내 투자 and dock PRO/settings", () => {
    expect(SHELL_NAV_MAIN.map((entry) => entry.label)).toEqual([
      "홈",
      "신용 사이클",
      "저점 매수 전략",
      "연구·검증",
      "AI 투자 인사이트",
      "AI 투자 리포트",
      "내 투자",
    ])
    expect(SHELL_NAV_MAIN.every((entry) => entry.kind === "link")).toBe(true)
    expect(findItem("my-invest")?.path).toBe("/portfolio")
    expect(SHELL_NAV_DOCK.map((entry) => [entry.label, entry.action])).toEqual([
      ["PRO 멤버십", "pro"],
      ["설정", "settings"],
    ])
    expect(findItem("home")?.englishLabel).toBe("HOME")
    expect(findItem("home")?.path).toBe("/")
  })

  it("wires each menu to live routes and separates insight vs report", () => {
    expect(findItem("credit-cycle")?.path).toBe("/credit-cycle")
    expect(findItem("bottom-buy")?.path).toBe("/daily-bottom-buy")
    expect(findItem("research")?.path).toBe("/strategy-validation")
    expect(findItem("ai-insight")?.path).toBe("/ai-insight")
    expect(findItem("ai-report")?.path).toBe("/ai-daily-report")

    expect(shellNavItemIsActive(findItem("ai-insight"), { pathname: "/ai-daily-report" })).toBe(false)
    expect(shellNavItemIsActive(findItem("ai-report"), { pathname: "/ai-daily-report" })).toBe(true)
    expect(shellNavItemIsActive(findItem("ai-insight"), { pathname: "/ai-insight" })).toBe(true)

    expect(getShellNavHub("market-briefing")?.title).toBe("YDS 인사이트")
    expect(getShellNavHub("buy-strategy")?.title).toBe("저점 매수 전략")
  })

  it("keeps credit-cycle live without Ops stub statusLabel", () => {
    const credit = SHELL_NAV_MAIN.find((entry) => entry.id === "credit-cycle")
    expect(credit?.path).toBe("/credit-cycle")
    expect(credit?.statusLabel).toBeUndefined()
    expect(JSON.stringify(SHELL_NAV_MAIN)).not.toMatch(/준비 중/)
  })

  it("activates home only on / and related buy pages under 저점 매수 전략", () => {
    expect(shellNavItemIsActive(findItem("home"), { pathname: "/" })).toBe(true)
    expect(shellNavItemIsActive(findItem("home"), { pathname: "/market-analysis" })).toBe(false)
    expect(shellNavItemIsActive(findItem("home"), { pathname: "/credit-cycle" })).toBe(false)

    expect(shellNavItemIsActive(findItem("bottom-buy"), { pathname: "/daily-bottom-buy" })).toBe(true)
    expect(shellNavItemIsActive(findItem("bottom-buy"), { pathname: "/equity-daily-bottom-buy" })).toBe(true)
    expect(shellNavItemIsActive(findItem("bottom-buy"), { pathname: "/market-analysis" })).toBe(true)
    expect(shellNavItemIsActive(findItem("bottom-buy"), { pathname: "/panic-lab" })).toBe(true)

    expect(shellNavItemIsActive(findItem("research"), { pathname: "/performance-validation/backtest" })).toBe(
      true,
    )
    expect(shellNavItemIsActive(findItem("research"), { pathname: "/lab" })).toBe(true)
    expect(shellNavItemIsActive(findItem("credit-cycle"), { pathname: "/credit-cycle" })).toBe(true)

    const bottom = SHELL_NAV_MAIN.find((entry) => entry.id === "bottom-buy")
    expect(shellNavMainContainsPath(bottom, { pathname: "/daily-bottom-buy" })).toBe(true)
    expect(shellNavMainContainsPath(bottom, { pathname: "/lab" })).toBe(false)
    expect(shellNavMainContainsPath(bottom, { pathname: "/" })).toBe(false)
  })
})

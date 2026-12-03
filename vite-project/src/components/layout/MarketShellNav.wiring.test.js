import fs from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { fileURLToPath } from "url"
import { SHELL_NAV_DOCK, SHELL_NAV_MAIN } from "../../content/ydsShellNavConfig.js"

const here = path.dirname(fileURLToPath(import.meta.url))

function read(rel) {
  return fs.readFileSync(path.join(here, rel), "utf8")
}

describe("MarketShellNav wiring — desktop/mobile consumers", () => {
  it("keeps desktop and mobile on the same nav + dock surface", () => {
    const sidebar = read("AppSidebar.jsx")
    const drawer = read("MobileDrawer.jsx")
    const dock = read("MarketShellNav.jsx")

    expect(sidebar).toMatch(/import MarketShellNav, \{ MarketShellDockActions \}/)
    expect(drawer).toMatch(/import MarketShellNav, \{ MarketShellDockActions \}/)
    expect(sidebar).toMatch(/<MarketShellNav\s*\/>/)
    expect(drawer).toMatch(/<MarketShellNav onNavigate=\{onClose\}/)
    expect(sidebar).toMatch(/<MarketShellDockActions/)
    expect(drawer).toMatch(/<MarketShellDockActions/)
    expect(sidebar).toMatch(/inputLabel="AI 리포트 입력"/)
    expect(drawer).toMatch(/inputLabel="AI 리포트 입력"/)
    expect(dock).toMatch(/export function MarketShellDockActions/)
    expect(SHELL_NAV_MAIN).toHaveLength(7)
    expect(SHELL_NAV_DOCK.map((d) => d.action)).toEqual(["pro", "settings"])
  })

  it("routes PRO/settings dock actions through account settings, not a fake checkout path", () => {
    const dock = read("MarketShellNav.jsx")
    expect(dock).toMatch(/onOpenAccountSettings/)
    expect(dock).not.toMatch(/to="\/checkout"/)
    expect(dock).not.toMatch(/to="\/pricing"/)
  })
})

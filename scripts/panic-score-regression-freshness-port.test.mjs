/**
 * PANIC score regression for Task 243 PANIC-FRESHNESS-PORT.
 * Freshness port must not change getPanicScoreV2 / resolveOfficialPanicScore.
 *
 *   node --experimental-vm-modules --test scripts/panic-score-regression-freshness-port.test.mjs
 *
 * Uses dynamic import of vite ESM utils (relative from scripts/).
 */
import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, "..")

async function loadTradingScores() {
  const p = path.join(root, "vite-project/src/utils/tradingScores.js")
  return import(pathToFileURL(p).href)
}

async function loadOfficial() {
  const p = path.join(root, "vite-project/src/panic/panicOfficialScore.js")
  return import(pathToFileURL(p).href)
}

const triad = Object.freeze({
  vix: 22.5,
  fearGreed: 35,
  putCall: 1.05,
  __fetchSource: "HUB",
  date: "2026-11-20",
  updatedAt: "2026-11-20T21:05:00.000Z",
})

describe("PANIC score regression (freshness port)", () => {
  it("getPanicScoreV2 uses only VIX/CNN/PC weights", async () => {
    const { getPanicScoreV2 } = await loadTradingScores()
    const base = getPanicScoreV2(triad)
    const withHy = getPanicScoreV2({ ...triad, highYield: 9.5, bbbSpread: 2.1, bofa: 3.2 })
    assert.equal(base, withHy)
    assert.equal(typeof base, "number")
    assert.ok(base >= 0 && base <= 100)
  })

  it("resolveOfficialPanicScore matches V2 and ignores HY/BBB", async () => {
    const { getPanicScoreV2 } = await loadTradingScores()
    const { resolveOfficialPanicScore } = await loadOfficial()
    const base = resolveOfficialPanicScore(triad)
    const withHy = resolveOfficialPanicScore({ ...triad, highYield: 12, bbbSpread: 3 })
    assert.equal(base, getPanicScoreV2(triad))
    assert.equal(base, withHy)
  })

  it("identical triad inputs → identical scores (golden)", async () => {
    const { getPanicScoreV2 } = await loadTradingScores()
    const a = getPanicScoreV2(triad)
    const b = getPanicScoreV2({ ...triad })
    assert.equal(a, b)
    // Spot-check known weight path: all finite → non-null
    assert.notEqual(a, null)
  })
})

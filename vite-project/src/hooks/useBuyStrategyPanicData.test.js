import assert from "node:assert/strict"
import test from "node:test"
import { resolveBuyStrategyPanicSnapshot } from "./buyStrategyPanicSnapshot.js"
import { getPanicScoreV2 } from "../utils/tradingScores.js"

const historyPanic = {
  date: "2026-12-02",
  updatedAt: "2026-12-03T06:35:45.561Z",
  vix: 18.38,
  fearGreed: 32,
  putCall: 0.81,
  source: "manual",
}

test("empty latest_panic_metrics does not hide stored panic_index_history", () => {
  const snap = resolveBuyStrategyPanicSnapshot({
    historyPanic,
    hubPanic: {
      latestStatus: "ERROR",
      observationClass: "none",
      vix: null,
      fearGreed: null,
      putCall: null,
    },
    storePanic: {
      latestStatus: "ERROR",
      observationClass: "none",
      vix: null,
      fearGreed: null,
      putCall: null,
    },
  })
  assert.equal(snap?.vix, 18.38)
  assert.equal(snap?.fearGreed, 32)
  assert.equal(snap?.putCall, 0.81)
  assert.equal(snap?.date, "2026-12-02")
  assert.equal(getPanicScoreV2(snap), getPanicScoreV2(historyPanic))
  assert.equal(typeof getPanicScoreV2(snap), "number")
})

test("a real hub triad stays ahead of history", () => {
  const snap = resolveBuyStrategyPanicSnapshot({
    historyPanic,
    hubPanic: {
      latestStatus: "OK",
      observationClass: "latest",
      date: "2026-12-03",
      updatedAt: "2026-12-03T12:00:00.000Z",
      vix: 20,
      fearGreed: 30,
      putCall: 0.9,
    },
  })
  assert.equal(snap?.vix, 20)
  assert.equal(snap?.fearGreed, 30)
  assert.equal(snap?.putCall, 0.9)
  assert.equal(snap?.date, "2026-12-03")
})

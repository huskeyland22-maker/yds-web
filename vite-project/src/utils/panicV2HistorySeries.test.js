import assert from "node:assert/strict"
import test from "node:test"
import {
  buildPanicV2ScorePoints,
  buildPanicV2TrendModel,
  findLongMissingTradingGaps,
  panicV2ScoreFromHistoryRow,
} from "./panicV2HistorySeries.js"

test("history row uses existing V2 weights and rejects invalid Put/Call", () => {
  const ok = panicV2ScoreFromHistoryRow({
    date: "2026-12-03",
    vix: 18.46,
    fear_greed: 47,
    put_call: 0.8,
  })
  assert.equal(typeof ok, "number")
  assert.equal(ok, panicV2ScoreFromHistoryRow({ vix: 18.46, fearGreed: 47, putCall: 0.8 }))

  assert.equal(
    panicV2ScoreFromHistoryRow({ date: "2026-11-27", vix: 23.81, fear_greed: 25, put_call: 11 }),
    null,
  )
})

test("only dates with a valid triad become points", () => {
  const points = buildPanicV2ScorePoints([
    { date: "2026-12-01", vix: 19.26, fear_greed: 35, put_call: 0.89 },
    { date: "2026-12-02", vix: 18.38, fear_greed: 32, put_call: 0.81 },
    { date: "2026-11-27", vix: 23.81, fear_greed: 25, put_call: 11 },
  ])
  assert.deepEqual(
    points.map((p) => p.date),
    ["2026-12-01", "2026-12-02"],
  )
})

test("long trading-day gaps ignore weekends and known US holidays", () => {
  // 2026-07-03 is a full US equity closure; weekend 07-04/05 also closed.
  const gaps = findLongMissingTradingGaps(
    [
      { date: "2026-07-01", score: 40 },
      { date: "2026-07-08", score: 41 },
    ],
    "2026-07-01",
    "2026-07-08",
  )
  assert.ok(gaps.some((g) => g.tradingDays >= 3))
})

test("range model stays empty when no valid scores exist", () => {
  const model = buildPanicV2TrendModel(
    [{ date: "2026-11-27", vix: 23.81, fear_greed: 25, put_call: 11 }],
    { rangeId: "1m", asOf: "2026-12-03" },
  )
  assert.equal(model.empty, true)
  assert.equal(model.pointCount, 0)
})

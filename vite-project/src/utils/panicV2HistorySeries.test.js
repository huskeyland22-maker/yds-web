import assert from "node:assert/strict"
import test from "node:test"
import {
  PANIC_V2_TREND_RANGES,
  buildPanicV2HistorySummary,
  buildPanicV2ScorePoints,
  buildPanicV2TrendModel,
  detectPanicV2Events,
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

test("all range includes every valid observation", () => {
  assert.ok(PANIC_V2_TREND_RANGES.some((r) => r.id === "all" && r.days == null))
  const model = buildPanicV2TrendModel(
    [
      { date: "2026-05-06", vix: 30, fear_greed: 10, put_call: 1.2 },
      { date: "2026-12-01", vix: 19.26, fear_greed: 35, put_call: 0.89 },
      { date: "2026-12-03", vix: 18.46, fear_greed: 47, put_call: 0.86 },
    ],
    { rangeId: "all", asOf: "2026-12-03" },
  )
  assert.equal(model.pointCount, 3)
  assert.equal(model.points[0].date, "2026-05-06")
  assert.equal(model.bands.length, 5)
})

test("panic events merge contiguous fear+ runs and avoid duplicate splits", () => {
  const events = detectPanicV2Events([
    { date: "2026-04-01", score: 25 },
    { date: "2026-04-02", score: 45 },
    { date: "2026-04-03", score: 62 },
    { date: "2026-04-04", score: 55 },
    { date: "2026-04-07", score: 30 },
    { date: "2026-04-08", score: 48 },
    { date: "2026-04-09", score: 41 },
    { date: "2026-04-10", score: 28 },
  ])
  assert.equal(events.length, 2)
  assert.equal(events[0].startDate, "2026-04-02")
  assert.equal(events[0].peakScore, 62)
  assert.equal(events[0].peakDate, "2026-04-03")
  assert.equal(events[0].relieved, true)
  assert.equal(events[0].turnedDownAfterPeak, true)
  assert.ok(events[0].reliefTradingDays != null)
  assert.equal(events[1].startDate, "2026-04-08")
  assert.equal(events[1].deltaPeakVsPrev, 48 - 62)
})

test("history summary uses real extrema and omits invented deltas", () => {
  const summary = buildPanicV2HistorySummary([
    { date: "2026-05-01", score: 22 },
    { date: "2026-05-02", score: 71 },
    { date: "2026-05-05", score: 33 },
  ])
  assert.equal(summary.validCount, 3)
  assert.equal(summary.maxScore, 71)
  assert.equal(summary.maxDate, "2026-05-02")
  assert.equal(summary.latestScore, 33)
  assert.equal(summary.deltaVsPrev, 33 - 71)
  assert.equal(summary.direction, "down")
  assert.equal(summary.eventCount, 1)
})

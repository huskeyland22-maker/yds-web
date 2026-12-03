import assert from "node:assert/strict"
import test from "node:test"
import { upsertDbbSignalDay } from "./dbbSignalDailyHistory.js"

test("upsert replaces the same date and keeps other dates", () => {
  const first = upsertDbbSignalDay([], { date: "2026-12-01", strong: 1, zone: 2 })
  const second = upsertDbbSignalDay(first, { date: "2026-12-02", strong: 0, zone: 3 })
  const updated = upsertDbbSignalDay(second, { date: "2026-12-02", strong: 4, zone: 1 })
  assert.deepEqual(updated, [
    { date: "2026-12-01", strong: 1, zone: 2 },
    { date: "2026-12-02", strong: 4, zone: 1 },
  ])
})

test("invalid or missing dates are not invented", () => {
  const rows = [{ date: "2026-12-02", strong: 0, zone: 0 }]
  assert.deepEqual(upsertDbbSignalDay(rows, { date: "오늘", strong: 5, zone: 5 }), rows)
  assert.deepEqual(upsertDbbSignalDay(rows, null), rows)
})

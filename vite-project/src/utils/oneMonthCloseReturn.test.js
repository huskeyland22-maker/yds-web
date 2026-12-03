import assert from "node:assert/strict"
import test from "node:test"
import { formatOneMonthReturn, oneMonthCloseReturnPct } from "./oneMonthCloseReturn.js"

test("one month return uses the close on or before 30 days earlier", () => {
  const bars = [
    { date: "20261001", close: 100 },
    { date: "20261102", close: 80 },
    { date: "20261202", close: 90 },
  ]
  assert.equal(oneMonthCloseReturnPct(bars), 12.5)
})

test("missing anchor close stays empty", () => {
  assert.equal(oneMonthCloseReturnPct([{ date: "20261201", close: 10 }, { date: "20261202", close: 11 }]), null)
  assert.equal(formatOneMonthReturn(null), "—")
  assert.equal(formatOneMonthReturn(-8.94), "-8.9%")
})

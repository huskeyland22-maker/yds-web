import assert from "node:assert/strict"
import test from "node:test"
import { mapPanicIndexHistoryRowToClient } from "../../../api/_lib/panicIndexHistoryColumns.js"
import {
  normalizePanicPayload,
  panicIndexHistoryRowFromSnapshot,
} from "../../../api/_lib/panicSnapshot.js"
import { resolveHomePutCallDisplay } from "../content/ydsHomeSummaryEngine.js"
import {
  getPanicScoreV2,
  scoreCnnV2,
  scoreTotalPutCallV2,
  scoreVixV2,
} from "./tradingScores.js"
import {
  PANIC_CORE3_BLOCK_TEMPLATE,
  coerceMetricValue,
  parseMetricPasteText,
} from "./parseMetricPaste.js"
import { panicDataFromHubMetrics } from "./resolveLatestPanicMetrics.js"

const REQUIRED = ["vix", "fearGreed", "putCall"]

function block(putCallLine) {
  return `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 패닉 지수 | 2026-12-03
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
① VIX                 18.38
② CNN Fear & Greed       32
③ ${putCallLine}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`
}

test("mobile template shows Cboe Total P/C example 0.89", () => {
  assert.match(PANIC_CORE3_BLOCK_TEMPLATE, /Cboe Total P\/C/)
  assert.match(PANIC_CORE3_BLOCK_TEMPLATE, /0\.89/)
  const parsed = parseMetricPasteText(PANIC_CORE3_BLOCK_TEMPLATE, REQUIRED)
  assert.equal(parsed.data.putCall, 0.89)
  assert.equal(parsed.data.vix, 18.38)
  assert.equal(parsed.data.fearGreed, 32)
  assert.deepEqual(parsed.errors, [])
})

test("0.89 stays 0.89 through parse, and a date is not stored as Put/Call", () => {
  assert.equal(coerceMetricValue("0.89"), 0.89)
  assert.equal(coerceMetricValue(0.89), 0.89)
  assert.equal(coerceMetricValue(11), 11)
  assert.equal(coerceMetricValue(12), 12)

  const plain = parseMetricPasteText(block("Cboe Total P/C       0.89"), REQUIRED)
  assert.equal(plain.data.putCall, 0.89)
  assert.equal(plain.data.vix, 18.38)
  assert.equal(plain.data.fearGreed, 32)

  const december = parseMetricPasteText(block("Cboe Total P/C       12/01/2026 0.89"), REQUIRED)
  assert.equal(december.data.putCall, 0.89)
  assert.equal(december.errors.length, 0)

  const november = parseMetricPasteText(block("Cboe Total P/C       11/20 0.98"), REQUIRED)
  assert.equal(november.data.putCall, 0.98)

  const change = parseMetricPasteText(block("Cboe Total P/C       0.89 +12%"), REQUIRED)
  assert.equal(change.data.putCall, 0.89)
})

test("two unmarked Put/Call numbers are an error, and 11 or 12 is not rescaled", () => {
  const mixed = parseMetricPasteText(block("Cboe Total P/C       0.89 12"), REQUIRED)
  assert.equal(mixed.data.putCall, null)
  assert.equal(mixed.ok, false)
  assert.match(mixed.errors.join("\n"), /Cboe Total P\/C/)

  const eleven = parseMetricPasteText(block("Cboe Total P/C       11"), REQUIRED)
  assert.equal(eleven.data.putCall, 11)
  assert.equal(eleven.errors.length, 0)

  const twelve = parseMetricPasteText(block("Cboe Total P/C       12"), REQUIRED)
  assert.equal(twelve.data.putCall, 12)
})

test("save payload and latest read keep put_call 0.89, and the PC mapping shows 0.89", () => {
  const snap = normalizePanicPayload(
    { vix: 18.38, fearGreed: 32, putCall: 0.89, tradeDate: "2026-12-03" },
    { source: "manual", tradeDate: "2026-12-03" },
  )
  assert.equal(snap.putCall, 0.89)
  const row = panicIndexHistoryRowFromSnapshot(snap)
  assert.equal(row.put_call, 0.89)
  assert.equal(row.vix, 18.38)
  assert.equal(row.fear_greed, 32)

  const latest = mapPanicIndexHistoryRowToClient(row)
  assert.equal(latest.putCall, 0.89)
  assert.equal(latest.vix, 18.38)
  assert.equal(latest.fearGreed, 32)

  const hub = panicDataFromHubMetrics({
    vix: latest.vix,
    fearGreed: latest.fearGreed,
    putCall: latest.putCall,
    updatedAt: "2026-12-03T12:00:00.000Z",
  })
  assert.equal(hub.putCall, 0.89)

  const home = resolveHomePutCallDisplay(hub.putCall)
  assert.equal(home.ok, true)
  assert.equal(home.display, "0.89")
  assert.equal(resolveHomePutCallDisplay(12).ok, false)
})

test("PANIC V2 scores 0.89 with the existing formula and withholds 11 and 12", () => {
  const data = {
    vix: 18.38,
    fearGreed: 32,
    putCall: 0.89,
    updatedAt: new Date().toISOString(),
    source: "manual",
  }
  const score = getPanicScoreV2(data)
  const expected = Math.round(
    0.45 * scoreVixV2(data.vix) + 0.35 * scoreCnnV2(data.fearGreed) + 0.2 * scoreTotalPutCallV2(data.putCall),
  )
  assert.equal(scoreTotalPutCallV2(0.89), 0)
  assert.equal(score, expected)
  assert.equal(typeof score, "number")
  assert.equal(getPanicScoreV2({ ...data, putCall: 12 }), null)
  assert.equal(getPanicScoreV2({ ...data, putCall: 11 }), null)
  assert.equal(scoreTotalPutCallV2(12), null)
  assert.equal(scoreTotalPutCallV2(11), null)
})

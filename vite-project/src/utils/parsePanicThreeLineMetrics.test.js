import assert from "node:assert/strict"
import test from "node:test"
import {
  PANIC_CORE3_BLOCK_TEMPLATE,
  parsePanicThreeLineMetrics,
} from "./parseMetricPaste.js"

const REQUIRED = ["vix", "fearGreed", "putCall"]

test("three numeric lines map to VIX, CNN, Put/Call", () => {
  const parsed = parsePanicThreeLineMetrics(PANIC_CORE3_BLOCK_TEMPLATE, REQUIRED)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.data.vix, 18.46)
  assert.equal(parsed.data.fearGreed, 47)
  assert.equal(parsed.data.putCall, 0.8)
  assert.equal(parsed.tradeDate, null)
  assert.deepEqual(parsed.errors, [])
})

test("blank lines are ignored and values stay ordered", () => {
  const parsed = parsePanicThreeLineMetrics("\n18.46\n\n47\n0.80\n", REQUIRED)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.data.vix, 18.46)
  assert.equal(parsed.data.fearGreed, 47)
  assert.equal(parsed.data.putCall, 0.8)
})

test("wrong line count or labeled text blocks save readiness", () => {
  const short = parsePanicThreeLineMetrics("18.46\n47", REQUIRED)
  assert.equal(short.ok, false)
  assert.match(short.errors.join("\n"), /3줄/)

  const labeled = parsePanicThreeLineMetrics("VIX 18.46\n47\n0.80", REQUIRED)
  assert.equal(labeled.ok, false)
  assert.equal(labeled.data.vix, null)
})

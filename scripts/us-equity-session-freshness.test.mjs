/**
 * US equity session + Panic core freshness (node:test).
 *   node --test scripts/us-equity-session-freshness.test.mjs
 *
 * Task 243 PANIC-FRESHNESS-PORT — does not mutate score formulas.
 */
import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { computePanicServeMeta } from "../api/_lib/panicServeMeta.js"
import {
  americaNyWallTimeToUtcMs,
  classifyPanicCoreFreshness,
  isUsEquityClosedDay,
  resolveUsEquitySession,
  rollBackToUsTradingDay,
  panicCoreMetricsComplete,
} from "../api/_lib/usEquitySessionFreshness.js"

function atNy(dateKey, hour, minute) {
  return new Date(americaNyWallTimeToUtcMs(dateKey, hour, minute, 0))
}

const fri = {
  date: "2026-11-20",
  vix: 35.89,
  fearGreed: 10,
  putCall: 11,
  updatedAt: "2026-11-20T21:05:00.000Z",
}

describe("us equity calendar", () => {
  it("marks weekends and listed holidays closed", () => {
    assert.equal(isUsEquityClosedDay("2026-11-21"), true)
    assert.equal(isUsEquityClosedDay("2026-11-22"), true)
    assert.equal(isUsEquityClosedDay("2026-11-26"), true)
    assert.equal(isUsEquityClosedDay("2026-11-20"), false)
    assert.equal(rollBackToUsTradingDay("2026-11-22"), "2026-11-20")
    assert.equal(rollBackToUsTradingDay("2026-11-26"), "2026-11-25")
  })
})

describe("panic core freshness scenarios", () => {
  it("Friday after close with Friday data → live", () => {
    const now = atNy("2026-11-20", 22, 30)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-20", coreComplete: true, now })
    assert.equal(r.status, "live")
    assert.equal(r.isStaleCompatible, false)
  })

  it("Saturday with Friday data → live", () => {
    const now = atNy("2026-11-21", 12, 0)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-20", coreComplete: true, now })
    assert.equal(r.session.phase, "calendar_closed")
    assert.equal(r.status, "live")
  })

  it("Sunday with Friday data → live", () => {
    const now = atNy("2026-11-22", 18, 0)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-20", coreComplete: true, now })
    assert.equal(r.status, "live")
  })

  it("Monday pre-open with Friday data → live", () => {
    const now = atNy("2026-11-23", 8, 0)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-20", coreComplete: true, now })
    assert.equal(r.session.phase, "pre_open")
    assert.equal(r.status, "live")
  })

  it("Monday during session with Friday data → waiting", () => {
    const now = atNy("2026-11-23", 11, 0)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-20", coreComplete: true, now })
    assert.equal(r.session.phase, "open")
    assert.equal(r.status, "waiting")
    assert.equal(r.isStaleCompatible, false)
  })

  it("Monday within post-close grace with Friday data → waiting", () => {
    const now = atNy("2026-11-23", 18, 0)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-20", coreComplete: true, now })
    assert.equal(r.session.phase, "grace")
    assert.equal(r.status, "waiting")
  })

  it("Monday after grace with Friday data → delayed", () => {
    const now = atNy("2026-11-23", 22, 30)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-20", coreComplete: true, now })
    assert.equal(r.session.phase, "after_grace")
    assert.equal(r.status, "delayed")
    assert.equal(r.isStaleCompatible, true)
  })

  it("Monday after grace with Monday data → live", () => {
    const now = atNy("2026-11-23", 22, 30)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-23", coreComplete: true, now })
    assert.equal(r.status, "live")
  })

  it("Thanksgiving closed day with prior trading day → live", () => {
    const now = atNy("2026-11-26", 15, 0)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-25", coreComplete: true, now })
    assert.equal(isUsEquityClosedDay("2026-11-26"), true)
    assert.equal(r.status, "live")
  })

  it("Tuesday after grace with only Friday data → delayed", () => {
    const now = atNy("2026-11-24", 22, 30)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-20", coreComplete: true, now })
    assert.equal(r.status, "delayed")
  })

  it("incomplete core → error / stale-compatible", () => {
    const now = atNy("2026-11-21", 12, 0)
    const r = classifyPanicCoreFreshness({ asOfDate: "2026-11-20", coreComplete: false, now })
    assert.equal(r.status, "error")
    assert.equal(r.isStaleCompatible, true)
  })

  it("missing asOf → error", () => {
    const now = atNy("2026-11-21", 12, 0)
    const r = classifyPanicCoreFreshness({ asOfDate: null, coreComplete: true, now })
    assert.equal(r.status, "error")
  })

  it("DST spring-forward Monday session phases", () => {
    const pre = resolveUsEquitySession(atNy("2026-03-09", 8, 0))
    const open = resolveUsEquitySession(atNy("2026-03-09", 10, 0))
    assert.equal(pre.phase, "pre_open")
    assert.equal(open.phase, "open")
  })

  it("standard-time November Monday open window", () => {
    const open = resolveUsEquitySession(atNy("2026-11-23", 10, 0))
    assert.equal(open.nyDate, "2026-11-23")
    assert.equal(open.phase, "open")
  })

  it("regular trading day is not early close", () => {
    const s = resolveUsEquitySession(atNy("2026-11-23", 15, 0))
    assert.equal(s.earlyCloseModeled, false)
    assert.equal(s.earlyClose, false)
    assert.equal(s.sessionClose.hour, 16)
    assert.equal(s.calendarStatus, "OFFICIAL_BOUNDED")
  })

  it("day-after-Thanksgiving 2026 early close at 13:00 ET", () => {
    const open = resolveUsEquitySession(atNy("2026-11-27", 12, 0))
    assert.equal(open.earlyClose, true)
    assert.equal(open.earlyCloseModeled, true)
    assert.equal(open.phase, "open")
    assert.equal(open.sessionClose.hour, 13)
    const after = resolveUsEquitySession(atNy("2026-11-27", 14, 0))
    assert.equal(after.earlyClose, true)
    assert.ok(after.phase === "grace" || after.phase === "after_grace")
  })

  it("2025-07-03 early close; still open at 12:30 ET", () => {
    const s = resolveUsEquitySession(atNy("2025-07-03", 12, 30))
    assert.equal(isUsEquityClosedDay("2025-07-03"), false)
    assert.equal(s.earlyClose, true)
    assert.equal(s.phase, "open")
  })

  it("2025-07-03 after 13:00 ET leaves open phase", () => {
    const s = resolveUsEquitySession(atNy("2025-07-03", 13, 30))
    assert.equal(s.earlyClose, true)
    assert.notEqual(s.phase, "open")
  })

  it("year outside 2025–2027 → calendarStatus UNKNOWN (no invented early close)", () => {
    const s = resolveUsEquitySession(atNy("2024-11-29", 12, 0))
    assert.equal(s.calendarStatus, "UNKNOWN")
    assert.equal(s.earlyClose, false)
  })
})

describe("official calendar citations", () => {
  it("exports NYSE Group source metadata", async () => {
    const mod = await import("../api/_lib/usEquitySessionFreshness.js")
    assert.equal(mod.US_EQUITY_CALENDAR_SOURCE.publisher.includes("NYSE"), true)
    assert.ok(String(mod.US_EQUITY_CALENDAR_SOURCE.url).includes("theice.com"))
    assert.deepEqual([...mod.US_EQUITY_CALENDAR_COVERAGE_YEARS], [2025, 2026, 2027])
  })
})

describe("core triad completeness ignores HY/BBB", () => {
  it("complete with only VIX/CNN/PC", () => {
    assert.equal(panicCoreMetricsComplete({ vix: 20, fearGreed: 40, putCall: 1 }), true)
  })

  it("HY/BBB alone do not complete core", () => {
    assert.equal(panicCoreMetricsComplete({ highYield: 9, bbbSpread: 2 }), false)
  })

  it("HY/BBB do not change freshness when triad present", () => {
    const now = atNy("2026-11-21", 12, 0)
    const base = classifyPanicCoreFreshness({
      asOfDate: "2026-11-20",
      coreComplete: panicCoreMetricsComplete({ vix: 20, fearGreed: 40, putCall: 1 }),
      now,
    })
    const withHy = classifyPanicCoreFreshness({
      asOfDate: "2026-11-20",
      coreComplete: panicCoreMetricsComplete({
        vix: 20,
        fearGreed: 40,
        putCall: 1,
        highYield: 9,
        bbbSpread: 2,
      }),
      now,
    })
    assert.equal(base.status, withHy.status)
  })
})

describe("API meta compat", () => {
  it("weekend Friday snapshot is not isStale", () => {
    const meta = computePanicServeMeta([], fri, { now: atNy("2026-11-22", 12, 0) })
    assert.equal(meta.isStale, false)
    assert.equal(meta.freshness.status, "live")
    assert.equal(meta.freshness.policy, "us_equity_session_manual_core")
  })

  it("Monday after grace with Friday snapshot is isStale", () => {
    const meta = computePanicServeMeta([], fri, { now: atNy("2026-11-23", 22, 30) })
    assert.equal(meta.isStale, true)
    assert.equal(meta.freshness.status, "delayed")
  })

  it("keeps ageMs and staleAfterMs fields", () => {
    const meta = computePanicServeMeta([], fri, { now: atNy("2026-11-21", 12, 0) })
    assert.ok("ageMs" in meta)
    assert.ok("staleAfterMs" in meta)
    assert.ok(meta.staleAfterMs >= 6 * 60 * 60 * 1000)
  })

  it("preserves Task 208 officialRowCount filtering", () => {
    const rows = [
      { metric_key: "vix", source: "HUB", updated_at: "2026-11-20T21:00:00.000Z" },
      { metric_key: "__probe_numeric__", source: "probe", updated_at: "2026-11-20T21:00:00.000Z" },
    ]
    const meta = computePanicServeMeta(rows, fri, { now: atNy("2026-11-21", 12, 0) })
    assert.equal(meta.rowCount, 2)
    assert.equal(meta.officialRowCount, 1)
    assert.deepEqual(meta.sources, ["HUB"])
  })

  it("passes early-close session fields on day-after-Thanksgiving 2026", () => {
    const data = {
      vix: 16,
      fearGreed: 40,
      putCall: 0.9,
      asOf: "2026-11-27",
      updatedAt: "2026-11-27T18:00:00.000Z",
    }
    const open = computePanicServeMeta([], data, { now: atNy("2026-11-27", 12, 30) })
    assert.equal(open.freshness.earlyClose, true)
    assert.equal(open.freshness.earlyCloseModeled, true)
    assert.equal(open.freshness.phase, "open")
    assert.equal(open.freshness.calendarStatus, "OFFICIAL_BOUNDED")
    assert.deepEqual(open.freshness.sessionClose, { hour: 13, minute: 0 })

    const after = computePanicServeMeta([], data, { now: atNy("2026-11-27", 13, 30) })
    assert.equal(after.freshness.earlyClose, true)
    assert.ok(after.freshness.phase === "grace" || after.freshness.phase === "after_grace")
  })
})

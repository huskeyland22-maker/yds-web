import {
  fetchPanicMetricsRows,
  panicObjectFromRows,
  rowsFromPanicSnapshot,
  upsertPanicMetricsRows,
} from "./panicMetricsHub.js"
import {
  fetchPanicHistoryRowBefore,
  upsertPanicIndexHistoryBatch,
  upsertPanicIndexHistoryFromPayload,
} from "./panicIndexHistory.js"
import {
  assessCollectedPanicTriad,
  blocksLatestBecauseFearGreedFallback,
  syncLatestPanicMetricsRpc,
  syncStagingLatestPanicMetrics,
} from "./latestPanicMetrics.js"
import { classifySupabaseUrlRef } from "./panicStagingWriteGuard.js"
import {
  fetchMarketCycleRowByDate,
  upsertMarketCycleHistoryFromSnapshot,
} from "./marketCycleHistory.js"
import { collectPanicMetricsLive } from "./panicCollectors.js"
import { logPanicPipelineStage } from "./panicNumeric.js"
import { upsertPanicHistoryV2ForSnapshot } from "./panicHistoryV2Db.js"
import { normalizePanicPayload, panicObjectFromSnapshot } from "./panicSnapshot.js"
import { computePanicServeMeta } from "./panicServeMeta.js"

export { computePanicServeMeta } from "./panicServeMeta.js"

export function stopPersistForManualHistory(history, snap) {
  return {
    ok: false,
    data: panicObjectFromSnapshot(snap),
    history,
    latestSync: { ok: false, code: "MANUAL_HISTORY_PROTECTED" },
    metricsSkipped: true,
    meta: null,
    rowCount: 0,
    tradeDate: snap?.tradeDate ?? null,
    panicHistoryV2: { ok: false, skipped: true, code: "MANUAL_HISTORY_PROTECTED" },
    cycleHistory: { ok: false, skipped: true, code: "MANUAL_HISTORY_PROTECTED" },
  }
}

function preserveFromExistingRows(rows) {
  const data = panicObjectFromRows(rows)
  const out = {}
  for (const k of ["bofa", "vxn", "skew"]) {
    if (data[k] != null) out[k] = data[k]
  }
  return out
}

/**
 * @param {Record<string, unknown>} body
 * @param {{ source?: string }} [opts]
 */
export async function persistPanicPayload(body, opts = {}) {
  const source = opts.source || "api"
  const tradeDate = body?.tradeDate || body?.historyDate
  const requireHistory = opts.requireHistory ?? source === "manual"
  logPanicPipelineStage("1-incoming", body)
  // Task 208: never write diagnostic __probe_numeric__ into shared panic_metrics during manual save.
  // Probe diagnostics live on the explicit ?probe=1 path only (dry-run; no shared hub write).
  const snap = normalizePanicPayload(
    { ...body, updatedAt: body.updatedAt || (tradeDate ? `${String(tradeDate).slice(0, 10)}T12:00:00.000Z` : new Date().toISOString()) },
    { tradeDate, source },
  )
  logPanicPipelineStage("2-snapshot", snap)

  let history = await upsertPanicIndexHistoryFromPayload(snap, { source, tradeDate: snap.tradeDate })
  if (history?.code === "MANUAL_HISTORY_PROTECTED") {
    return stopPersistForManualHistory(history, snap)
  }
  if (Array.isArray(body.historyRows) && body.historyRows.length > 0) {
    const batch = await upsertPanicIndexHistoryBatch(body.historyRows, { source })
    history = { ...history, batch }
    if (batch?.code === "MANUAL_HISTORY_PROTECTED") {
      return stopPersistForManualHistory(batch, snap)
    }
  }
  if (requireHistory && !history.ok) {
    const detail = history.skipped ? history.reason : history.error
    const isIncomplete =
      detail === "incomplete_core_metrics" || history.code === "INCOMPLETE_CORE_METRICS"
    if (isIncomplete) {
      const err = new Error(
        history.message ||
          "핵심 Panic Index 3개(VIX · CNN Fear & Greed · Put/Call)가 모두 입력되어야 저장할 수 있습니다.",
      )
      err.stage = "validation"
      err.statusCode = 400
      err.code = "INCOMPLETE_CORE_METRICS"
      err.missing = history.missing ?? []
      err.history = history
      throw err
    }
    const err = new Error(`panic_index_history_upsert_failed:${detail || "unknown"}`)
    err.stage = "history"
    throw err
  }

  let panicHistoryV2 = { ok: false }
  try {
    panicHistoryV2 = await upsertPanicHistoryV2ForSnapshot(snap, { source })
    if (!panicHistoryV2.ok && !panicHistoryV2.skipped) {
      console.warn("[panic] panic_history_v2 save failed", panicHistoryV2)
    } else if (panicHistoryV2.ok) {
      console.log("[panic] panic_history_v2 saved", panicHistoryV2.date, panicHistoryV2.panic_v2)
    }
  } catch (err) {
    panicHistoryV2 = {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    }
    console.warn("[panic] panic_history_v2 save error", panicHistoryV2.error)
  }

  let cycleHistory = { ok: false }
  try {
    const previous = await fetchPanicHistoryRowBefore(snap.tradeDate)
    cycleHistory = await upsertMarketCycleHistoryFromSnapshot(snap, previous, { source })
  } catch (err) {
    cycleHistory = {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    }
    console.warn("[panic] market cycle history failed", cycleHistory.error)
  }

  const latestSync = await syncLatestAfterHistory({ source, snap, history })

  const rows = rowsFromPanicSnapshot(snap)
  console.log("[panic pipeline] 3-metric-rows", rows.length)
  for (const r of rows) {
    console.log(
      "[panic pipeline] 3-row",
      r.metric_key,
      r.metric_value,
      typeof r.metric_value,
    )
  }
  let metricsError = null
  try {
    await upsertPanicMetricsRows(rows, { log: source === "manual", source })
  } catch (err) {
    metricsError = err instanceof Error ? err.message : String(err)
    console.error("[panic] panic_metrics upsert failed", metricsError)
    if (source === "manual") {
      const e = new Error(metricsError)
      e.stage = "panic_metrics"
      throw e
    }
  }

  let fresh = []
  try {
    fresh = await fetchPanicMetricsRows()
  } catch (err) {
    metricsError = metricsError || (err instanceof Error ? err.message : String(err))
  }
  const fromDb = fresh?.length ? panicObjectFromRows(fresh) : null
  const data = panicObjectFromSnapshot(snap)
  if (fromDb) data.riskRegime = fromDb.riskRegime ?? data.riskRegime
  const meta = computePanicServeMeta(fresh, data)

  let dailyReportResult = { ok: false }
  try {
    const cycleRow = cycleHistory?.ok ? await fetchMarketCycleRowByDate(snap.tradeDate) : null
    const { createAndPersistDailyReport } = await import("./dailyAiReports.js")
    dailyReportResult = await createAndPersistDailyReport(data, snap.tradeDate, {
      source,
      cycleRow,
    })
  } catch (err) {
    dailyReportResult = {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    }
    console.warn("[panic] daily report failed", dailyReportResult.error)
  }

  return {
    data,
    history,
    panicHistoryV2,
    cycleHistory,
    latestSync,
    meta,
    rowCount: fresh?.length ?? 0,
    tradeDate: snap.tradeDate,
    metricsError,
    report: dailyReportResult.ok ? dailyReportResult.report : null,
    dailyReport: dailyReportResult.ok ? dailyReportResult.daily : null,
    sectorScores: dailyReportResult.ok ? dailyReportResult.sectors : null,
    reportError: dailyReportResult.ok ? null : dailyReportResult.error || dailyReportResult.reason,
  }
}

/** Staging URL uses the trade_date sync. Any other target keeps the existing RPC call. */
export function isStagingPanicSyncTarget(env = process.env) {
  return classifySupabaseUrlRef(env.SUPABASE_URL || env.VITE_SUPABASE_URL) === "staging"
}

/**
 * Collect success, history success, and latest sync success stay separate.
 * Production does not use this plan.
 */
export function planPanicCollectResult({ staging, history, latestSync, collectGate }) {
  if (staging && collectGate && collectGate.ok === false) {
    return { ok: false, stage: "collect", code: "INCOMPLETE_CORE_METRICS" }
  }
  if (!staging) return { ok: true, stage: "production" }
  if (history?.ok !== true) return { ok: false, stage: "history", code: history?.code || history?.reason || "HISTORY_NOT_SAVED" }
  if (latestSync?.ok !== true) {
    return { ok: false, stage: "latest_sync", code: latestSync?.code || "LATEST_SYNC_FAILED" }
  }
  return { ok: true, stage: "complete", code: "UPSERTED" }
}

export function panicCollectResponseStatus(result) {
  return result?.ok === false ? 502 : 200
}

export async function syncLatestAfterHistory({ source, snap, history }) {
  if (blocksLatestBecauseFearGreedFallback(snap)) {
    return { ok: false, code: "CNN_SOURCE_NOT_CONFIRMED" }
  }
  if (!isStagingPanicSyncTarget()) {
    try {
      await syncLatestPanicMetricsRpc(snap.tradeDate)
      return { ok: true, code: "PRODUCTION_RPC" }
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err)
      console.warn("[panic] post-history sync failed", error)
      return { ok: false, code: "PRODUCTION_RPC_FAILED", error }
    }
  }
  if (source !== "cron") return { ok: false, code: "SOURCE_NOT_AUTOMATIC" }
  if (history?.ok !== true) return { ok: false, code: "HISTORY_NOT_SAVED" }
  return syncStagingLatestPanicMetrics(snap, source)
}

/** Cron / 수집기: 외부 소스 fetch → DB upsert */
export async function runPanicCollectJob() {
  const existing = await fetchPanicMetricsRows()
  const preserve = preserveFromExistingRows(existing)
  const collected = await collectPanicMetricsLive({ preserve })
  const { payload, errors, fetchedCount, partial } = collected
  const staging = isStagingPanicSyncTarget()
  const collectGate = assessCollectedPanicTriad(payload)
  if (staging && !collectGate.ok) {
    const plan = planPanicCollectResult({ staging, collectGate })
    return {
      ok: plan.ok,
      stage: plan.stage,
      code: plan.code,
      missing: collectGate.missing,
      collectedAt: new Date().toISOString(),
      fetchedCount,
      partial: true,
      collectorErrors: errors,
      latestSync: { ok: false, code: "INCOMPLETE_CORE_METRICS", missing: collectGate.missing },
    }
  }
  const result = await persistPanicPayload(payload, { source: "cron" })
  const plan = planPanicCollectResult({
    staging,
    history: result.history,
    latestSync: result.latestSync,
    collectGate,
  })
  return {
    ok: plan.ok,
    stage: plan.stage,
    code: plan.code,
    collectedAt: new Date().toISOString(),
    fetchedCount,
    partial,
    collectorErrors: errors,
    ...result,
  }
}

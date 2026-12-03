import {
  fetchPanicIndexHistoryRaw,
  mapPanicIndexHistoryRowToClient,
  PANIC_INDEX_HISTORY_SELECT,
} from "./panicIndexHistoryColumns.js"
import { supabaseRest } from "./supabaseRest.js"
import { panicObjectFromSnapshot } from "./panicSnapshot.js"

/** Staging latest_panic_metrics columns. `date` and `panic_score` are not in the live table. */
export function latestPanicMetricsRowFromSnapshot(snap) {
  return {
    id: "global",
    trade_date: snap.tradeDate,
    vix: snap.vix,
    vxn: snap.vxn,
    fear_greed: snap.fearGreed,
    put_call: snap.putCall,
    move: snap.move,
    bofa: snap.bofa,
    skew: snap.skew,
    hy_oas: snap.highYield,
    updated_at: snap.updatedAt,
  }
}

export async function syncLatestPanicMetricsRpc(tradeDate) {
  const body = tradeDate ? { p_date: tradeDate } : {}
  return supabaseRest("rpc/sync_latest_panic_metrics", {
    method: "POST",
    prefer: "return=representation",
    body,
  })
}

/** Collector payload → Staging RPC arguments. History rows are not an input. */
export function buildStagingLatestSyncRpcBody(snap, source) {
  return {
    p_trade_date: panicObservationDateFromRow({ trade_date: snap?.tradeDate }) || null,
    p_vix: finiteOrNull(snap?.vix),
    p_fear_greed: finiteOrNull(snap?.fearGreed),
    p_put_call: finiteOrNull(snap?.putCall),
    p_source: source ?? null,
  }
}

/** alternative.me is not CNN and must not become the latest snapshot. */
export function blocksLatestBecauseFearGreedFallback(snap) {
  return snap?.fearGreedOrigin === "alternative_me"
}

/** VIX, CNN Fear & Greed, and Put/Call must all be finite before a cron write. */
export function assessCollectedPanicTriad(payload) {
  const missing = []
  if (finiteOrNull(payload?.vix) == null) missing.push("vix")
  if (finiteOrNull(payload?.fearGreed ?? payload?.fear_greed) == null) missing.push("fearGreed")
  if (finiteOrNull(payload?.putCall ?? payload?.put_call) == null) missing.push("putCall")
  return { ok: missing.length === 0, missing }
}

/**
 * @param {unknown} raw
 * @returns {{ ok: boolean, code: string, error?: string }}
 */
export function interpretLatestPanicSyncResult(raw) {
  const body = Array.isArray(raw) ? raw[0] : raw
  if (!body || typeof body !== "object") {
    return { ok: false, code: "LATEST_SYNC_FAILED", error: "unrecognized_rpc_result" }
  }
  const code = typeof body.code === "string" ? body.code : ""
  if (body.ok === true && code === "UPSERTED") return { ok: true, code: "UPSERTED" }
  if (body.ok === true) return { ok: false, code: code || "LATEST_SYNC_FAILED", error: "missing_upserted_code" }
  return { ok: false, code: code || "LATEST_SYNC_FAILED" }
}

/**
 * Staging sync. Manual input never writes the latest row.
 * A missing RPC or a rejected write returns ok:false. It does not throw.
 */
export async function syncStagingLatestPanicMetrics(snap, source) {
  if (source !== "cron") {
    return { ok: false, code: "SOURCE_NOT_AUTOMATIC" }
  }
  const body = buildStagingLatestSyncRpcBody(snap, source)
  if (body.p_trade_date == null || body.p_vix == null || body.p_fear_greed == null || body.p_put_call == null) {
    return { ok: false, code: "INCOMPLETE_CORE_METRICS" }
  }
  try {
    const raw = await supabaseRest("rpc/sync_latest_panic_metrics", {
      method: "POST",
      prefer: "return=representation",
      body,
    })
    return interpretLatestPanicSyncResult(raw)
  } catch (err) {
    return {
      ok: false,
      code: "LATEST_SYNC_FAILED",
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

/** Staging public.latest_panic_metrics — trade_date exists; date, panic_score, gs_sentiment do not. */
export const LATEST_PANIC_METRICS_CORE_SELECT =
  "id,trade_date,vix,vxn,put_call,fear_greed,move,bofa,skew,hy_oas,updated_at"

function finiteOrNull(value) {
  if (value == null || value === "") return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** latest_panic_metrics.trade_date, or panic_index_history.date. Never invents today. */
export function panicObservationDateFromRow(row) {
  const raw = row?.trade_date ?? row?.date ?? ""
  const text = String(raw).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : ""
}

/** panic_index_history (panic_history) 핵심 컬럼만 — alias 컬럼 제외 */
export const PANIC_INDEX_HISTORY_CORE_SELECT = PANIC_INDEX_HISTORY_SELECT

export async function fetchLatestPanicMetricsRow() {
  const result = await supabaseRest(
    `latest_panic_metrics?select=${LATEST_PANIC_METRICS_CORE_SELECT}&id=eq.global&limit=1`,
    { method: "GET" },
  )
  console.log("panic latest result", result)
  if (!result || !Array.isArray(result) || !result[0]) return null
  return result[0]
}

/** @returns {Record<string, unknown> | null} panic_index_history 최신 1건 */
export async function fetchLatestPanicIndexHistoryCore() {
  const result = await fetchPanicIndexHistoryRaw(supabaseRest, "order=date.desc&limit=1")
  if (!result.length) return null
  return result[0]
}

export function panicObjectFromLatestRow(row) {
  if (!row) return null
  const snap = {
    tradeDate: panicObservationDateFromRow(row),
    updatedAt: row.updated_at ?? null,
    source: "db",
    vix: row.vix,
    vxn: row.vxn,
    fearGreed: row.fear_greed,
    putCall: row.put_call,
    bofa: row.bofa,
    move: row.move,
    skew: row.skew,
    highYield: finiteOrNull(row.hy_oas),
  }
  const data = panicObjectFromSnapshot(snap)
  if (snap.tradeDate) data.date = snap.tradeDate
  if (row.panic_score != null && Number.isFinite(Number(row.panic_score))) {
    data.panicIndex = Number(row.panic_score)
  }
  return data
}

/**
 * Latest snapshot is current only when latest_panic_metrics returns a row.
 * History stays labeled and is not copied into the current payload.
 */
export function resolvePanicLatestServe({ latestRow = null, latestError = null, historyRow = null } = {}) {
  const fromLatest = panicObjectFromLatestRow(latestRow)
  const fromHistory = panicObjectFromHistoryCoreRow(historyRow)
  const historyAsOf = panicObservationDateFromRow(historyRow)
  const historySource = typeof historyRow?.source === "string" ? historyRow.source : null
  const historical = fromHistory
    ? {
        classification: historySource === "manual" ? "historical_manual" : "historical",
        asOf: historyAsOf || null,
        source: historySource,
        vix: finiteOrNull(fromHistory.vix),
        fearGreed: finiteOrNull(fromHistory.fearGreed),
        putCall: finiteOrNull(fromHistory.putCall),
      }
    : null

  if (fromLatest) {
    return {
      latestStatus: "OK",
      empty: false,
      data: { ...fromLatest, latestStatus: "OK", observationClass: "latest" },
      historical,
    }
  }

  const latestStatus = latestError ? "ERROR" : "NO_DATA"
  return {
    latestStatus,
    empty: true,
    data: {
      latestStatus,
      observationClass: "none",
      vix: null,
      fearGreed: null,
      putCall: null,
      highYield: null,
      bofa: null,
    },
    historical,
  }
}

/** panic_index_history row → 클라이언트 panic 객체 */
export function panicObjectFromHistoryCoreRow(row) {
  return panicObjectFromLatestRow(row)
}

export { mapPanicIndexHistoryRowToClient }

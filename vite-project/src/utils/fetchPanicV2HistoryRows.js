/**
 * panic_index_history 조회 (읽기 전용). 저장·스키마 변경 없음.
 */
import { fetchPanicIndexHistory } from "../config/api.js"
import { getSupabaseBrowserClient } from "../lib/supabaseBrowser.js"

function mapRow(row) {
  if (!row || typeof row !== "object") return null
  const date = String(row.date ?? "").slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  return {
    date,
    vix: row.vix,
    fearGreed: row.fearGreed ?? row.fear_greed,
    putCall: row.putCall ?? row.put_call,
    source: row.source ?? null,
  }
}

/**
 * @param {{ limit?: number }} [opts]
 * @returns {Promise<{ rows: object[], source: string }>}
 */
export async function fetchPanicV2HistoryRows(opts = {}) {
  const limit = Math.min(Math.max(Number(opts.limit) || 400, 1), 2000)
  const client = getSupabaseBrowserClient()
  if (client) {
    const { data, error } = await client
      .from("panic_index_history")
      .select("date,vix,fear_greed,put_call,source")
      .order("date", { ascending: true })
      .limit(limit)
    if (!error && Array.isArray(data)) {
      return {
        rows: data.map(mapRow).filter(Boolean),
        source: "supabase",
      }
    }
  }

  try {
    const rows = await fetchPanicIndexHistory({ limit })
    const list = Array.isArray(rows) ? rows : []
    return {
      rows: list.map(mapRow).filter(Boolean),
      source: "api_history",
    }
  } catch {
    return { rows: [], source: "empty" }
  }
}

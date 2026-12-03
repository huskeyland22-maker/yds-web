/**
 * 81–82 — CORE staging/local bridge (Board snapshot + optional core-latest API).
 * Does not mutate CCI license-safe bridge.
 */

import { adaptCoreRiskSnapshot, loadCoreRiskUiModel } from "./coreRiskBridge.js"
import { buildCoreReleaseReliabilitySummary } from "../../../src/yds-credit-cycle-engine/promotion/coreReleaseMetadataGovernance.js"

const CORE_API = "/api/credit-cycle-core?mode=core-latest"
const MONITOR_HINTS_URL = "/credit-cycle/core-history/index.json"
const HISTORY_URL = "/credit-cycle/core-domain-history.json"

/**
 * Prefer API core-latest when available; fall back to public snapshot.
 */
export async function loadCoreRiskProductModel() {
  const historyQuality = await loadHistoryQualityHint()
  try {
    const res = await fetch(CORE_API, { cache: "no-store" })
    if (res.ok) {
      const json = await res.json()
      if (json?.ok && json.core_risk) {
        const adapted = adaptCoreRiskSnapshot({
          feed_status: json.feed_status,
          core_risk: json.core_risk,
          research_reference_only: json.research_reference_only,
        })
        return {
          ...adapted,
          transport: "api_core_latest",
          published: Boolean(json.published),
          refresh: buildRefreshMeta(adapted.core_risk, json, historyQuality),
          release_reliability: buildCoreReleaseReliabilitySummary({
            tipCoreRisk: adapted.core_risk,
            historyQuality,
          }),
        }
      }
    }
  } catch {
    /* fall through to public snapshot */
  }

  const local = await loadCoreRiskUiModel()
  return {
    ...local,
    transport: "public_snapshot",
    published: local.loadStatus === "VERIFIED_PRODUCT_FEED",
    refresh: buildRefreshMeta(local.core_risk, null, historyQuality),
    release_reliability: buildCoreReleaseReliabilitySummary({
      tipCoreRisk: local.core_risk,
      historyQuality,
    }),
  }
}

async function loadHistoryQualityHint() {
  try {
    const res = await fetch(HISTORY_URL, { cache: "no-store" })
    if (!res.ok) return null
    const json = await res.json()
    return json?.quality || null
  } catch {
    return null
  }
}

function buildRefreshMeta(cr, apiJson, historyQuality = null) {
  const integrity = cr?.as_of_integrity || null
  const feats = cr?.feature_scores_by_id || {}
  const tipPubDates = Object.values(feats)
    .map((r) => r?.publication_date)
    .filter(Boolean)
  const tipPubUnique = [...new Set(tipPubDates)]
  const cov = historyQuality?.release_date_coverage || null
  return {
    last_success_collection: cr?.retrieval_date || apiJson?.retrieval_date || null,
    latest_observation: cr?.as_of || apiJson?.as_of || null,
    latest_publication:
      tipPubUnique.length === 1 ? tipPubUnique[0] : tipPubUnique.length ? "MULTI" : null,
    tip_features_with_publication_date: tipPubDates.length,
    tip_item_status: tipPubDates.length === 8 ? "RELEASE_DATE_ONLY" : null,
    vintage_available: false,
    vintage_status: "VINTAGE_UNAVAILABLE",
    history_release_coverage: cov
      ? {
          RELEASE_DATE_VERIFIED: cov.RELEASE_DATE_VERIFIED ?? null,
          RELEASE_DATE_PARTIAL: cov.RELEASE_DATE_PARTIAL ?? null,
          RELEASE_DATE_UNAVAILABLE: cov.RELEASE_DATE_UNAVAILABLE ?? null,
        }
      : null,
    observation_vs_retrieval_note:
      cr?.as_of && cr?.retrieval_date
        ? `observation=${cr.as_of} retrieval=${cr.retrieval_date} (do not confuse)`
        : null,
    observation_vs_publication_note:
      "관측일 ≠ 발표일 ≠ vintage. 발표일 증거 ≠ 당시 공개값 복원.",
    pit_class: cr?.pit_class || "NON_STRICT_PIT",
    strict_pit: "STRICT_PIT_BLOCKED",
    freshness: integrity?.freshness || null,
    display_as_current_live: integrity?.display_as_current_live === true,
    score_computable: cr?.R_core != null && cr?.feed_status === "VERIFIED_PRODUCT_FEED",
    feed_status: cr?.feed_status || "UNKNOWN",
  }
}

export async function loadCoreHistoryIndex() {
  try {
    const res = await fetch(MONITOR_HINTS_URL, { cache: "no-store" })
    if (!res.ok) return { entries: [], error: `http_${res.status}` }
    return await res.json()
  } catch (e) {
    return { entries: [], error: e?.message || "fetch_failed" }
  }
}

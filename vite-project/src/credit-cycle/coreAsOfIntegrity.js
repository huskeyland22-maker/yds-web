/**
 * Task 174 — CORE as_of / freshness integrity (display only).
 * Does not change R_core, DS/DQ/DR, weights, or regime logic.
 * Never promotes retrieval_date / generated_at / created_at as observation as_of.
 */

export const CORE_FRESHNESS = Object.freeze({
  CURRENT: "CURRENT",
  STALE: "STALE",
  RECONSTRUCTED: "RECONSTRUCTED",
  NON_STRICT_PIT: "NON_STRICT_PIT",
  UNKNOWN: "UNKNOWN",
  UNAVAILABLE: "UNAVAILABLE",
})

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * @param {unknown} value
 * @returns {string|null}
 */
export function toIsoDay(value) {
  const s = String(value ?? "").trim()
  if (DAY_RE.test(s.slice(0, 10))) return s.slice(0, 10)
  return null
}

/**
 * Observation as_of only — never retrieval/collection/generated timestamps.
 * @param {object|null|undefined} core
 */
export function pickCoreObservationAsOf(core) {
  if (!core || typeof core !== "object") return null
  for (const key of ["as_of", "observation_period", "observation_date"]) {
    const d = toIsoDay(core[key])
    if (d) return d
  }
  // Never fall back to retrieval_date / generated_at / created_at / updated_at.
  return null
}

/**
 * @param {object|null|undefined} core
 */
export function pickCoreRetrievalDate(core) {
  if (!core || typeof core !== "object") return null
  return toIsoDay(core.retrieval_date) || toIsoDay(core.last_success_collection) || null
}

/**
 * Assess display freshness / provenance without inventing calendar day thresholds.
 * CURRENT only when observation day equals retrieval day (evidence of same-day tip).
 * Observation behind retrieval → STALE (not "live today").
 *
 * @param {object|null|undefined} core
 * @param {{ generated_at?: string|null }} [envelope]
 */
export function assessCoreAsOfIntegrity(core, envelope = {}) {
  const as_of = pickCoreObservationAsOf(core)
  const retrieval_date = pickCoreRetrievalDate(core)
  const generated_at = toIsoDay(envelope.generated_at) || toIsoDay(core?.generated_at)
  const pit_class = String(core?.pit_class || "NON_STRICT_PIT")
  const feed = String(core?.feed_status || "")
  const origin = String(
    core?.signal_origin || core?.provenance || core?.origin || "",
  ).toUpperCase()

  const flags = {
    non_strict_pit: pit_class === "NON_STRICT_PIT" || pit_class.includes("NON_STRICT"),
    not_calibrated: core?.calibration_status === "NOT_CALIBRATED" || !core?.risk_grade,
    reconstructed:
      origin.includes("RECONSTRUCT") ||
      String(core?.label || "").includes("RESEARCH_VALIDATION") ||
      core?.research_reference_only === true,
  }

  /** @type {string} */
  let freshness = CORE_FRESHNESS.UNKNOWN
  /** @type {string[]} */
  const reasons = []

  if (!core || typeof core !== "object") {
    freshness = CORE_FRESHNESS.UNAVAILABLE
    reasons.push("core_missing")
  } else if (feed === "NO_VERIFIED_PRODUCT_FEED" && core.R_core == null && !as_of) {
    freshness = CORE_FRESHNESS.UNAVAILABLE
    reasons.push("feed_unavailable")
  } else if (!as_of) {
    freshness = CORE_FRESHNESS.UNKNOWN
    reasons.push("as_of_missing")
  } else if (flags.reconstructed) {
    freshness = CORE_FRESHNESS.RECONSTRUCTED
    reasons.push("reconstructed_or_research_tip")
  } else if (retrieval_date && as_of < retrieval_date) {
    freshness = CORE_FRESHNESS.STALE
    reasons.push("observation_behind_retrieval")
  } else if (retrieval_date && as_of === retrieval_date) {
    freshness = CORE_FRESHNESS.CURRENT
    reasons.push("observation_equals_retrieval")
  } else if (!retrieval_date) {
    freshness = CORE_FRESHNESS.UNKNOWN
    reasons.push("retrieval_missing_cannot_claim_current")
  } else if (as_of > retrieval_date) {
    // Future observation vs retrieval is inconsistent — do not claim CURRENT.
    freshness = CORE_FRESHNESS.UNKNOWN
    reasons.push("observation_after_retrieval_inconsistent")
  }

  const display_as_current_live = freshness === CORE_FRESHNESS.CURRENT && !flags.reconstructed

  return {
    schema_version: "yds_core_asof_integrity-174-0.1.0",
    as_of,
    retrieval_date,
    generated_at,
    pit_class,
    freshness,
    display_as_current_live,
    flags,
    reasons,
    labels: {
      observation: as_of ? `관측 ${as_of}` : "관측일 미확인",
      retrieval: retrieval_date ? `수집 ${retrieval_date}` : "수집일 미확인",
      freshness_ko: freshnessLabelKo(freshness),
      pit_ko: flags.non_strict_pit ? "NON_STRICT_PIT · Strict PIT 아님" : pit_class,
      calibration_ko: flags.not_calibrated ? "미보정 · 참고" : null,
    },
    stamp_line: buildStampLine(as_of, retrieval_date, freshness, flags),
  }
}

function freshnessLabelKo(freshness) {
  switch (freshness) {
    case CORE_FRESHNESS.CURRENT:
      return "관측=수집 (당일 정합)"
    case CORE_FRESHNESS.STALE:
      return "관측일이 수집일보다 이전 · 최신 실시간 아님"
    case CORE_FRESHNESS.RECONSTRUCTED:
      return "재구성/연구 참고 · 실시간 아님"
    case CORE_FRESHNESS.UNKNOWN:
      return "신선도 미확인"
    case CORE_FRESHNESS.UNAVAILABLE:
      return "데이터 없음"
    default:
      return String(freshness)
  }
}

function buildStampLine(as_of, retrieval_date, freshness, flags) {
  const parts = []
  parts.push(as_of ? `관측 ${as_of}` : "관측일 —")
  if (retrieval_date) parts.push(`수집 ${retrieval_date}`)
  if (freshness === CORE_FRESHNESS.STALE) parts.push("최신 실시간 아님")
  if (freshness === CORE_FRESHNESS.RECONSTRUCTED) parts.push("재구성")
  if (freshness === CORE_FRESHNESS.UNKNOWN) parts.push("신선도 미확인")
  if (flags.non_strict_pit) parts.push("NON_STRICT_PIT")
  if (flags.not_calibrated) parts.push("미보정")
  return parts.join(" · ")
}

/**
 * Guard: refuse to treat retrieval/generated as observation.
 * @param {object} payload
 */
export function assertObservationNotOverwrittenByRetrieval(payload) {
  const as_of = pickCoreObservationAsOf(payload)
  const retrieval = pickCoreRetrievalDate(payload)
  const generated = toIsoDay(payload?.generated_at)
  return {
    ok: true,
    as_of,
    retrieval_date: retrieval,
    generated_at: generated,
    retrieval_used_as_as_of: Boolean(
      !payload?.as_of && !payload?.observation_period && retrieval && as_of === retrieval,
    ),
  }
}

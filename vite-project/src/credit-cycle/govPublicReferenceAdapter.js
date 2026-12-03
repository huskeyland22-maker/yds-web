/**
 * CORE government public reference adapter — FDIC / Treasury / SEC.
 * REFERENCE ONLY · never merges into R_core · preserves Board tip path.
 */

const SNAPSHOT_URL = "/credit-cycle/core-gov-reference-snapshot.json"

/**
 * @param {object | null} json
 */
export function adaptGovPublicReference(json) {
  if (!json || typeof json !== "object") {
    return {
      ready: false,
      into_r_core: false,
      feed_status: "NO_REFERENCE_FEED",
      providers: {},
      indicators: [],
      domain_mapping: null,
      notes: ["gov reference snapshot unavailable"],
    }
  }

  const providers = json.providers || {}
  const indicators = [
    ...(providers.fdic?.indicators || []),
    ...(providers.treasury?.indicators || []),
    ...(providers.sec?.indicators || []),
  ].map((row) => ({
    id: row.id,
    label: row.label,
    provider: row.source?.includes("FDIC")
      ? "FDIC"
      : row.source?.includes("Treasury")
        ? "US_TREASURY"
        : row.source?.includes("SEC")
          ? "SEC_EDGAR"
          : row.provider || "UNKNOWN",
    observation_value: row.observation_value ?? null,
    risk_score: null, // reference layer does not mint calibrated risk into R_core
    observation_date: row.observation_date || null,
    publication_date: row.publication_date ?? null,
    retrieved_at: row.retrieved_at || json.retrieved_at || null,
    vintage_date: row.vintage_date ?? null,
    source: row.source || null,
    source_url: row.source_url || null,
    quality_status: row.quality_status || "NON_STRICT_PIT",
    calibration_status: row.calibration_status || "NOT_CALIBRATED",
    rights_status: row.rights_status || "RIGHTS_CONDITIONAL",
    domain_role: row.domain_role || "REFERENCE",
    unit: row.unit || null,
    status: row.status || (row.observation_value != null ? "OK" : "NOT_AVAILABLE"),
    note: row.note || null,
    into_r_core: false,
    ticker: row.ticker || null,
    form: row.form || null,
    accession: row.accession || null,
  }))

  return {
    ready: Boolean(json.connected?.fdic || json.connected?.treasury || json.connected?.sec),
    schema_version: json.schema_version || null,
    generated_at: json.generated_at || null,
    retrieved_at: json.retrieved_at || null,
    feed_status: json.feed_status || "REFERENCE_ONLY",
    into_r_core: false,
    pit_class: json.pit_class || "NON_STRICT_PIT",
    calibration_status: json.calibration_status || "NOT_CALIBRATED",
    board_core_untouched: json.board_core_untouched !== false,
    connected: json.connected || {
      fdic: false,
      treasury: false,
      sec: false,
    },
    providers: {
      fdic: summarizeProvider(providers.fdic, "FDIC"),
      treasury: summarizeProvider(providers.treasury, "US_TREASURY"),
      sec: summarizeProvider(providers.sec, "SEC_EDGAR"),
    },
    domain_mapping: json.domain_mapping || null,
    indicators,
    notes: Array.isArray(json.notes) ? json.notes : [],
  }
}

function summarizeProvider(block, name) {
  if (!block) {
    return {
      name,
      ok: false,
      layer: null,
      observation_date: null,
      rights_status: null,
      indicator_n: 0,
      error: "missing",
    }
  }
  return {
    name,
    ok: Boolean(block.ok),
    layer: block.layer || null,
    observation_date: block.observation_date || null,
    rights_status: block.rights_status || null,
    quality_status: block.quality_status || "NON_STRICT_PIT",
    indicator_n: Array.isArray(block.indicators) ? block.indicators.length : 0,
    error: block.error || null,
    overlaps_sofr_onrrp: block.overlaps_sofr_onrrp ?? null,
    companies_ok: block.companies_ok ?? null,
  }
}

export async function loadGovPublicReference() {
  try {
    const res = await fetch(SNAPSHOT_URL, { cache: "no-store" })
    if (!res.ok) return adaptGovPublicReference(null)
    return adaptGovPublicReference(await res.json())
  } catch {
    return adaptGovPublicReference(null)
  }
}

export function formatGovObservationDisplay(row) {
  if (row?.observation_value == null || !Number.isFinite(Number(row.observation_value))) {
    return "미확정"
  }
  const n = Number(row.observation_value)
  if (row.unit === "pct" || row.unit === "pp") return `${n.toFixed(2)}${row.unit === "pp" ? "pp" : "%"}`
  if (row.unit === "ratio") return n.toFixed(2)
  if (row.unit === "USD") {
    const abs = Math.abs(n)
    if (abs >= 1e12) return `${(n / 1e12).toFixed(2)}T`
    if (abs >= 1e9) return `${(n / 1e9).toFixed(2)}B`
    if (abs >= 1e6) return `${(n / 1e6).toFixed(2)}M`
    return String(Math.round(n))
  }
  return String(n)
}

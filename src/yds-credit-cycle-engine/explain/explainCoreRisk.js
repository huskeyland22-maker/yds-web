/**
 * 54 — CORE score explanation from computed results only (no invented numbers).
 */

/**
 * @param {object} scoreResult — output of scoreAsOf / core_risk DTO
 * @returns {object} explanation
 */
export function explainCoreRisk(scoreResult) {
  const r = scoreResult || {}
  const domains = r.domain_scores || r.domain_detail || {}
  const D_S = domains.supply ?? null
  const D_Q = domains.quantity ?? null
  const D_R = domains.realized ?? null
  const available = [
    ["supply", D_S],
    ["quantity", D_Q],
    ["realized", D_R],
  ].filter(([, v]) => v != null && Number.isFinite(v))

  let dominant = null
  let dampener = null
  if (available.length) {
    dominant = available.reduce((a, b) => (b[1] > a[1] ? b : a))
    dampener = available.reduce((a, b) => (b[1] < a[1] ? b : a))
  }

  const conflicts = (r.conflict_flags || []).map((c) => ({
    code: c.code,
    additive: false,
    note: c.note || "non-additive",
  }))

  const riseDrivers = []
  if (D_S != null && D_S >= 60) riseDrivers.push({ domain: "supply", score: D_S })
  if (D_Q != null && D_Q >= 60) riseDrivers.push({ domain: "quantity", score: D_Q })
  if (D_R != null && D_R >= 60) riseDrivers.push({ domain: "realized", score: D_R })

  const easeDrivers = []
  if (D_S != null && D_S <= 40) easeDrivers.push({ domain: "supply", score: D_S })
  if (D_Q != null && D_Q <= 40) easeDrivers.push({ domain: "quantity", score: D_Q })
  if (D_R != null && D_R <= 40) easeDrivers.push({ domain: "realized", score: D_R })

  return {
    schema_version: "core_risk_explain-0.1.0",
    as_of: r.as_of ?? null,
    R_core: r.R_core ?? null,
    r_status: r.r_status ?? "INSUFFICIENT_DATA",
    dominant_risk_domain: dominant ? { domain: dominant[0], score: dominant[1] } : null,
    dampening_domain: dampener ? { domain: dampener[0], score: dampener[1] } : null,
    rise_drivers: riseDrivers,
    ease_drivers: easeDrivers,
    conflicts,
    confirmation_flag: Boolean(r.confirmation_flag),
    confidence: r.confidence || {
      pit_class: r.pit_class || "NON_STRICT_PIT",
      risk_coupled: false,
    },
    observation: {
      as_of: r.as_of ?? null,
      observation_period: r.observation_period ?? r.as_of ?? null,
      retrieval_date: r.retrieval_date ?? null,
    },
    limits: [
      "WINDOW_NOT_CALIBRATED",
      "WEIGHT_NOT_CALIBRATED",
      "GRADE_NOT_CALIBRATED",
      "NON_STRICT_PIT",
      "Explanation uses computed domain scores only — no invented forecasts",
      "Conflict and confirmation never alter R_core",
    ],
    narrative_tokens: buildNarrativeTokens({
      R_core: r.R_core,
      dominant,
      dampener,
      conflicts,
      riseDrivers,
      easeDrivers,
    }),
  }
}

function buildNarrativeTokens({ R_core, dominant, dampener, conflicts, riseDrivers, easeDrivers }) {
  const tokens = []
  if (R_core == null) {
    tokens.push("INSUFFICIENT_OR_NULL_R_CORE")
    return tokens
  }
  if (dominant) tokens.push(`DOMINANT_${dominant[0].toUpperCase()}_${dominant[1]}`)
  if (dampener && dampener[0] !== dominant?.[0]) {
    tokens.push(`DAMPENER_${dampener[0].toUpperCase()}_${dampener[1]}`)
  }
  for (const d of riseDrivers) tokens.push(`RISE_${d.domain.toUpperCase()}`)
  for (const d of easeDrivers) tokens.push(`EASE_${d.domain.toUpperCase()}`)
  for (const c of conflicts) tokens.push(`CONFLICT_${c.code}`)
  return tokens
}

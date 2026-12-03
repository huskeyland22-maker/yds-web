/**
 * 63–64 — Deterioration/recovery + risk change detection (descriptive).
 */

/**
 * @param {Array<{as_of:string,R_core:number|null,domain_scores?:object}>} series chronological
 */
export function analyzeRiskTrend(series) {
  const scored = (series || []).filter((r) => r.R_core != null)
  if (scored.length < 2) {
    return {
      status: "INSUFFICIENT_HISTORY",
      qoq: null,
      trend_2_4q: null,
      acceleration: null,
      candidates: [],
    }
  }

  const last = scored[scored.length - 1]
  const prev = scored[scored.length - 2]
  const qoq = last.R_core - prev.R_core

  const window = scored.slice(-4)
  const first = window[0]
  const trend_2_4q = last.R_core - first.R_core

  let acceleration = null
  if (scored.length >= 3) {
    const prevQoq = prev.R_core - scored[scored.length - 3].R_core
    acceleration = qoq - prevQoq
  }

  const candidates = []
  if (qoq >= 10) candidates.push("RISK_UP_QOQ")
  if (qoq <= -10) candidates.push("RISK_DOWN_QOQ")
  if (trend_2_4q >= 15) candidates.push("MULTI_Q_DETERIORATION")
  if (trend_2_4q <= -15) candidates.push("MULTI_Q_EASE")
  if (acceleration != null && acceleration >= 8) candidates.push("ACCELERATING")
  if (acceleration != null && acceleration <= -8) candidates.push("DECELERATING")

  // Recovery vs transient: last 3 points declining from a local peak
  let recovery_persistent = null
  if (scored.length >= 4) {
    const a = scored[scored.length - 4]
    const b = scored[scored.length - 3]
    const c = scored[scored.length - 2]
    const d = scored[scored.length - 1]
    if (b.R_core >= a.R_core && c.R_core < b.R_core && d.R_core <= c.R_core) {
      recovery_persistent = true
      candidates.push("RECOVERY_CANDIDATE_PERSISTENT")
    } else if (d.R_core < c.R_core && c.R_core >= b.R_core) {
      recovery_persistent = false
      candidates.push("RECOVERY_CANDIDATE_TRANSIENT")
    }
  }

  return {
    schema_version: "risk_trend-0.1.0",
    tip_as_of: last.as_of,
    tip_R_core: last.R_core,
    qoq,
    trend_2_4q,
    acceleration,
    recovery_persistent,
    candidates,
    regime_locked: false,
    note: "Descriptive only — does not lock Soft State or risk grade",
  }
}

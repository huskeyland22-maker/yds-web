/**
 * 61 — Regime candidates (NOT locked). Uses R_core bands for research labeling only.
 */

export const REGIME_CANDIDATE_STATUS = "REGIME_NOT_CALIBRATED"

/** Research-only mapping — never operational. */
export function mapRegimeCandidate(R_core) {
  if (R_core == null || !Number.isFinite(R_core)) {
    return { regime: null, status: REGIME_CANDIDATE_STATUS, reason: "NULL_R_CORE" }
  }
  let regime = "NORMAL_CANDIDATE"
  if (R_core >= 81) regime = "CREDIT_DETERIORATION_CANDIDATE"
  else if (R_core >= 61) regime = "TIGHTENING_CANDIDATE"
  else if (R_core >= 41) regime = "WATCH_CANDIDATE"
  else if (R_core >= 21) regime = "NORMAL_CANDIDATE"
  else regime = "EASE_CANDIDATE"
  return {
    regime,
    status: REGIME_CANDIDATE_STATUS,
    note: "Candidate label only — not Soft State and not risk grade",
  }
}

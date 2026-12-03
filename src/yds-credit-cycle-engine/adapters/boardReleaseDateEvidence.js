/**
 * Board-official release-date evidence for product tip CORE features.
 *
 * Rules (Task 236):
 * - Only store dates proven by free federalreserve.gov archives / DDP pages.
 * - Never invent publication_date from observation_date or retrieval_date.
 * - vintage_date stays null unless a first-print vintage is separately verified.
 * - RELEASE_DATE_VERIFIED ≠ STRICT_PIT PASS.
 */

import { assertBoardOfficialUrl } from "./boardSourceRegistry.js"

/** Item-level PIT labels — distinct from product pit_class. */
export const BOARD_RELEASE_PIT_STATUS = Object.freeze({
  RELEASE_DATE_VERIFIED: "RELEASE_DATE_VERIFIED",
  VINTAGE_VERIFIED: "VINTAGE_VERIFIED",
  RELEASE_DATE_ONLY: "RELEASE_DATE_ONLY",
  UNVERIFIED: "UNVERIFIED",
  BLOCKED: "BLOCKED",
})

/**
 * Tip evidence keyed by `${featureId}|${observation_date}`.
 * Tip snapshot as_of / obs: SLOOS+CHGDEL 2026-06-30; H.8 2026-06-24.
 */
export const BOARD_TIP_RELEASE_DATE_EVIDENCE = Object.freeze({
  "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM|2026-06-30": Object.freeze({
    series_id: "SUBLPDCILS_N.Q",
    official_name: "SLOOS C&I standards — large/medium firms (net %)",
    observation_date: "2026-06-30",
    publication_date: "2026-08-03",
    publication_source:
      "https://www.federalreserve.gov/data/documents/sloos-202607.pdf",
    publication_source_secondary:
      "https://www.federalreserve.gov/newsevents/2026-august.htm",
    vintage_date: null,
    vintage_available: false,
    evidence_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_VERIFIED,
    pit_item_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
    evidence_notes:
      "July 2026 SLOOS PDF header: For release at 2:00 p.m. ET August 3, 2026; covers Q2 2026. Board Aug 2026 calendar lists SLOOS on the 3rd.",
  }),
  "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL|2026-06-30": Object.freeze({
    series_id: "SUBLPDCISS_N.Q",
    official_name: "SLOOS C&I standards — small firms (net %)",
    observation_date: "2026-06-30",
    publication_date: "2026-08-03",
    publication_source:
      "https://www.federalreserve.gov/data/documents/sloos-202607.pdf",
    publication_source_secondary:
      "https://www.federalreserve.gov/newsevents/2026-august.htm",
    vintage_date: null,
    vintage_available: false,
    evidence_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_VERIFIED,
    pit_item_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
    evidence_notes:
      "Same July 2026 SLOOS release as Standards LM (Q2 2026 survey).",
  }),
  "CREDIT_SUPPLY_SLOOS_CI_DEMAND_LARGE_MEDIUM|2026-06-30": Object.freeze({
    series_id: "SUBLPDCILD_N.Q",
    official_name: "SLOOS C&I demand — large/medium firms (net %)",
    observation_date: "2026-06-30",
    publication_date: "2026-08-03",
    publication_source:
      "https://www.federalreserve.gov/data/documents/sloos-202607.pdf",
    publication_source_secondary:
      "https://www.federalreserve.gov/newsevents/2026-august.htm",
    vintage_date: null,
    vintage_available: false,
    evidence_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_VERIFIED,
    pit_item_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
    evidence_notes:
      "Same July 2026 SLOOS release as Standards LM (Q2 2026 survey).",
  }),
  "CREDIT_SUPPLY_SLOOS_CI_DEMAND_SMALL|2026-06-30": Object.freeze({
    series_id: "SUBLPDCISD_N.Q",
    official_name: "SLOOS C&I demand — small firms (net %)",
    observation_date: "2026-06-30",
    publication_date: "2026-08-03",
    publication_source:
      "https://www.federalreserve.gov/data/documents/sloos-202607.pdf",
    publication_source_secondary:
      "https://www.federalreserve.gov/newsevents/2026-august.htm",
    vintage_date: null,
    vintage_available: false,
    evidence_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_VERIFIED,
    pit_item_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
    evidence_notes:
      "Same July 2026 SLOOS release as Standards LM (Q2 2026 survey).",
  }),
  "CREDIT_QUANTITY_H8_CI_LOANS_SA|2026-06-24": Object.freeze({
    series_id: "B1023NCBA",
    official_name: "H.8 C&I loans SA (weekly level / growth path)",
    observation_date: "2026-06-24",
    publication_date: "2026-07-02",
    publication_source: "https://www.federalreserve.gov/releases/h8/20260702/",
    publication_source_secondary:
      "https://www.federalreserve.gov/releases/h8/20260626/",
    vintage_date: null,
    vintage_available: false,
    evidence_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_VERIFIED,
    pit_item_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
    evidence_notes:
      "H.8 2026-07-02 release tables include week ending Jun 24. Prior 2026-06-26 release ends at Jun 17 — first publication of 2026-06-24 week is 2026-07-02.",
  }),
  "CREDIT_QUANTITY_H8_CI_YOY_52W|2026-06-24": Object.freeze({
    series_id: "B1023NCBA",
    official_name: "H.8 C&I loans SA YoY 52W (derived from Board H.8)",
    observation_date: "2026-06-24",
    publication_date: "2026-07-02",
    publication_source: "https://www.federalreserve.gov/releases/h8/20260702/",
    publication_source_secondary:
      "https://www.federalreserve.gov/releases/h8/20260626/",
    vintage_date: null,
    vintage_available: false,
    evidence_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_VERIFIED,
    pit_item_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
    evidence_notes:
      "Derived H.8 YoY inherits first-publication date of week ending 2026-06-24 on Board H.8 2026-07-02.",
  }),
  "CREDIT_REALIZED_CI_DELINQUENCY_SA|2026-06-30": Object.freeze({
    series_id: "CHGDEL_CI_DELINQUENCY_SA",
    official_name:
      "Charge-Off and Delinquency Rates — CI delinquency SA (all commercial banks)",
    observation_date: "2026-06-30",
    publication_date: "2026-08-25",
    publication_source:
      "https://www.federalreserve.gov/datadownload/Choose.aspx?rel=CHGDEL",
    publication_source_secondary:
      "https://www.federalreserve.gov/releases/chargeoff/delallsa.htm",
    vintage_date: null,
    vintage_available: false,
    evidence_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_VERIFIED,
    pit_item_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
    evidence_notes:
      "Board DDP CHGDEL page: last released Tuesday, August 25, 2026; package Available To 2026Q2 while tip obs is 2026-06-30 (Q2). No separate dated HTML archive page for this release; DDP last-released + Available To used as official evidence. Aug 2026 Board calendar does not list CHGDEL.",
  }),
  "CREDIT_REALIZED_CI_CHARGEOFF_SA|2026-06-30": Object.freeze({
    series_id: "CHGDEL_CI_CHARGEOFF_SA",
    official_name:
      "Charge-Off and Delinquency Rates — CI charge-off SA (all commercial banks)",
    observation_date: "2026-06-30",
    publication_date: "2026-08-25",
    publication_source:
      "https://www.federalreserve.gov/datadownload/Choose.aspx?rel=CHGDEL",
    publication_source_secondary:
      "https://www.federalreserve.gov/releases/chargeoff/chgallsa.htm",
    vintage_date: null,
    vintage_available: false,
    evidence_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_VERIFIED,
    pit_item_status: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
    evidence_notes:
      "Same CHGDEL DDP package as delinquency (last released 2026-08-25; Available To 2026Q2).",
  }),
})

export function boardReleaseEvidenceKey(featureId, observationDate) {
  if (!featureId || !observationDate) return null
  return `${featureId}|${observationDate}`
}

/**
 * Lookup verified Board release metadata for one tip feature observation.
 * @returns {object | null}
 */
export function lookupBoardReleaseDateEvidence(featureId, observationDate) {
  const key = boardReleaseEvidenceKey(featureId, observationDate)
  if (!key) return null
  const row = BOARD_TIP_RELEASE_DATE_EVIDENCE[key] || null
  if (!row) return null
  assertBoardOfficialUrl(row.publication_source)
  if (row.publication_source_secondary) {
    assertBoardOfficialUrl(row.publication_source_secondary)
  }
  return row
}

/**
 * Overlay publication metadata onto feature_scores_by_id rows.
 * Does not mutate score / observation_value / tip_value / domain aggregates.
 * Only fills publication_date when currently null/absent and evidence matches.
 *
 * @param {Record<string, object>} featureScoresById
 * @returns {{ applied: number, skipped: number, keys: string[] }}
 */
export function applyVerifiedBoardReleaseDates(featureScoresById) {
  const stats = { applied: 0, skipped: 0, keys: [] }
  if (!featureScoresById || typeof featureScoresById !== "object") return stats

  for (const [featureId, row] of Object.entries(featureScoresById)) {
    if (!row || typeof row !== "object") {
      stats.skipped += 1
      continue
    }
    const evidence = lookupBoardReleaseDateEvidence(
      featureId,
      row.observation_date,
    )
    if (!evidence) {
      stats.skipped += 1
      continue
    }
    // Never overwrite a pre-existing different publication_date
    if (
      row.publication_date != null &&
      row.publication_date !== evidence.publication_date
    ) {
      stats.skipped += 1
      continue
    }

    row.publication_date = evidence.publication_date
    row.publication_source = evidence.publication_source
    row.vintage_date = evidence.vintage_date ?? null
    row.release_evidence_status = evidence.evidence_status
    row.pit_item_status = evidence.pit_item_status
    // Keep quality NON_STRICT_PIT — release date alone is not STRICT
    if (!row.quality_status) row.quality_status = "NON_STRICT_PIT"
    stats.applied += 1
    stats.keys.push(boardReleaseEvidenceKey(featureId, row.observation_date))
  }
  return stats
}

/**
 * Apply tip overlay to core_risk DTO and refresh confidence.release_date_known.
 * Leaves pit_class as NON_STRICT_PIT. Does not change R_core / domain scores.
 *
 * @param {object} coreRisk
 * @returns {{ applied: number, release_date_known: boolean }}
 */
export function applyVerifiedBoardReleaseDatesToCoreRisk(coreRisk) {
  if (!coreRisk || typeof coreRisk !== "object") {
    return { applied: 0, release_date_known: false }
  }
  const features = coreRisk.feature_scores_by_id || {}
  const stats = applyVerifiedBoardReleaseDates(features)
  const featureRows = Object.values(features)
  const allHavePub =
    featureRows.length > 0 &&
    featureRows.every((f) => f && f.publication_date)
  const anyVintage = featureRows.some((f) => f && f.vintage_date)

  if (!coreRisk.confidence || typeof coreRisk.confidence !== "object") {
    coreRisk.confidence = {}
  }
  coreRisk.confidence.release_date_known = allHavePub
  // Explicit: release dates do not promote STRICT_PIT
  coreRisk.pit_class = "NON_STRICT_PIT"
  coreRisk.confidence.pit_class = "NON_STRICT_PIT"
  if (anyVintage === false) {
    coreRisk.confidence.vintage_date_known = false
  }

  return {
    applied: stats.applied,
    release_date_known: allHavePub,
    keys: stats.keys,
  }
}

export function listBoardTipReleaseEvidenceRows() {
  return Object.entries(BOARD_TIP_RELEASE_DATE_EVIDENCE).map(([key, row]) => ({
    key,
    ...row,
  }))
}

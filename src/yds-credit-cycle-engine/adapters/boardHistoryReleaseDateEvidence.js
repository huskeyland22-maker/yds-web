/**
 * Board official release-date evidence for CORE History 106 as_of points (Task 238).
 *
 * Rules:
 * - Only dates proven by Board federalreserve.gov archives (HTML Last Update + quarter text,
 *   and/or PDF For-release previously verified).
 * - Never invent publication_date from observation_date / lag rules.
 * - vintage_date always null here (RELEASE_DATE_ONLY ≠ STRICT_PIT).
 * - Tip CORE 8 Task 236 SSOT is reused for tip obs — not re-dated.
 */

import {
  BOARD_RELEASE_PIT_STATUS,
  BOARD_TIP_RELEASE_DATE_EVIDENCE,
  lookupBoardReleaseDateEvidence,
} from "./boardReleaseDateEvidence.js"
import { assertBoardOfficialUrl } from "./boardSourceRegistry.js"
import { SHORT_TO_FEATURE_ID } from "../scoring/featureIdMap.js"

export const HISTORY_RELEASE_COVERAGE = Object.freeze({
  RELEASE_DATE_VERIFIED: "RELEASE_DATE_VERIFIED",
  RELEASE_DATE_PARTIAL: "RELEASE_DATE_PARTIAL",
  RELEASE_DATE_UNAVAILABLE: "RELEASE_DATE_UNAVAILABLE",
  SOURCE_MAPPING_UNCLEAR: "SOURCE_MAPPING_UNCLEAR",
})

/** SLOOS short keys present on history feature_scores. */
const SLOOS_SHORTS = Object.freeze([
  "STANDARDS_LM",
  "STANDARDS_SMALL",
  "DEMAND_LM",
  "DEMAND_SMALL",
])

const SLOOS_SERIES_BY_SHORT = Object.freeze({
  STANDARDS_LM: "SUBLPDCILS_N.Q",
  STANDARDS_SMALL: "SUBLPDCISS_N.Q",
  DEMAND_LM: "SUBLPDCILD_N.Q",
  DEMAND_SMALL: "SUBLPDCISD_N.Q",
})

/**
 * Board SLOOS HTML archive evidence keyed by quarter-end observation_date.
 * Generated from official pages that include both quarter correspondence and Last Update.
 * Tip obs 2026-06-30 aligns with Task 236 PDF For-release 2026-08-03.
 */
export const BOARD_HISTORY_SLOOS_RELEASE_EVIDENCE = Object.freeze({
  "2018-06-30": Object.freeze({
    publication_date: "2018-08-06",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-201807.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-201807.pdf",
  }),
  "2018-09-30": Object.freeze({
    publication_date: "2018-11-13",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-201810.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-201810.pdf",
  }),
  "2018-12-31": Object.freeze({
    publication_date: "2019-02-04",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-201901.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-201901.pdf",
  }),
  "2019-03-31": Object.freeze({
    publication_date: "2019-05-06",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-201904.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-201904.pdf",
  }),
  "2019-06-30": Object.freeze({
    publication_date: "2019-08-05",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-201907.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-201907.pdf",
  }),
  "2019-09-30": Object.freeze({
    publication_date: "2019-11-04",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-201910.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-201910.pdf",
  }),
  "2019-12-31": Object.freeze({
    publication_date: "2020-02-03",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202001.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202001.pdf",
  }),
  "2020-03-31": Object.freeze({
    publication_date: "2020-05-04",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202004.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202004.pdf",
  }),
  "2020-06-30": Object.freeze({
    publication_date: "2020-08-03",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202007.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202007.pdf",
  }),
  "2020-09-30": Object.freeze({
    publication_date: "2020-11-09",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202010.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202010.pdf",
  }),
  "2020-12-31": Object.freeze({
    publication_date: "2021-02-01",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202101.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202101.pdf",
  }),
  "2021-03-31": Object.freeze({
    publication_date: "2021-05-03",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202104.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202104.pdf",
  }),
  "2021-06-30": Object.freeze({
    publication_date: "2021-08-03",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202107.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202107.pdf",
  }),
  "2021-09-30": Object.freeze({
    publication_date: "2021-11-08",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202110.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202110.pdf",
  }),
  "2021-12-31": Object.freeze({
    publication_date: "2022-01-31",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202201.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202201.pdf",
  }),
  "2022-03-31": Object.freeze({
    publication_date: "2022-05-09",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202204.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202204.pdf",
  }),
  "2022-06-30": Object.freeze({
    publication_date: "2022-08-01",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202207.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202207.pdf",
  }),
  "2022-09-30": Object.freeze({
    publication_date: "2022-11-07",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202210.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202210.pdf",
  }),
  "2022-12-31": Object.freeze({
    publication_date: "2023-02-06",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202301.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202301.pdf",
  }),
  "2023-03-31": Object.freeze({
    publication_date: "2023-05-08",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202304.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202304.pdf",
  }),
  "2023-06-30": Object.freeze({
    publication_date: "2023-07-31",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202307.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202307.pdf",
  }),
  "2023-09-30": Object.freeze({
    publication_date: "2023-11-06",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202310.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202310.pdf",
  }),
  "2023-12-31": Object.freeze({
    publication_date: "2024-02-05",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202401.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202401.pdf",
  }),
  "2024-03-31": Object.freeze({
    publication_date: "2024-05-06",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202404.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202404.pdf",
  }),
  "2024-06-30": Object.freeze({
    publication_date: "2024-08-05",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202407.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202407.pdf",
  }),
  "2024-09-30": Object.freeze({
    publication_date: "2024-11-12",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202410.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202410.pdf",
  }),
  "2024-12-31": Object.freeze({
    publication_date: "2025-02-03",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202501.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202501.pdf",
  }),
  "2025-03-31": Object.freeze({
    publication_date: "2025-05-12",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202504.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202504.pdf",
  }),
  "2025-06-30": Object.freeze({
    publication_date: "2025-08-04",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202507.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202507.pdf",
  }),
  "2025-09-30": Object.freeze({
    publication_date: "2025-11-03",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202510.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202510.pdf",
  }),
  "2025-12-31": Object.freeze({
    publication_date: "2026-02-02",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202601.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202601.pdf",
  }),
  "2026-03-31": Object.freeze({
    publication_date: "2026-05-04",
    publication_source: "https://www.federalreserve.gov/data/sloos/sloos-202604.htm",
    publication_source_secondary: "https://www.federalreserve.gov/data/documents/sloos-202604.pdf",
  }),
  "2026-06-30": Object.freeze({
    publication_date: "2026-08-03",
    publication_source: "https://www.federalreserve.gov/data/documents/sloos-202607.pdf",
    publication_source_secondary: "https://www.federalreserve.gov/data/sloos/sloos-202607.htm",
  }),
})

function lagDays(obsIso, pubIso) {
  const a = Date.parse(`${obsIso}T00:00:00Z`)
  const b = Date.parse(`${pubIso}T00:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  return Math.round((b - a) / 86400000)
}

function sloosEvidenceForObs(observationDate) {
  const row = BOARD_HISTORY_SLOOS_RELEASE_EVIDENCE[observationDate]
  if (!row) return null
  // Reject revised-page Last Update masquerading as first release (lag gate).
  const lag = lagDays(observationDate, row.publication_date)
  if (lag == null || lag < 1 || lag > 90) return null
  assertBoardOfficialUrl(row.publication_source)
  if (row.publication_source_secondary) {
    assertBoardOfficialUrl(row.publication_source_secondary)
  }
  return row
}

/**
 * Build per-feature release rows for one history point (scores stay numeric elsewhere).
 * @param {object} point history series point
 */
export function buildHistoryPointReleaseMetadata(point) {
  const asOf = point?.as_of || point?.observation_date || null
  const featureScores = point?.feature_scores || {}
  const shorts = Object.keys(featureScores)
  const features = {}

  let nWithPub = 0
  let nScored = shorts.length
  let nUnclear = 0

  for (const short of shorts) {
    const featureId = SHORT_TO_FEATURE_ID[short] || null
    const base = {
      short_key: short,
      feature_id: featureId,
      series_id: null,
      observation_date: asOf,
      publication_date: null,
      publication_source: null,
      evidence_status: HISTORY_RELEASE_COVERAGE.RELEASE_DATE_UNAVAILABLE,
      vintage_date: null,
      vintage_available: false,
      pit_item_status: BOARD_RELEASE_PIT_STATUS.UNVERIFIED,
    }

    if (SLOOS_SHORTS.includes(short)) {
      const sloos = sloosEvidenceForObs(asOf)
      base.series_id = SLOOS_SERIES_BY_SHORT[short] || null
      if (sloos) {
        // Prefer tip SSOT for tip obs when present
        const tipEv = featureId
          ? lookupBoardReleaseDateEvidence(featureId, asOf)
          : null
        base.publication_date = tipEv?.publication_date || sloos.publication_date
        base.publication_source =
          tipEv?.publication_source || sloos.publication_source
        base.evidence_status = HISTORY_RELEASE_COVERAGE.RELEASE_DATE_VERIFIED
        base.pit_item_status = BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY
        nWithPub += 1
      }
      features[short] = base
      continue
    }

    // H.8 / CHGDEL: only tip Task 236 keys are verified; history week mapping unclear
    if (short === "H8_LEVEL_GROWTH" || short === "H8_YOY") {
      base.series_id = "B1023NCBA"
      const tipH8 = lookupBoardReleaseDateEvidence(
        SHORT_TO_FEATURE_ID[short],
        "2026-06-24",
      )
      // Only attach when this history as_of is the tip product as_of AND tip H8 obs known
      if (asOf === "2026-06-30" && tipH8) {
        base.observation_date = "2026-06-24"
        base.publication_date = tipH8.publication_date
        base.publication_source = tipH8.publication_source
        base.evidence_status = HISTORY_RELEASE_COVERAGE.RELEASE_DATE_VERIFIED
        base.pit_item_status = BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY
        nWithPub += 1
      } else {
        base.evidence_status = HISTORY_RELEASE_COVERAGE.SOURCE_MAPPING_UNCLEAR
        base.pit_item_status = BOARD_RELEASE_PIT_STATUS.UNVERIFIED
        nUnclear += 1
      }
      features[short] = base
      continue
    }

    if (short === "DELINQUENCY" || short === "CHARGEOFF") {
      base.series_id =
        short === "DELINQUENCY"
          ? "CHGDEL_CI_DELINQUENCY_SA"
          : "CHGDEL_CI_CHARGEOFF_SA"
      const tipChg = lookupBoardReleaseDateEvidence(
        SHORT_TO_FEATURE_ID[short],
        asOf,
      )
      if (tipChg) {
        base.publication_date = tipChg.publication_date
        base.publication_source = tipChg.publication_source
        base.evidence_status = HISTORY_RELEASE_COVERAGE.RELEASE_DATE_VERIFIED
        base.pit_item_status = BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY
        nWithPub += 1
      } else {
        base.evidence_status = HISTORY_RELEASE_COVERAGE.RELEASE_DATE_UNAVAILABLE
      }
      features[short] = base
      continue
    }

    features[short] = base
  }

  // Point-level: UNAVAILABLE when no pubs (H8 mapping unclear stays feature-level only).
  let evidence_status = HISTORY_RELEASE_COVERAGE.RELEASE_DATE_UNAVAILABLE
  if (nScored > 0 && nWithPub === nScored) {
    evidence_status = HISTORY_RELEASE_COVERAGE.RELEASE_DATE_VERIFIED
  } else if (nWithPub > 0) {
    evidence_status = HISTORY_RELEASE_COVERAGE.RELEASE_DATE_PARTIAL
  }

  return {
    schema_version: "board_history_release_metadata-1.0.0",
    as_of: asOf,
    observation_date: asOf,
    evidence_status,
    publication_date: null, // point-level only when fully verified — still leave null to avoid overclaim
    vintage_date: null,
    vintage_available: false,
    pit_class: "NON_STRICT_PIT",
    pit_item_status:
      nWithPub > 0
        ? BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY
        : BOARD_RELEASE_PIT_STATUS.UNVERIFIED,
    n_features_scored: nScored,
    n_features_with_publication_date: nWithPub,
    features,
  }
}

/**
 * Overlay release_metadata onto history points. Never mutates scores / order / counts.
 * @param {object} historyDoc core-domain-history.json
 */
export function applyHistoryReleaseDateMetadata(historyDoc) {
  if (!historyDoc || !Array.isArray(historyDoc.series)) {
    return { applied_points: 0, verified: 0, partial: 0, unavailable: 0 }
  }
  let applied_points = 0
  let verified = 0
  let partial = 0
  let unavailable = 0
  let unclear = 0

  for (const point of historyDoc.series) {
    if (point.R_core == null) continue // FULL 106 only
    const meta = buildHistoryPointReleaseMetadata(point)
    point.release_metadata = meta
    applied_points += 1
    if (meta.evidence_status === HISTORY_RELEASE_COVERAGE.RELEASE_DATE_VERIFIED) {
      verified += 1
    } else if (meta.evidence_status === HISTORY_RELEASE_COVERAGE.RELEASE_DATE_PARTIAL) {
      partial += 1
    } else if (meta.evidence_status === HISTORY_RELEASE_COVERAGE.SOURCE_MAPPING_UNCLEAR) {
      unclear += 1
    } else {
      unavailable += 1
    }
    // Keep point pit_class NON_STRICT
    point.pit_class = "NON_STRICT_PIT"
  }

  if (!historyDoc.quality || typeof historyDoc.quality !== "object") {
    historyDoc.quality = {}
  }
  historyDoc.quality.pit_class = "NON_STRICT_PIT"
  historyDoc.quality.release_date_coverage = {
    schema_version: "board_history_release_coverage-1.0.0",
    full_points: applied_points,
    RELEASE_DATE_VERIFIED: verified,
    RELEASE_DATE_PARTIAL: partial,
    RELEASE_DATE_UNAVAILABLE: unavailable,
    SOURCE_MAPPING_UNCLEAR: unclear,
    vintage_available: false,
    note: "Task 238 publication metadata only; STRICT_PIT remains BLOCKED",
  }

  return { applied_points, verified, partial, unavailable, unclear }
}

export function summarizeHistoryReleaseCoverage(historyDoc) {
  const full = (historyDoc?.series || []).filter((p) => p.R_core != null)
  const counts = {
    n_full: full.length,
    RELEASE_DATE_VERIFIED: 0,
    RELEASE_DATE_PARTIAL: 0,
    RELEASE_DATE_UNAVAILABLE: 0,
    SOURCE_MAPPING_UNCLEAR: 0,
    n_sloos_feature_pubs: 0,
  }
  for (const p of full) {
    const st = p.release_metadata?.evidence_status
    if (st && counts[st] != null) counts[st] += 1
    const feats = p.release_metadata?.features || {}
    for (const short of SLOOS_SHORTS) {
      if (feats[short]?.publication_date) counts.n_sloos_feature_pubs += 1
    }
  }
  return counts
}

/** Freeze check helper — tip Task 236 keys must remain identical. */
export function tipReleaseEvidenceFingerprint() {
  return Object.keys(BOARD_TIP_RELEASE_DATE_EVIDENCE)
    .sort()
    .map((k) => {
      const r = BOARD_TIP_RELEASE_DATE_EVIDENCE[k]
      return `${k}|${r.publication_date}|${r.publication_source}`
    })
}

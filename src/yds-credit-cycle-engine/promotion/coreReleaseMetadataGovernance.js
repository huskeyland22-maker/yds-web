/**
 * CORE Tip/History release-date metadata governance (Task 239).
 *
 * Ownership (do not merge SSOTs):
 * - Tip SSOT: adapters/boardReleaseDateEvidence.js
 * - History SSOT: adapters/boardHistoryReleaseDateEvidence.js
 *
 * Tip feature pit_item_status RELEASE_DATE_ONLY ≠ History point
 * evidence_status RELEASE_DATE_VERIFIED (coverage of pubs on that as_of).
 * Neither implies STRICT_PIT or vintage.
 */

import {
  BOARD_RELEASE_PIT_STATUS,
  BOARD_TIP_RELEASE_DATE_EVIDENCE,
} from "../adapters/boardReleaseDateEvidence.js"
import {
  BOARD_HISTORY_SLOOS_RELEASE_EVIDENCE,
  HISTORY_RELEASE_COVERAGE,
  summarizeHistoryReleaseCoverage,
  tipReleaseEvidenceFingerprint,
} from "../adapters/boardHistoryReleaseDateEvidence.js"

export const CORE_RELEASE_GOVERNANCE_SCHEMA = "core_release_metadata_governance-1.0.0"

/** Shared product-facing reliability labels (UI / API). */
export const CORE_RELIABILITY_STATUS = Object.freeze({
  RELEASE_DATE_VERIFIED: HISTORY_RELEASE_COVERAGE.RELEASE_DATE_VERIFIED,
  RELEASE_DATE_PARTIAL: HISTORY_RELEASE_COVERAGE.RELEASE_DATE_PARTIAL,
  RELEASE_DATE_UNAVAILABLE: HISTORY_RELEASE_COVERAGE.RELEASE_DATE_UNAVAILABLE,
  SOURCE_MAPPING_UNCLEAR: HISTORY_RELEASE_COVERAGE.SOURCE_MAPPING_UNCLEAR,
  RELEASE_DATE_ONLY: BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
  VINTAGE_UNAVAILABLE: "VINTAGE_UNAVAILABLE",
  NON_STRICT_PIT: "NON_STRICT_PIT",
  STRICT_PIT_BLOCKED: "STRICT_PIT_BLOCKED",
})

export const CORE_RELEASE_SSOT_OWNERSHIP = Object.freeze({
  tip: {
    file: "src/yds-credit-cycle-engine/adapters/boardReleaseDateEvidence.js",
    role: "canonical tip feature|obs → publication evidence",
    keys: Object.keys(BOARD_TIP_RELEASE_DATE_EVIDENCE).length,
  },
  history_sloos: {
    file: "src/yds-credit-cycle-engine/adapters/boardHistoryReleaseDateEvidence.js",
    role: "canonical history quarter-end → SLOOS publication evidence",
    keys: Object.keys(BOARD_HISTORY_SLOOS_RELEASE_EVIDENCE).length,
  },
  history_overlay: {
    file: "vite-project/public/credit-cycle/core-domain-history.json",
    role: "applied release_metadata on FULL points (values owned by history builder)",
  },
  tip_snapshot: {
    file: "vite-project/public/credit-cycle/core-r-core-snapshot.json",
    role: "product tip scores + Task 236 publication fields (scores frozen)",
  },
})

export const CORE_RELEASE_STATUS_GLOSSARY = Object.freeze({
  RELEASE_DATE_VERIFIED:
    "History point: every scored feature row has a Board publication_date. Not STRICT_PIT.",
  RELEASE_DATE_PARTIAL:
    "History point: some features dated (typically SLOOS); H.8/CHGDEL often missing.",
  RELEASE_DATE_UNAVAILABLE: "History point: no proven feature publication_date.",
  SOURCE_MAPPING_UNCLEAR:
    "Feature-level: series cannot be joined to a dated Board release (e.g. H.8 week).",
  RELEASE_DATE_ONLY:
    "Tip feature: publication_date proven; vintage_date absent — item-level, not history coverage.",
  VINTAGE_UNAVAILABLE: "No first-print value restore; vintage_date=null.",
  NON_STRICT_PIT: "Product pit_class — revised-path / incomplete vintage panel.",
  STRICT_PIT_BLOCKED: "Promotion gate STRICT_PIT remains BLOCKED.",
})

/** Expected Task 238 coverage freeze (do not expand without new evidence work). */
export const HISTORY_RELEASE_COVERAGE_FREEZE = Object.freeze({
  RELEASE_DATE_VERIFIED: 1,
  RELEASE_DATE_PARTIAL: 32,
  RELEASE_DATE_UNAVAILABLE: 73,
  sloos_quarter_evidence: 33,
  n_full: 106,
})

export const CORE_RELEASE_GOVERNANCE_PRINCIPLE =
  "공식 발표일 증거가 확보된 것과 당시 공개된 값의 복원은 별개입니다."

/**
 * Integrity audit — never invents dates; reports violations only.
 * @param {{ tipSnapshot?: object, historyDoc?: object }} opts
 */
export function auditCoreReleaseMetadataIntegrity(opts = {}) {
  const tipSnap = opts.tipSnapshot || null
  const hist = opts.historyDoc || null
  const errors = []
  const warnings = []

  const tipRisk = tipSnap?.core_risk || null
  const tipFeatures = tipRisk?.feature_scores_by_id || {}
  const tipRows = Object.entries(tipFeatures)

  let tipPubN = 0
  let tipVinN = 0
  for (const [id, row] of tipRows) {
    if (row?.publication_date) tipPubN += 1
    if (row?.vintage_date) {
      tipVinN += 1
      errors.push(`tip_vintage_non_null:${id}`)
    }
    if (
      row?.publication_date &&
      row?.observation_date &&
      row.publication_date === row.observation_date
    ) {
      errors.push(`tip_obs_copied_as_pub:${id}`)
    }
    if (row?.publication_date && !row?.publication_source) {
      const key = `${id}|${row.observation_date}`
      if (BOARD_TIP_RELEASE_DATE_EVIDENCE[key] && !row.publication_source) {
        warnings.push(`tip_pub_without_source_field:${id}`)
      }
    }
    if (
      row?.pit_item_status &&
      row.pit_item_status !== BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY &&
      row.publication_date
    ) {
      warnings.push(`tip_unexpected_pit_item:${id}:${row.pit_item_status}`)
    }
  }

  if (tipRows.length >= 8 && tipPubN !== 8) {
    errors.push(`tip_pub_count:${tipPubN}≠8`)
  }
  if (tipRisk?.pit_class && tipRisk.pit_class !== "NON_STRICT_PIT") {
    errors.push(`tip_pit_class:${tipRisk.pit_class}`)
  }

  const full = (hist?.series || []).filter((p) => p.R_core != null)
  const cov = hist ? summarizeHistoryReleaseCoverage(hist) : null

  if (full.length && full.length !== HISTORY_RELEASE_COVERAGE_FREEZE.n_full) {
    errors.push(`history_full_n:${full.length}`)
  }

  let metaMissing = 0
  for (const p of full) {
    if (!p.release_metadata) {
      metaMissing += 1
      continue
    }
    if (p.pit_class && p.pit_class !== "NON_STRICT_PIT") {
      errors.push(`history_pit_class:${p.as_of}:${p.pit_class}`)
    }
    if (p.release_metadata.vintage_date != null) {
      errors.push(`history_vintage_non_null:${p.as_of}`)
    }
    for (const f of Object.values(p.release_metadata.features || {})) {
      if (f.publication_date && f.publication_date === f.observation_date) {
        errors.push(`history_obs_copied_as_pub:${p.as_of}:${f.short_key}`)
      }
      if (f.publication_date && !f.publication_source) {
        errors.push(`history_pub_missing_source:${p.as_of}:${f.short_key}`)
      }
      if (f.vintage_date != null) {
        errors.push(`history_feature_vintage:${p.as_of}:${f.short_key}`)
      }
    }
  }

  if (metaMissing > 0) errors.push(`history_meta_missing_points:${metaMissing}`)

  if (cov) {
    if (cov.RELEASE_DATE_VERIFIED !== HISTORY_RELEASE_COVERAGE_FREEZE.RELEASE_DATE_VERIFIED) {
      errors.push(
        `coverage_verified:${cov.RELEASE_DATE_VERIFIED}≠${HISTORY_RELEASE_COVERAGE_FREEZE.RELEASE_DATE_VERIFIED}`,
      )
    }
    if (cov.RELEASE_DATE_PARTIAL !== HISTORY_RELEASE_COVERAGE_FREEZE.RELEASE_DATE_PARTIAL) {
      errors.push(
        `coverage_partial:${cov.RELEASE_DATE_PARTIAL}≠${HISTORY_RELEASE_COVERAGE_FREEZE.RELEASE_DATE_PARTIAL}`,
      )
    }
    if (
      cov.RELEASE_DATE_UNAVAILABLE !== HISTORY_RELEASE_COVERAGE_FREEZE.RELEASE_DATE_UNAVAILABLE
    ) {
      errors.push(
        `coverage_unavailable:${cov.RELEASE_DATE_UNAVAILABLE}≠${HISTORY_RELEASE_COVERAGE_FREEZE.RELEASE_DATE_UNAVAILABLE}`,
      )
    }
    const sloosQuarters = Object.keys(BOARD_HISTORY_SLOOS_RELEASE_EVIDENCE).length
    if (sloosQuarters !== HISTORY_RELEASE_COVERAGE_FREEZE.sloos_quarter_evidence) {
      errors.push(`sloos_quarter_keys:${sloosQuarters}`)
    }
  }

  for (const [key, ev] of Object.entries(BOARD_TIP_RELEASE_DATE_EVIDENCE)) {
    const [fid, obs] = key.split("|")
    const row = tipFeatures[fid]
    if (!row) continue
    if (row.observation_date === obs && row.publication_date !== ev.publication_date) {
      errors.push(`tip_ssot_mismatch:${key}`)
    }
  }

  const tipAsOf = tipRisk?.as_of || null
  const histTip = full.find((p) => p.as_of === tipAsOf)
  if (tipAsOf === "2026-06-30" && histTip?.release_metadata) {
    for (const short of ["STANDARDS_LM", "STANDARDS_SMALL", "DEMAND_LM", "DEMAND_SMALL"]) {
      const hf = histTip.release_metadata.features?.[short]
      if (hf?.publication_date && hf.publication_date !== "2026-08-03") {
        errors.push(`tip_history_sloos_mismatch:${short}`)
      }
    }
  }

  return {
    schema_version: CORE_RELEASE_GOVERNANCE_SCHEMA,
    ok: errors.length === 0,
    errors,
    warnings,
    tip: {
      n_features: tipRows.length,
      n_with_publication_date: tipPubN,
      n_with_vintage_date: tipVinN,
      pit_class: tipRisk?.pit_class || null,
      aggregate_item_status: CORE_RELIABILITY_STATUS.RELEASE_DATE_ONLY,
      vintage_status: CORE_RELIABILITY_STATUS.VINTAGE_UNAVAILABLE,
      strict_pit: CORE_RELIABILITY_STATUS.STRICT_PIT_BLOCKED,
    },
    history: cov
      ? {
          ...cov,
          vintage_status: CORE_RELIABILITY_STATUS.VINTAGE_UNAVAILABLE,
          pit_class: hist?.quality?.pit_class || "NON_STRICT_PIT",
          strict_pit: CORE_RELIABILITY_STATUS.STRICT_PIT_BLOCKED,
        }
      : null,
    ownership: CORE_RELEASE_SSOT_OWNERSHIP,
    glossary: CORE_RELEASE_STATUS_GLOSSARY,
    tip_fingerprint_n: tipReleaseEvidenceFingerprint().length,
  }
}

export function getCoreReleaseMetadataGovernance() {
  return {
    schema_version: CORE_RELEASE_GOVERNANCE_SCHEMA,
    ownership: CORE_RELEASE_SSOT_OWNERSHIP,
    glossary: CORE_RELEASE_STATUS_GLOSSARY,
    statuses: CORE_RELIABILITY_STATUS,
    history_coverage_freeze: HISTORY_RELEASE_COVERAGE_FREEZE,
    principle: CORE_RELEASE_GOVERNANCE_PRINCIPLE,
    product_labels: {
      pit_class: "NON_STRICT_PIT",
      strict_pit: "BLOCKED",
      promotion: "NOT_READY",
      calibration: "NOT_CALIBRATED",
    },
  }
}

/**
 * Compact reliability summary for UI / adapters (no invented dates).
 * @param {{ tipCoreRisk?: object|null, historyQuality?: object|null, historyPoint?: object|null }} opts
 */
export function buildCoreReleaseReliabilitySummary(opts = {}) {
  const tip = opts.tipCoreRisk || null
  const hq = opts.historyQuality || null
  const point = opts.historyPoint || null
  const cov = hq?.release_date_coverage || null
  const feats = tip?.feature_scores_by_id || {}
  const tipFeatRows = Object.values(feats)
  const tipPubN = tipFeatRows.filter((r) => r?.publication_date).length
  const tipVinN = tipFeatRows.filter((r) => r?.vintage_date).length
  const tipAllReleaseOnly =
    tipFeatRows.length > 0 &&
    tipFeatRows.every(
      (r) =>
        !r?.publication_date ||
        r.pit_item_status === BOARD_RELEASE_PIT_STATUS.RELEASE_DATE_ONLY,
    )

  const pointStatus = point?.release_metadata?.evidence_status || null

  return {
    principle: CORE_RELEASE_GOVERNANCE_PRINCIPLE,
    tip: {
      as_of: tip?.as_of || null,
      features_with_publication_date: tipPubN,
      features_with_vintage_date: tipVinN,
      item_status: tipAllReleaseOnly
        ? CORE_RELIABILITY_STATUS.RELEASE_DATE_ONLY
        : tipPubN > 0
          ? "MIXED"
          : CORE_RELIABILITY_STATUS.RELEASE_DATE_UNAVAILABLE,
      vintage_status:
        tipVinN === 0
          ? CORE_RELIABILITY_STATUS.VINTAGE_UNAVAILABLE
          : "VINTAGE_PRESENT",
      pit_class: tip?.pit_class || "NON_STRICT_PIT",
      strict_pit: CORE_RELIABILITY_STATUS.STRICT_PIT_BLOCKED,
    },
    history: {
      coverage: cov
        ? {
            RELEASE_DATE_VERIFIED: cov.RELEASE_DATE_VERIFIED ?? null,
            RELEASE_DATE_PARTIAL: cov.RELEASE_DATE_PARTIAL ?? null,
            RELEASE_DATE_UNAVAILABLE: cov.RELEASE_DATE_UNAVAILABLE ?? null,
            vintage_available: cov.vintage_available === true,
          }
        : null,
      tip_point_evidence_status: pointStatus,
      pit_class: hq?.pit_class || point?.pit_class || "NON_STRICT_PIT",
      strict_pit: CORE_RELIABILITY_STATUS.STRICT_PIT_BLOCKED,
      vintage_status: CORE_RELIABILITY_STATUS.VINTAGE_UNAVAILABLE,
      h8_chgdel: "HISTORY_RELEASE_DATE_UNAVAILABLE_EXCEPT_TIP",
      sloos_quarters_with_evidence: HISTORY_RELEASE_COVERAGE_FREEZE.sloos_quarter_evidence,
    },
    labels: {
      observation: "관측일 — 데이터가 나타내는 시점",
      publication: "발표일 — 공식적으로 공개된 시점",
      vintage: "vintage — 당시 공개된 데이터 버전 (미확보)",
      pit: "PIT — 과거 시점 기준 재현 가능 여부 (NON_STRICT_PIT · STRICT_PIT BLOCKED)",
    },
  }
}

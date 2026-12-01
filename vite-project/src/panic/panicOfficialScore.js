/**
 * Task 203 — Official Panic V2 score gated by PanicDataQuality.
 * Does not alter getPanicScoreV2 weights or thresholds.
 */

import { getPanicScoreV2 } from "../utils/tradingScores.js"
import { resolvePanicDataQuality } from "./panicDataQuality.js"

/**
 * @param {object | null | undefined} data
 * @param {{ now?: Date }} [opts]
 * @returns {number | null}
 */
export function resolveOfficialPanicScore(data, opts = {}) {
  const quality = resolvePanicDataQuality(data, opts)
  if (!quality.officialScoreAllowed) return null
  return getPanicScoreV2(data)
}

/**
 * Shared Home / Market Analysis bundle.
 * @param {object | null | undefined} data
 * @param {{ now?: Date }} [opts]
 */
export function resolvePanicQualityPresentation(data, opts = {}) {
  const quality = resolvePanicDataQuality(data, opts)
  const officialScore = resolveOfficialPanicScore(data, opts)
  return {
    quality,
    officialScore,
    emptyGauge: officialScore == null,
    chip: quality.qualityStatus,
    headline: quality.labels.status_ko,
    detail: quality.qualityReason,
  }
}

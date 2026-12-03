/**
 * Task 178 — BuyStrategy header as-of resolution (display only).
 * Prefer price observation day; never invent dates; do not treat response time as observation tip.
 */

import { homeDayKey } from "../content/ydsHomeSummaryEngine.js"
import { pickDailyBottomAsOfDate } from "./dailyBottomBuyDataBasis.js"

/**
 * @param {object | null | undefined} payload
 * @returns {{
 *   asOf: string | null
 *   kind: "observation"|"response"|"missing"
 *   source: "live"|"snapshot"|null
 *   label: string
 * }}
 */
export function resolveBuyStrategyHeaderAsOf(payload) {
  if (!payload || typeof payload !== "object") {
    return {
      asOf: null,
      kind: "missing",
      source: null,
      label: "기준일 없음",
    }
  }

  const observation =
    pickDailyBottomAsOfDate(payload.all) ||
    (() => {
      for (const card of Array.isArray(payload.all) ? payload.all : []) {
        const q = card?.quality?.asOfDate
        if (typeof q === "string" && /^\d{4}-\d{2}-\d{2}/.test(q.trim())) {
          return q.trim().slice(0, 10)
        }
      }
      return null
    })()

  const response = homeDayKey(payload.updatedAt) || homeDayKey(payload.asOf)
  const source =
    payload.source === "api" ? "live" : payload.source === "snapshot" ? "snapshot" : null

  if (observation) {
    return {
      asOf: observation,
      kind: "observation",
      source,
      label: `ETF 가격 기준일 : ${observation}`,
    }
  }

  if (response) {
    return {
      asOf: response,
      kind: "response",
      source,
      label: `ETF 응답일 : ${response} · 관측일 미확인`,
    }
  }

  return {
    asOf: null,
    kind: "missing",
    source,
    label: "기준일 없음",
  }
}

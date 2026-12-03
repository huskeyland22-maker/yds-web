import { LIVE_JSON_GET_INIT, withNoStoreQuery } from "../config/liveDataFetch.js"
import {
  equityPayloadHasProDetails,
  redactEquityDailyBottomBuyPayload,
} from "../../../api/_lib/equityDailyBottomBuyRedact.js"
import { withOptionalBearerAuth } from "./firebaseIdTokenClient.js"

const API_PATH = "/api/equity-daily-bottom-buy"

/**
 * Apply FREE redaction when the caller is not PRO (defense in depth for API payloads).
 * @param {object} payload
 * @param {boolean} isPro
 */
export function applyEquityDailyBottomBuyAccess(payload, isPro) {
  if (!payload || typeof payload !== "object") return payload
  if (isPro === true) {
    return payload
  }
  if (payload.access === "summary" && !equityPayloadHasProDetails(payload)) return payload
  return redactEquityDailyBottomBuyPayload(payload)
}

/**
 * @param {string} symbol
 * @param {{ signal?: AbortSignal }} [opts]
 */
export async function fetchEquityDailyBottomBuy(symbol, { signal } = {}) {
  const url = withNoStoreQuery(`${API_PATH}?symbol=${encodeURIComponent(symbol)}`)
  const headers = await withOptionalBearerAuth(LIVE_JSON_GET_INIT.headers)
  let res
  try {
    res = await fetch(url, { ...LIVE_JSON_GET_INIT, headers, signal })
  } catch {
    return {
      ok: false,
      access: "summary",
      error: "provider_unreachable",
      message: "원천 API 오류",
      universe: [],
      view: null,
    }
  }
  if (!res.ok) {
    const isService = res.status === 503 || res.status >= 500
    return {
      ok: false,
      access: "summary",
      error: isService ? "provider_error" : "http_error",
      message: isService ? "원천 API 오류" : "데이터 없음",
      httpStatus: res.status,
      universe: [],
      view: null,
    }
  }
  return res.json()
}

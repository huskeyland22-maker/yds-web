/**
 * 시장 위험 화면의 데이터 상태.
 * 점수식은 바꾸지 않고, 이미 계산된 값을 어떤 상태로 보여줄지만 정한다.
 */
import { PANIC_HISTORY_SEED } from "./panicHistorySeed.js"
import { isPanicBusinessDataStale } from "./validatePanicData.js"
import { resolvePanicDataQuality } from "../panic/panicDataQuality.js"

export const DATA_STATE = Object.freeze({
  LIVE: "LIVE",
  STALE: "STALE",
  SEED: "SEED",
  MISSING: "MISSING",
  UNKNOWN: "UNKNOWN",
})

/**
 * 코드에 지표별 신선도 일이 없어, 수집 주기만 보고 정한 기준.
 * VIX·CNN·Put/Call은 일별 시세, BofA는 수동 입력, HY는 FRED 일별 지연.
 * 기존 공통 한도는 validatePanicData의 120일이다.
 */
export const METRIC_FRESH_DAYS = Object.freeze({
  vix: 3,
  cnn: 3,
  putCall: 3,
  bofa: 14,
  highYield: 5,
})

const SCORE_INPUTS = ["vix", "cnn", "putCall"]
const CONFIRMED_SOURCES = new Set(["HUB", "API", "HISTORY"])
/** Probe/collector placeholders only — validated operator `manual` is a legitimate input origin (Task 173). */
const UNTRUSTED_SERVE_SOURCES = new Set(["probe"])

/**
 * serve meta / stale 플래그 — 최신 시장 스냅샷으로 확정하면 안 되는 페이로드.
 * 원본 값은 지우지 않고, resolveLivePanicData·점수 입력에서만 제외한다.
 * Task 173: `manual` alone is not untrusted; probe / STALE / emergency / business-stale still block.
 * @param {object | null | undefined} data
 */
export function isUntrustedPanicSnapshot(data) {
  if (!data || typeof data !== "object") return true
  if (data.__isStale === true || data.isStale === true) return true
  if (data.__meta && data.__meta.isStale === true) return true
  if (data.__emergency === true) return true
  if (isPanicBusinessDataStale(data)) return true

  /** @type {string[]} */
  const sources = []
  if (Array.isArray(data.__serveSources)) {
    for (const s of data.__serveSources) {
      if (s != null && String(s).trim()) sources.push(String(s).trim().toLowerCase())
    }
  }
  if (Array.isArray(data.__meta?.sources)) {
    for (const s of data.__meta.sources) {
      if (s != null && String(s).trim()) sources.push(String(s).trim().toLowerCase())
    }
  }
  if (sources.includes("probe")) return true
  if (sources.length > 0 && sources.every((s) => UNTRUSTED_SERVE_SOURCES.has(s))) return true

  return false
}

/** null, undefined, 빈 문자열은 결측이다. 숫자 0은 유지한다. */
export function readFiniteMetric(value) {
  if (value == null || value === "") return null
  if (typeof value === "object") {
    if (Object.prototype.hasOwnProperty.call(value, "value")) return readFiniteMetric(value.value)
    return null
  }
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function finite(value) {
  return readFiniteMetric(value)
}

function dayKeyFrom(value) {
  const text = String(value ?? "")
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null
}

function sameNumber(left, right) {
  return left != null && right != null && Math.abs(left - right) < 1e-6
}

export function panicAsOfDate(panicData) {
  return (
    dayKeyFrom(panicData?.date) ??
    dayKeyFrom(panicData?.asOfDate) ??
    dayKeyFrom(panicData?.updatedAt) ??
    dayKeyFrom(panicData?.updated_at)
  )
}

/** cycle 행이 날짜만으로 만드는 정오 UTC. 수집 시각이 아니다. */
export function isPlaceholderUpdatedAt(panicData) {
  const date = dayKeyFrom(panicData?.date ?? panicData?.asOfDate)
  const iso = String(panicData?.updatedAt ?? panicData?.updated_at ?? "")
  if (!date || !iso) return false
  return iso.startsWith(`${date}T12:00:00`)
}

function metricNumber(panicData, metricId) {
  if (!panicData || typeof panicData !== "object") return null
  if (metricId === "cnn") return finite(panicData.fearGreed)
  if (metricId === "highYield") return finite(panicData.highYield ?? panicData.hyOas)
  if (metricId === "bbb") return finite(panicData.bbbSpread ?? panicData.bbb ?? panicData.bbbOas)
  return finite(panicData[metricId])
}

function seedNumber(row, metricId) {
  if (!row) return null
  if (metricId === "cnn") return finite(row.fearGreed)
  if (metricId === "highYield") return finite(row.highYield ?? row.hyOas)
  if (metricId === "bbb") return null
  return finite(row[metricId])
}

/** 시드 날짜이면서 VIX·CNN·Put/Call이 시드 값과 같으면 최신 실수집 행이 아니다. */
export function isSeedSnapshot(data) {
  const date = panicAsOfDate(data)
  if (!date || !PANIC_HISTORY_SEED.some((row) => row.date === date)) return false
  return ["vix", "cnn", "putCall"].every((id) => isSeedMetricValue(data, id))
}

const COLLECTED_METRIC_IDS = ["vix", "cnn", "putCall", "highYield", "bofa"]

export function hasCollectedMarketValue(data) {
  return COLLECTED_METRIC_IDS.some((id) => {
    const value = metricNumber(data, id)
    return value != null && !isSeedMetricValue(data, id)
  })
}

/** 같은 날짜에 남아 있는 시드 값만 지운다. 실수집 값과 기준일은 유지한다. */
export function omitSeedCarry(data) {
  if (!data || typeof data !== "object") return data
  const next = { ...data }
  if (isSeedMetricValue(next, "vix")) next.vix = null
  if (isSeedMetricValue(next, "cnn")) next.fearGreed = null
  if (isSeedMetricValue(next, "putCall")) next.putCall = null
  if (isSeedMetricValue(next, "highYield")) {
    next.highYield = null
    next.hyOas = null
  }
  if (isSeedMetricValue(next, "bofa")) next.bofa = null
  return next
}

export function latestCollectedHistoryRow(rows) {
  if (!Array.isArray(rows)) return null
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]
    if (!row || isSeedSnapshot(row)) continue
    if (hasCollectedMarketValue(row)) return row
  }
  return null
}

/**
 * 최신 카드용 스냅샷.
 * Task 210 — Hub/API·store 스냅샷을 cycle history보다 우선한다.
 * history의 늦은 date 라벨이 hub 관측(asOf)을 덮어쓰지 않게 한다.
 * @param {object | null | undefined} historyPanic
 * @param {object | null | undefined} deskPanic
 * @param {object | null | undefined} storePanic
 */
export function resolveLivePanicData(historyPanic, deskPanic, storePanic) {
  const explicitAbsence = [deskPanic, storePanic].some(
    (item) =>
      item &&
      (item.latestStatus === "NO_DATA" ||
        item.latestStatus === "ERROR" ||
        item.observationClass === "none"),
  )
  if (explicitAbsence) return null

  const pickTrusted = (items) =>
    items
      .filter((item) => item && !isSeedSnapshot(item))
      .filter((item) => !isUntrustedPanicSnapshot(item))
      .map((item) => omitSeedCarry(item))
      .filter((item) => hasCollectedMarketValue(item))

  const hubLike = pickTrusted([deskPanic, storePanic])
  const historyLike = pickTrusted([historyPanic])
  const selected = hubLike.length ? hubLike : historyLike
  if (!selected.length) return null
  selected.sort((left, right) =>
    String(panicAsOfDate(right) ?? "").localeCompare(String(panicAsOfDate(left) ?? "")),
  )
  const winner = { ...selected[0] }
  // Ensure observation date is explicit for quality asOf (do not invent newer labels).
  if (!dayKeyFrom(winner.date) && !dayKeyFrom(winner.asOfDate)) {
    const fromUpdated =
      dayKeyFrom(winner.updatedAt) || dayKeyFrom(winner.updated_at)
    if (fromUpdated) winner.date = fromUpdated
  }
  for (const key of ["bbbOas", "bbb", "bbbSpread"]) {
    if (readFiniteMetric(winner[key]) != null) continue
    for (const item of [historyPanic, deskPanic, storePanic]) {
      if (!item || isUntrustedPanicSnapshot(item)) continue
      const value = readFiniteMetric(item?.[key])
      if (value != null) {
        winner[key] = value
        break
      }
    }
  }
  return winner
}

export function isSeedMetricValue(panicData, metricId) {
  const date = panicAsOfDate(panicData)
  if (!date) return false
  const seed = PANIC_HISTORY_SEED.find((row) => row.date === date)
  if (!seed) return false
  return sameNumber(metricNumber(panicData, metricId), seedNumber(seed, metricId))
}

function ageDays(date, now) {
  const stamp = Date.parse(`${date}T00:00:00Z`)
  if (!Number.isFinite(stamp)) return null
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return Math.floor((today - stamp) / 86400000)
}

export function hasConfirmedCollection(panicData) {
  if (!panicData || typeof panicData !== "object") return false
  if (isPlaceholderUpdatedAt(panicData) && !CONFIRMED_SOURCES.has(String(panicData.__fetchSource ?? ""))) {
    return false
  }
  const source = String(panicData.__fetchSource ?? "")
  if (CONFIRMED_SOURCES.has(source)) return true
  const iso = panicData.updatedAt ?? panicData.updated_at ?? null
  return Boolean(iso) && !isPlaceholderUpdatedAt(panicData)
}

export function classifyMetricState(panicData, metricId, now = new Date()) {
  const value = metricNumber(panicData, metricId)
  if (value == null) return DATA_STATE.MISSING
  if (isSeedMetricValue(panicData, metricId)) return DATA_STATE.SEED
  const date = panicAsOfDate(panicData)
  if (!date) return DATA_STATE.UNKNOWN
  const age = ageDays(date, now)
  const limit = METRIC_FRESH_DAYS[metricId]
  if (age == null || limit == null) return DATA_STATE.UNKNOWN
  const payloadStale = hasConfirmedCollection(panicData) && isPanicBusinessDataStale(panicData)
  if (age > limit || payloadStale) return DATA_STATE.STALE
  if (hasConfirmedCollection(panicData)) return DATA_STATE.LIVE
  return DATA_STATE.UNKNOWN
}

export function classifyPanicScoreState(panicData, now = new Date()) {
  const states = SCORE_INPUTS.map((id) => classifyMetricState(panicData, id, now))
  if (states.some((state) => state === DATA_STATE.SEED)) return DATA_STATE.SEED
  if (states.some((state) => state === DATA_STATE.MISSING)) return DATA_STATE.MISSING
  if (states.some((state) => state === DATA_STATE.UNKNOWN)) return DATA_STATE.UNKNOWN
  if (states.some((state) => state === DATA_STATE.STALE)) return DATA_STATE.STALE
  return DATA_STATE.LIVE
}

export function panicFreshnessNotice(state) {
  if (state === DATA_STATE.SEED) return "시드 데이터입니다. 실시간 값이 아닙니다."
  if (state === DATA_STATE.STALE) {
    return "수집된 값이지만 기준일이 오래되었습니다. 최신 수동 입력·수집값이 아닙니다."
  }
  if (state === DATA_STATE.MISSING) return "최신 데이터 없음"
  if (state === DATA_STATE.UNKNOWN) return "출처 또는 기준일을 확인하지 못했습니다."
  return "수집된 최신 스냅샷입니다."
}

/**
 * Task 176 — Panic score presentation (display only).
 * Aligns desk copy with Home `BLOCKED_MISSING_INPUT` without changing V2 math.
 * Task 203 — gates official score via PanicDataQuality (formula unchanged).
 *
 * @param {object|null|undefined} panicData
 * @param {number|null|undefined} score — from getPanicScoreV2 (may be gated by quality)
 * @param {Date} [now]
 */
export function describePanicScorePresentation(panicData, score, now = new Date()) {
  const dataState = classifyPanicScoreState(panicData, now)
  const untrusted = isUntrustedPanicSnapshot(panicData)
  const quality = resolvePanicDataQuality(panicData, { now })
  const qualityBlocksOfficial = quality.officialScoreAllowed === false
  const scoreOk =
    !qualityBlocksOfficial && score != null && Number.isFinite(Number(score))

  if (scoreOk) {
    const caution = quality.qualityStatus === "CAUTION"
    return {
      dataState,
      scoreStatus: caution
        ? "CAUTION_OK"
        : dataState === DATA_STATE.STALE
          ? "STALE_OK"
          : "OK",
      chip: caution ? "CAUTION" : dataState,
      headline: caution
        ? "점수 산출됨 · 데이터 주의"
        : dataState === DATA_STATE.STALE
          ? "점수 산출됨 · 관측일이 오래됨"
          : dataState === DATA_STATE.LIVE
            ? "점수 산출됨 · 입력 정상"
            : "점수 산출됨",
      detail: caution
        ? quality.labels?.status_ko || "분석 가능 · 데이터 주의"
        : panicFreshnessNotice(dataState),
      emptyGauge: false,
      qualityStatus: quality.qualityStatus,
      qualityReason: quality.qualityReason,
      officialScoreAllowed: true,
    }
  }

  if (quality.qualityStatus === "DEGRADED") {
    return {
      dataState,
      scoreStatus: "DEGRADED",
      chip: "DEGRADED",
      headline: "제한적 참고 · 공식 점수 미제공",
      detail: quality.qualityReason || "지표 관측일 혼재 · 최신으로 재라벨하지 않음",
      emptyGauge: true,
      qualityStatus: "DEGRADED",
      qualityReason: quality.qualityReason,
      officialScoreAllowed: false,
      metrics: quality.metrics,
      referenceMetrics: quality.referenceMetrics,
    }
  }

  if (
    dataState === DATA_STATE.MISSING ||
    !panicData ||
    String(quality.qualityReason || "").startsWith("missing:")
  ) {
    return {
      dataState,
      scoreStatus: "BLOCKED_MISSING_INPUT",
      chip: "BLOCKED_MISSING_INPUT",
      headline: "입력 누락 · 점수 null",
      detail:
        "VIX · CNN Fear & Greed · Put/Call이 모두 있어야 Panic V2를 표시합니다. HY/BBB는 포함하지 않습니다.",
      emptyGauge: true,
      qualityStatus: "BLOCKED",
      qualityReason: quality.qualityReason || "missing",
      officialScoreAllowed: false,
      referenceMetrics: quality.referenceMetrics ?? null,
    }
  }

  if (untrusted || dataState === DATA_STATE.SEED || quality.qualityStatus === "BLOCKED") {
    return {
      dataState,
      scoreStatus: "BLOCKED_UNTRUSTED",
      chip: dataState === DATA_STATE.SEED ? "SEED" : "BLOCKED_UNTRUSTED",
      headline: "신뢰 검증 실패 · 점수 null",
      detail: quality.labels?.status_ko
        ? `${quality.labels.status_ko} · ${quality.qualityReason}`
        : panicFreshnessNotice(dataState),
      emptyGauge: true,
      qualityStatus: "BLOCKED",
      qualityReason: quality.qualityReason || "untrusted",
      officialScoreAllowed: false,
    }
  }

  return {
    dataState,
    scoreStatus: "UNAVAILABLE",
    chip: dataState,
    headline: "점수 미확정 · null",
    detail: panicFreshnessNotice(dataState),
    emptyGauge: true,
    qualityStatus: quality.qualityStatus,
    qualityReason: quality.qualityReason,
    officialScoreAllowed: quality.officialScoreAllowed,
  }
}

/** Role line for Panic screens (Task 176). */
export const PANIC_ROLE_LINE = "단기 시장 공포와 투매 가능성을 분석합니다."

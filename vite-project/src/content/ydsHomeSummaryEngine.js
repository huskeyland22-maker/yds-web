/**
 * YDS 전용 홈 — 표시용 요약 조립만.
 * Panic / CCI / DBB 점수를 합산하지 않는다. 엔진·임계값 변경 없음.
 */

import { buildHomeThreeEngineDecision } from "../home/homeThreeEngineDecision.js"

/** Cboe Total Put/Call Ratio로 해석 가능한 범위 (점수식 0.92~1.39 주변). */
export const PUT_CALL_RATIO_MIN = 0.35
export const PUT_CALL_RATIO_MAX = 2.5

/**
 * @param {unknown} value
 * @returns {number | null}
 */
export function readFiniteOrNull(value) {
  if (value == null || value === "") return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/**
 * 표시·점수 공통 Put/Call 비율 게이트 (÷10 보정 없음).
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isValidPutCallRatio(raw) {
  const n = readFiniteOrNull(raw)
  if (n == null) return false
  return n >= PUT_CALL_RATIO_MIN && n <= PUT_CALL_RATIO_MAX
}

/**
 * Put/Call: API 원본이 비율(약 0.5~2)일 때만 표시. 그 외는 확인 필요.
 * @param {unknown} raw
 * @returns {{
 *   ok: boolean
 *   value: number | null
 *   display: string
 *   unit: "ratio" | "unknown"
 *   reason: string | null
 * }}
 */
export function resolveHomePutCallDisplay(raw) {
  const n = readFiniteOrNull(raw)
  if (n == null) {
    return {
      ok: false,
      value: null,
      display: "데이터 없음",
      unit: "unknown",
      reason: "missing",
    }
  }
  if (!isValidPutCallRatio(n)) {
    return {
      ok: false,
      value: n,
      display: "확인 필요",
      unit: "unknown",
      reason: "out_of_ratio_range",
    }
  }
  return {
    ok: true,
    value: n,
    display: n.toFixed(2),
    unit: "ratio",
    reason: null,
  }
}

/**
 * HY/BBB·highYield 센티널(0 포함)을 홈에 수치로 쓰지 않는다.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isLicenseRestrictedYieldLike(raw) {
  const n = readFiniteOrNull(raw)
  if (n == null) return true
  if (n === 0) return true
  return false
}

/**
 * @param {string | null | undefined} isoOrDate
 * @returns {string | null}
 */
export function homeDayKey(isoOrDate) {
  const text = String(isoOrDate ?? "").trim()
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null
}

/**
 * UI DTO regime is often `{ id, label, status, reasons, knownIds }`.
 * @param {unknown} regime
 * @returns {string | null}
 */
export function resolveHomeRegimeLabel(regime) {
  if (regime == null) return null
  if (typeof regime === "string" || typeof regime === "number") {
    const text = String(regime).trim()
    return text || null
  }
  if (typeof regime === "object") {
    const label = regime.label ?? regime.id ?? regime.regime ?? null
    if (label == null) return null
    const text = String(label).trim()
    return text || null
  }
  return null
}

/**
 * @param {object | null | undefined} panicData
 */
export function buildHomeFearSummary(panicData) {
  const asOf =
    homeDayKey(panicData?.date) ||
    homeDayKey(panicData?.asOfDate) ||
    homeDayKey(panicData?.updatedAt) ||
    homeDayKey(panicData?.updated_at)

  const vix = readFiniteOrNull(panicData?.vix)
  const cnn = readFiniteOrNull(panicData?.fearGreed ?? panicData?.cnn)
  const bofa = readFiniteOrNull(panicData?.bofa)
  const putCall = resolveHomePutCallDisplay(panicData?.putCall)

  const hyRaw = panicData?.highYield ?? panicData?.hyOas
  const hyHidden = isLicenseRestrictedYieldLike(hyRaw)

  return {
    asOf,
    staleHint: Boolean(asOf),
    vix: {
      display: vix == null ? "데이터 없음" : vix.toFixed(2),
      value: vix,
      missing: vix == null,
    },
    cnn: {
      display: cnn == null ? "데이터 없음" : String(Math.round(cnn)),
      value: cnn,
      missing: cnn == null,
    },
    putCall,
    bofa: {
      display: bofa == null ? "데이터 없음" : bofa.toFixed(1),
      value: bofa,
      missing: bofa == null,
    },
    highYieldHidden: hyHidden,
    ready: vix != null || cnn != null || putCall.ok || bofa != null,
  }
}

/**
 * @param {object | null | undefined} creditModel — creditCycleBridge UI DTO
 */
export function buildHomeCreditSummary(creditModel) {
  if (!creditModel || typeof creditModel !== "object") {
    return {
      ready: false,
      loading: false,
      cciDisplay: "—",
      cci: null,
      regime: null,
      regimeDisplay: "—",
      coverageDisplay: "—",
      pitLabel: null,
      statusLabel: null,
      asOf: null,
      staleNames: [],
      hold: true,
      testSeedOnly: false,
    }
  }

  if (creditModel.testSeedOnly) {
    return {
      ready: false,
      loading: false,
      cciDisplay: "—",
      cci: null,
      regime: null,
      regimeDisplay: "—",
      coverageDisplay: "—",
      pitLabel: creditModel.pitLabel || null,
      statusLabel: "테스트 시드 · 표시 보류",
      asOf: null,
      staleNames: [],
      hold: true,
      testSeedOnly: true,
    }
  }

  const cci = readFiniteOrNull(creditModel.cci ?? creditModel.cciScore)
  const coverage = readFiniteOrNull(creditModel.coveragePct ?? creditModel.coverage)
  const coveragePct =
    coverage == null ? null : coverage <= 1 ? Math.round(coverage * 100) : Math.round(coverage)
  const coverageDomains = readFiniteOrNull(
    creditModel.coverageDomains ??
      creditModel.coverage_domains ??
      creditModel.confidence?.coverage_domains,
  )

  /** @type {string[]} */
  let staleNames = []
  if (Array.isArray(creditModel.staleIndicatorNames)) {
    staleNames = creditModel.staleIndicatorNames.filter(Boolean)
  } else if (Array.isArray(creditModel.staleNames)) {
    staleNames = creditModel.staleNames.filter(Boolean)
  } else if (Array.isArray(creditModel.indicators)) {
    staleNames = creditModel.indicators
      .filter(
        (i) =>
          i &&
          i.exposed &&
          !i.licenseRestricted &&
          String(i.quality || "").toUpperCase() === "STALE",
      )
      .map((i) => i.label || i.id)
      .filter(Boolean)
  }

  const regime =
    resolveHomeRegimeLabel(creditModel.regime) ||
    resolveHomeRegimeLabel(creditModel.regimeLabel) ||
    null
  const REGIME_SHORT_KO = {
    Expansion: "확장",
    Overheating: "과열",
    Tightening: "긴축",
    Crisis: "위기",
    Recovery: "회복",
  }

  return {
    ready: cci != null || Boolean(creditModel.asOf || creditModel.asOfDate),
    loading: false,
    cciDisplay: cci == null ? "—" : String(Math.round(cci)),
    cci,
    regime,
    regimeDisplay: (regime && REGIME_SHORT_KO[regime]) || regime || "—",
    coverageDisplay:
      coverageDomains != null
        ? `영역 확보: ${Math.round(coverageDomains)}/3`
        : coveragePct == null
          ? "영역 확보: —"
          : coveragePct === 100
            ? "영역 확보: 3/3"
            : `${coveragePct}%`,
    coverageDomains:
      coverageDomains != null
        ? Math.round(coverageDomains)
        : coveragePct === 100
          ? 3
          : null,
    pitLabel: creditModel.pitLabel || creditModel.pitStatus || null,
    statusLabel: creditModel.statusLabel || creditModel.feedStatus || null,
    asOf: homeDayKey(creditModel.asOf || creditModel.asOfDate),
    staleNames,
    hold: Boolean(creditModel.hold) || cci == null,
    testSeedOnly: false,
  }
}

/**
 * Prefer price observation day over response generation time.
 * FREE redaction may keep asOf only under quality.asOfDate.
 * @param {object | null | undefined} row
 */
function pickEtfRowObservationDay(row) {
  if (!row || typeof row !== "object") return null
  return (
    homeDayKey(row.asOfDate) ||
    homeDayKey(row.asOf) ||
    homeDayKey(row.date) ||
    homeDayKey(row.quality?.asOfDate) ||
    null
  )
}

/**
 * @param {object | null | undefined} dbbPayload
 */
export function buildHomeEtfDbbSummary(dbbPayload) {
  if (!dbbPayload || typeof dbbPayload !== "object") {
    return {
      ready: false,
      loading: false,
      asOf: null,
      candidateCount: 0,
      watchCount: 0,
      scoredCount: 0,
      universeCount: 0,
      topLines: [],
      statusKind: "NO_DATA",
      candidateDisplay: "—",
      watchDisplay: "—",
      message: "데이터 없음",
    }
  }

  const rows = Array.isArray(dbbPayload.all) ? dbbPayload.all : []
  const scored = rows.filter((row) => row?.ok)
  const candidates = scored.filter((row) => Number(row.count) >= 3)
  const watch = scored.filter((row) => Number(row.count) === 2)
  const topLines = candidates
    .slice()
    .sort((a, b) => Number(b.count) - Number(a.count))
    .slice(0, 3)
    .map((row) => `${row.symbol} ${row.count}/4`)

  const observationAsOf =
    pickEtfRowObservationDay(rows.find((r) => pickEtfRowObservationDay(r))) ||
    homeDayKey(dbbPayload.asOf) ||
    null
  const responseAsOf = homeDayKey(dbbPayload.updatedAt)
  const asOf = observationAsOf || responseAsOf

  /** @type {"SIGNAL"|"WATCH_ONLY"|"UNMET"|"NO_DATA"|"PARTIAL"} */
  let statusKind = "NO_DATA"
  let message = "데이터 없음"
  if (rows.length === 0) {
    statusKind = "NO_DATA"
    message = "ETF 목록 없음 · 조회 실패 가능"
  } else if (scored.length === 0) {
    statusKind = "PARTIAL"
    message = `운영 ${rows.length}종 · 점수 산출 실패`
  } else if (candidates.length > 0) {
    statusKind = "SIGNAL"
    message = `후보 ${candidates.length}종 · 관심(2/4) ${watch.length}종 · 운영 ${rows.length}종`
  } else if (watch.length > 0) {
    statusKind = "WATCH_ONLY"
    message = `매수 후보 없음 · 관심(2/4) ${watch.length}종 · 조건 일부만 충족`
  } else {
    statusKind = "UNMET"
    message = `조건 미충족 · 후보 0 · 관심 0 · 운영 ${rows.length}종 계산됨`
  }

  return {
    ready: true,
    loading: false,
    asOf,
    observationAsOf,
    responseAsOf,
    source: dbbPayload.source || null,
    candidateCount: candidates.length,
    watchCount: watch.length,
    scoredCount: scored.length,
    universeCount: rows.length,
    topLines,
    statusKind,
    candidateDisplay: String(candidates.length),
    watchDisplay: String(watch.length),
    message,
  }
}

/**
 * @param {object | null | undefined} equityPayload
 */
export function buildHomeEquityDbbSummary(equityPayload) {
  if (!equityPayload || typeof equityPayload !== "object") {
    return {
      ready: false,
      loading: false,
      asOf: null,
      universeCount: 0,
      statusKind: "NO_DATA",
      message: "데이터 없음",
    }
  }

  const universe = Array.isArray(equityPayload.universe) ? equityPayload.universe : []
  const asOf =
    homeDayKey(equityPayload.view?.asOf) ||
    homeDayKey(equityPayload.asOf) ||
    homeDayKey(equityPayload.updatedAt)

  const view = equityPayload.view
  const score = readFiniteOrNull(view?.score)
  const symbol = view?.symbol || null
  const viewOk = Boolean(view?.ok)

  /** @type {"SIGNAL"|"UNMET"|"NO_DATA"|"PARTIAL"} */
  let statusKind = "NO_DATA"
  let message = "운영 워치 확인"

  if (universe.length === 0 && !viewOk) {
    statusKind = "NO_DATA"
    message = equityPayload.message ? String(equityPayload.message) : "데이터 없음"
  } else if (!viewOk && symbol) {
    statusKind = "PARTIAL"
    message = `운영 워치 ${universe.length}종 · ${symbol} 데이터 준비 중`
  } else if (viewOk && score != null) {
    statusKind = score >= 3 ? "SIGNAL" : score === 2 ? "SIGNAL" : "UNMET"
    const unmetNote = score === 0 ? " · 조건 미충족" : score < 3 ? " · 관심 미만" : ""
    message = `운영 워치 ${universe.length}종 · 샘플 ${symbol} ${score}/4${unmetNote}`
  } else if (universe.length > 0) {
    statusKind = "PARTIAL"
    message = `운영 워치 ${universe.length}종`
  } else if (equityPayload.message) {
    message = String(equityPayload.message)
  }

  return {
    ready: Boolean(equityPayload.ok) || universe.length > 0 || viewOk,
    loading: false,
    asOf,
    universeCount: universe.length,
    sampleSymbol: symbol,
    sampleScore: score,
    statusKind,
    message,
  }
}

/**
 * Part 1 판단 요약 — 상태·기준일만. Panic/CCI/DBB 점수·수치 합산 금지.
 * @param {{
 *   fear: ReturnType<typeof buildHomeFearSummary>
 *   credit: ReturnType<typeof buildHomeCreditSummary>
 *   fearAsOf?: string | null
 *   creditAsOf?: string | null
 *   today?: string | null
 * }} parts
 */
export function buildHomeJudgmentNarrative(parts) {
  const fear = parts?.fear
  const credit = parts?.credit
  const etf = parts?.etf
  const equity = parts?.equity
  const coreRisk = parts?.coreRisk
  const panicScore = parts?.panicScore
  const fearAsOf = homeDayKey(parts?.fearAsOf ?? fear?.asOf)
  const creditAsOf = homeDayKey(parts?.creditAsOf ?? credit?.asOf)

  const fearReady = Boolean(
    fear && (!fear.vix?.missing || !fear.cnn?.missing || fear.putCall?.ok),
  )
  const rCore =
    coreRisk?.R_core != null && Number.isFinite(Number(coreRisk.R_core))
      ? Number(coreRisk.R_core)
      : null
  const creditReady = Boolean(
    (rCore != null || (credit && credit.cci != null)) && !credit?.testSeedOnly,
  )
  const creditStale = Boolean(credit?.staleNames?.length)

  /** Task 175: three-engine narrative — no score averaging */
  const decision =
    parts?.threeEngineDecision ||
    buildHomeThreeEngineDecision({
      coreRisk,
      panicScore,
      panicQualityStatus: parts?.panicQualityStatus ?? null,
      fear,
      etf,
      equity,
    })

  /** @type {string[]} */
  const lines = decision?.lines?.length ? [...decision.lines] : []

  if (fearAsOf && creditAsOf && fearAsOf !== creditAsOf) {
    lines.push(
      `일부 데이터의 기준일이 달라 최신 업데이트를 확인해 주세요. (공포 ${fearAsOf} · 신용 ${creditAsOf})`,
    )
  } else if (creditStale) {
    lines.push("일부 신용 채널이 STALE입니다. 최신 업데이트를 확인해 주세요.")
  }

  const deferred = !fearReady && !creditReady
  const headline =
    decision?.headline ||
    (deferred
      ? "시장 위험 데이터가 부족해 종합 판단을 보류합니다."
      : fearAsOf && creditAsOf && fearAsOf !== creditAsOf
        ? "일부 데이터의 기준일이 달라 최신 업데이트를 확인해 주세요."
        : "CORE·Panic·DBB를 각각 확인해 주세요. 점수를 합산하지 않습니다.")

  return {
    deferred,
    fearReady,
    creditReady,
    fearAsOf,
    creditAsOf,
    lines: lines.slice(0, 3),
    headline,
    guidance: decision?.guidance || null,
    trust: decision?.trust || {
      combined_score: null,
      score_averaging: false,
      dbb_offsets_risk: false,
    },
    threeEngine: decision,
  }
}

/**
 * 헤더용 기준일 안내 문구.
 * @param {{
 *   fearAsOf?: string | null
 *   creditAsOf?: string | null
 *   today?: string | null
 * }} input
 */
export function buildHomeHeaderAsOfLabel(input) {
  const fearAsOf = homeDayKey(input?.fearAsOf)
  const creditAsOf = homeDayKey(input?.creditAsOf)
  const etfAsOf = homeDayKey(input?.etfAsOf)
  const today = homeDayKey(input?.today)
  const latest = pickHomeHeaderAsOf([fearAsOf, creditAsOf, etfAsOf])

  if (!latest) {
    return {
      text: "데이터 기준일을 확인하는 중…",
      delayed: false,
      asOf: null,
      mixed: false,
    }
  }

  const mixed = Boolean(fearAsOf && creditAsOf && fearAsOf !== creditAsOf)
  const delayed = Boolean(today && latest < today)

  if (mixed) {
    return {
      text: `공포 ${fearAsOf} · 신용 ${creditAsOf}${delayed ? ` · 지연 (오늘 ${today})` : ""}`,
      delayed,
      asOf: latest,
      mixed: true,
    }
  }

  return {
    text: delayed
      ? `데이터 기준일 ${latest} · 지연 (오늘 ${today})`
      : `데이터 기준일 ${latest}`,
    delayed,
    asOf: latest,
    mixed: false,
  }
}

/**
 * @param {{
 *   isLoggedIn: boolean
 *   holdingCount: number
 *   cashBalance: number | null
 *   syncMode?: string | null
 * }} input
 */
export function buildHomePortfolioSummary(input) {
  const isLoggedIn = Boolean(input?.isLoggedIn)
  const holdingCount = Math.max(0, Number(input?.holdingCount) || 0)
  const cash = readFiniteOrNull(input?.cashBalance)

  if (!isLoggedIn) {
    return {
      mode: "guest",
      title: "내 투자",
      body: "로그인하면 실제 보유·매매 요약을 확인할 수 있습니다.",
      cta: "포트폴리오 열기",
      holdingCount: 0,
      showNumbers: false,
    }
  }

  if (holdingCount <= 0 && cash == null) {
    return {
      mode: "empty",
      title: "내 투자",
      body: "등록된 보유가 없습니다. 포트폴리오에서 계좌를 확인하세요.",
      cta: "포트폴리오 열기",
      holdingCount: 0,
      showNumbers: false,
    }
  }

  return {
    mode: "ready",
    title: "내 투자",
    body: `보유 ${holdingCount}종${cash != null ? " · 현금 입력됨" : ""}`,
    cta: "포트폴리오 상세",
    holdingCount,
    showNumbers: true,
    syncMode: input?.syncMode || null,
  }
}

/**
 * @param {Array<string | null | undefined>} dates
 */
export function pickHomeHeaderAsOf(dates) {
  const keys = (Array.isArray(dates) ? dates : [])
    .map((d) => homeDayKey(d))
    .filter(Boolean)
    .sort()
  if (!keys.length) return null
  return keys[keys.length - 1]
}

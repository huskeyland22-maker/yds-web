import { EQUITY_SELL_RESEARCH_UNIVERSE } from "../../../scripts/lib/equity-sell-research-universe.mjs"

/** Display names only. Does not change the research universe. */
export const EQUITY_RESEARCH_NAME_KO = {
  AMZN: "아마존",
  AAPL: "애플",
  AMAT: "어플라이드 머티리얼즈",
  ASML: "ASML",
  AVGO: "브로드컴",
  CEG: "콘스텔레이션 에너지",
  ETN: "이튼",
  FCX: "프리포트-맥모란",
  FTNT: "포티넷",
  GOOGL: "알파벳",
  LRCX: "램리서치",
  LLY: "일라이 릴리",
  MU: "마이크론",
  NVDA: "엔비디아",
  ORCL: "오라클",
  PANW: "팔로알토 네트웍스",
  PLTR: "팔란티어",
  TSLA: "테슬라",
  TSM: "TSMC",
  VST: "비스트라",
  KLAC: "KLA",
  ANET: "아리스타 네트웍스",
  VRT: "버티브",
  PWR: "퀀타 서비스",
  V: "비자",
  MSFT: "마이크로소프트",
  GEV: "GE 버노바",
  ISRG: "인튜이티브 서지컬",
  SNPS: "시놉시스",
  AMD: "AMD",
  CRWD: "크라우드스트라이크",
}

/** Held names shown after the research list. Not part of the 31-name universe or the 20-name scan. */
export const EQUITY_HOLDING_DISPLAY = [
  {
    symbol: "NEE",
    name: "NextEra Energy",
    nameKo: "넥스트라 에너지",
    group: "전력·유틸리티·재생에너지",
    holding: true,
  },
  {
    symbol: "RXRX",
    name: "Recursion Pharmaceuticals",
    nameKo: "리커전 파마슈티컬스",
    group: "바이오·AI 신약 개발",
    holding: true,
  },
]

/** Frozen research names, in list order. Not the 20-name screen scan. */
export function equityResearchDisplayList(scanRows = []) {
  const scan = new Map((scanRows || []).map((row) => [row.symbol, row]))
  return EQUITY_SELL_RESEARCH_UNIVERSE.map((row) => {
    const known = scan.get(row.symbol)
    return {
      symbol: row.symbol,
      name: known?.name || row.name,
      nameKo: EQUITY_RESEARCH_NAME_KO[row.symbol] || "",
      group: known?.group || null,
      role: row.role,
    }
  })
}

/** Research list, then held names. Does not insert them into the frozen universe. */
export function equitySummaryCatalog(researchRows = []) {
  const base = researchRows || []
  const seen = new Set(base.map((row) => row.symbol))
  return base.concat(EQUITY_HOLDING_DISPLAY.filter((row) => !seen.has(row.symbol)))
}

/**
 * Buy-progress rows: the active scan, then held names.
 * The other research names stay out of this list.
 */
export function equityProgressMeta(scanRows = []) {
  const scan = scanRows || []
  const seen = new Set(scan.map((row) => row.symbol))
  return scan.concat(EQUITY_HOLDING_DISPLAY.filter((row) => row?.symbol && !seen.has(row.symbol)))
}

/** Ticker, English name, Korean name. Role badges stay off this label. */
export function equityTickerLabel(row) {
  if (!row) return ""
  const ko = row.nameKo || EQUITY_RESEARCH_NAME_KO[row.symbol] || ""
  return [row.symbol, row.name, ko].filter(Boolean).join(" · ")
}

/** The picker starts closed so the 31 names are not on screen. */
export function initialTickerPickerState() {
  return { open: false }
}

export function toggleTickerPicker(state) {
  return { open: !state?.open }
}

export function closeTickerPicker() {
  return { open: false }
}

/** Collapsed all-list preview: 2 columns × 10 rows. */
export const EQUITY_SUMMARY_PREVIEW_COUNT = 20

const EQUITY_STAGE_CLASS = {
  strongLow: "strong",
  firstBuy: "primary",
  interest: "watch",
  wait: "wait",
}

const EQUITY_STAGE_LABEL = {
  strongLow: "강한 저점",
  firstBuy: "1차 매수",
  interest: "관심",
  wait: "대기",
}

/**
 * Summary-row text for one already computed view.
 * A missing view stays blank. A real score of 0 stays 0/4.
 * The Korean label is display copy. The view state id is unchanged.
 */
export function equitySummaryRow(view) {
  const scored = view?.ok === true && Number.isFinite(Number(view.score))
  if (!scored) {
    return { countText: "—", stageLabel: "—", stageClass: "wait" }
  }
  const stageId = view.state?.id
  return {
    countText: `${Number(view.score)}/4`,
    stageLabel: EQUITY_STAGE_LABEL[stageId] || "—",
    stageClass: EQUITY_STAGE_CLASS[stageId] || "wait",
  }
}

export function equitySummaryVisibleRows(rows, expanded) {
  const list = rows || []
  if (expanded || list.length <= EQUITY_SUMMARY_PREVIEW_COUNT) return list
  return list.slice(0, EQUITY_SUMMARY_PREVIEW_COUNT)
}

export function equitySummaryToggleLabel(total, expanded) {
  if (expanded) return "접기 ▲"
  return `전체 ${total}개 종목 보기 ▼`
}

/**
 * Task 178 — split summary catalog into operational scan vs research-only display.
 * Does not change N/4 scoring or which symbols enter candidate selection.
 *
 * @param {Array<{ symbol?: string }>} scanRows — ACTIVE_UNIVERSE payload
 * @param {Array<{ symbol?: string, holding?: boolean }>} summaryRows — research+holding catalog
 */
export function partitionEquityCatalog(scanRows = [], summaryRows = []) {
  const scanSet = new Set((scanRows || []).map((row) => row?.symbol).filter(Boolean))
  /** @type {Array<object>} */
  const operational = []
  /** @type {Array<object>} */
  const researchOnly = []
  /** @type {Array<object>} */
  const holdingsOnly = []

  for (const row of summaryRows || []) {
    if (!row?.symbol) continue
    if (scanSet.has(row.symbol)) {
      operational.push({ ...row, universeKind: "LIVE_OPERATIONAL" })
    } else if (row.holding) {
      holdingsOnly.push({ ...row, universeKind: "HOLDING_DISPLAY" })
    } else {
      researchOnly.push({ ...row, universeKind: "RESEARCH_DISPLAY" })
    }
  }

  // Keep scan order for operational rows when possible.
  const byScan = new Map(operational.map((row) => [row.symbol, row]))
  const orderedOps = (scanRows || [])
    .map((row) => byScan.get(row.symbol) || { ...row, universeKind: "LIVE_OPERATIONAL" })
    .filter(Boolean)

  return {
    operational: orderedOps.length ? orderedOps : operational,
    researchOnly,
    holdingsOnly,
    operationalCount: orderedOps.length || operational.length,
    researchCount: researchOnly.length,
    holdingCount: holdingsOnly.length,
  }
}

export function equityResearchToggleLabel(researchCount, expanded) {
  if (expanded) return "연구 목록 접기 ▲"
  return `연구·참고 목록 ${researchCount}종 보기 ▼`
}

/** Search and group filters only. Does not cap the list. */
export function visibleResearchStocks(rows, { group = "all", query = "" } = {}) {
  const q = String(query || "").trim().toLowerCase()
  return (rows || []).filter((row) => {
    if (group !== "all" && row.group !== group) return false
    if (!q) return true
    const ko = String(row.nameKo || "").toLowerCase()
    return (
      row.symbol.toLowerCase().includes(q) ||
      String(row.name || "").toLowerCase().includes(q) ||
      ko.includes(q)
    )
  })
}

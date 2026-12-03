/**
 * AI 투자 리포트 아카이브 표시 모델.
 * 실제 엔진·검증 이벤트·스토어 결과만 목록화한다. 시안 샘플 문장/숫자는 넣지 않는다.
 */

import {
  YDS_VALIDATION_EVENT_CATEGORY_LABEL,
  YDS_VALIDATION_EVENT_DATASET,
} from "../trading-zone/ydsHistoricalValidationEvents.js"
import { YDS_MILESTONE_ORDER, YDS_MILESTONE_STEP_LABEL } from "../trading-zone/ydsHistoricalEventTypes.js"
import { buildAiInsightCciChartPoints } from "./ydsAiInsightDashboardModel.js"
import {
  buildHomeCreditSummary,
  buildHomeEtfDbbSummary,
  resolveHomeRegimeLabel,
} from "./ydsHomeSummaryEngine.js"
import { REGIME_GUIDE, REGIME_SHORT_KO } from "../credit-cycle/creditCycleContent.js"
import {
  downloadTextFile,
  openPrintableReport,
} from "./ydsDailyMarketReportEngine.js"

/** @typedef {"credit" | "fear" | "etf" | "strategy"} ArchiveCategoryId */

/** @type {Array<{ id: "all" | ArchiveCategoryId; label: string }>} */
export const AI_REPORT_ARCHIVE_TABS = [
  { id: "all", label: "전체 리포트" },
  { id: "credit", label: "신용 사이클" },
  { id: "fear", label: "시장·공포" },
  { id: "etf", label: "ETF·산업" },
  { id: "strategy", label: "전략 검증" },
]

/** @type {Record<ArchiveCategoryId, string>} */
export const AI_REPORT_ARCHIVE_CATEGORY_LABEL = {
  credit: "신용 사이클",
  fear: "시장·공포",
  etf: "ETF·산업",
  strategy: "전략 검증",
}

/**
 * 검증 이벤트 category 메타 → 아카이브 탭.
 * panic만 시장·공포, 나머지 검증 카테고리는 전략 검증.
 * @param {string | null | undefined} eventCategory
 * @returns {ArchiveCategoryId | null}
 */
export function mapValidationEventToArchiveCategory(eventCategory) {
  if (eventCategory === "panic") return "fear"
  if (eventCategory === "dca" || eventCategory === "interest" || eventCategory === "overheated") {
    return "strategy"
  }
  return null
}

/** @param {string} text */
export function estimateReadMinutes(text) {
  const words = String(text || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
  if (words <= 0) return 1
  return Math.max(1, Math.min(40, Math.ceil(words / 380)))
}

/** @param {string | null | undefined} iso */
function dayKey(iso) {
  if (!iso) return null
  const s = String(iso).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null
}

/** @param {string[]} parts */
function joinSearch(...parts) {
  return parts
    .flat()
    .map((p) => String(p ?? "").trim())
    .filter(Boolean)
    .join(" ")
}

/**
 * @param {{
 *   id: string
 *   title: string
 *   subtitle: string
 *   archiveCategory: ArchiveCategoryId | null
 *   badge: string
 *   asOf: string | null
 *   tags: string[]
 *   sourceKind: string
 *   fullPath: string | null
 *   thumbnailKind: string
 *   overview: object
 *   toc: Array<{ id: string; title: string }>
 *   sections: Array<{ id: string; title: string; paragraphs: string[] }>
 *   charts: Array<{ id: string; title: string; asOf: string | null; points: Array<{ date: string; value: number }>; emptyText: string }>
 *   conclusionPreview: object
 *   searchableText: string
 * }} entry
 */
function withReadMinutes(entry) {
  const blob = joinSearch(
    entry.title,
    entry.subtitle,
    entry.overview?.keyConclusion,
    ...(entry.overview?.analysisPoints || []),
    ...(entry.sections || []).flatMap((s) => [s.title, ...(s.paragraphs || [])]),
  )
  return { ...entry, readMinutes: estimateReadMinutes(blob), searchableText: blob }
}

/**
 * @param {import("../trading-zone/ydsHistoricalEventTypes.js").EventDetailData} event
 */
export function buildValidationEventArchiveEntry(event) {
  const archiveCategory = mapValidationEventToArchiveCategory(event.category)
  const categoryLabel =
    (archiveCategory && AI_REPORT_ARCHIVE_CATEGORY_LABEL[archiveCategory]) ||
    YDS_VALIDATION_EVENT_CATEGORY_LABEL[event.category] ||
    "검증 이벤트"
  const eventLabel = YDS_VALIDATION_EVENT_CATEGORY_LABEL[event.category] || event.category

  /** @type {string[]} */
  const tags = [`#${eventLabel.replace(/\s+/g, "")}`]
  const climax = event.milestones?.climax?.historyData
  if (climax?.vix != null) tags.push("#VIX")
  if (climax?.cnn != null) tags.push("#CNN")
  if (climax?.putCall != null) tags.push("#PutCall")
  if (climax?.highYield != null) tags.push("#HY")
  if (event.marketPerformance?.maxDrawdownPct != null) tags.push("#낙폭")

  const milestoneLines = YDS_MILESTONE_ORDER.map((key) => {
    const m = event.milestones?.[key]
    const label = YDS_MILESTONE_STEP_LABEL[key] || key
    if (!m?.date) return null
    const hd = m.historyData || {}
    const bits = [
      hd.vix != null ? `VIX ${hd.vix}` : null,
      hd.cnn != null ? `CNN ${hd.cnn}` : null,
      hd.yds != null ? `YDS ${hd.yds}` : null,
    ].filter(Boolean)
    return `${label} (${m.date})${bits.length ? ` · ${bits.join(" · ")}` : ""}`
  }).filter(Boolean)

  const perf = event.marketPerformance || {}
  /** @type {string[]} */
  const perfLines = []
  if (perf.maxDrawdownPct != null) perfLines.push(`최대 낙폭 ${perf.maxDrawdownPct}%`)
  if (perf.after6mSp500Pct != null) perfLines.push(`저점 후 6개월 S&P500 ${perf.after6mSp500Pct}%`)
  if (perf.after12mSp500Pct != null) perfLines.push(`저점 후 12개월 S&P500 ${perf.after12mSp500Pct}%`)
  if (perf.performanceAnchorDate) perfLines.push(`성과 기준일 ${perf.performanceAnchorDate}`)

  const keyConclusion =
    event.performanceNotes ||
    (perfLines.length
      ? `${event.name} 검증 요약 · ${perfLines[0]}`
      : `${event.name} 역사 검증 이벤트 (${event.startDate} ~ ${event.endDate})`)

  /** @type {Array<{ date: string; value: number }>} */
  const vixPoints = []
  for (const key of YDS_MILESTONE_ORDER) {
    const m = event.milestones?.[key]
    if (m?.date && m.historyData?.vix != null && Number.isFinite(Number(m.historyData.vix))) {
      vixPoints.push({ date: String(m.date).slice(0, 10), value: Number(m.historyData.vix) })
    }
  }

  const sections = [
    {
      id: "summary",
      title: "이벤트 개요",
      paragraphs: [
        `${event.name} · ${eventLabel}`,
        `기간 ${event.startDate} ~ ${event.endDate}${
          event.durationDays != null ? ` (${event.durationDays}일)` : ""
        }`,
        event.completionStatus === "complete" ? "완성 상태: complete" : "완성 상태: skeleton/부분",
      ],
    },
    {
      id: "milestones",
      title: "마일스톤",
      paragraphs: milestoneLines.length ? milestoneLines : ["마일스톤 데이터 없음"],
    },
    {
      id: "performance",
      title: "시장 성과",
      paragraphs: perfLines.length
        ? perfLines
        : [event.performanceNotes || "성과 지표가 아직 채워지지 않았습니다."],
    },
  ]

  const risks = []
  if (perf.maxDrawdownPct != null) risks.push(`관측 낙폭 ${perf.maxDrawdownPct}%`)
  if (climax?.vix != null) risks.push(`극점 VIX ${climax.vix}`)

  return withReadMinutes({
    id: `validation:${event.id}`,
    title: event.name,
    subtitle: `${eventLabel} 검증 · ${event.startDate} ~ ${event.endDate}`,
    archiveCategory,
    badge: eventLabel,
    asOf: dayKey(event.endDate) || dayKey(event.startDate),
    tags: [...new Set(tags)].slice(0, 6),
    sourceKind: "validation-event",
    fullPath: "/strategy-validation",
    thumbnailKind: archiveCategory === "fear" ? "fear" : "strategy",
    overview: {
      keyConclusion,
      analysisPoints: milestoneLines.slice(0, 4),
      implications: perfLines.slice(0, 3),
      caveats: [
        "역사 검증 표본이며 미래 수익을 보장하지 않습니다.",
        "투자 조언이 아닌 YDS 내부 검증 리포트입니다.",
      ],
    },
    toc: sections.map((s) => ({ id: s.id, title: s.title })),
    sections,
    charts: [
      {
        id: "vix-milestones",
        title: "마일스톤 VIX",
        asOf: dayKey(event.endDate),
        points: vixPoints,
        emptyText: "이 이벤트에 저장된 VIX 마일스톤이 없습니다.",
      },
    ],
    conclusionPreview: {
      judgment: keyConclusion,
      reasons: milestoneLines.slice(0, 3),
      risks,
      implications: perfLines.slice(0, 3),
    },
    searchableText: "",
  })
}

/**
 * @param {ReturnType<import("../trading-zone/ydsAiDailyReportEngine.js").buildAiDailyReport>} daily
 */
export function buildAiDailyArchiveEntry(daily) {
  if (!daily?.available) return null

  const sections = [
    {
      id: "narrative",
      title: "오늘의 종합 해석",
      paragraphs: [daily.narrative].filter(Boolean),
    },
    {
      id: "market",
      title: "현재 시장",
      paragraphs: [daily.sectionA?.headline].filter(Boolean),
    },
    {
      id: "stage",
      title: "시장 단계",
      paragraphs: [daily.sectionB?.title, daily.sectionB?.body, daily.sectionB?.allocationHint].filter(
        Boolean,
      ),
    },
    {
      id: "risk",
      title: "핵심 위험",
      paragraphs: [
        daily.sectionC?.title,
        daily.sectionC?.body,
        daily.sectionC?.bullLine,
        daily.sectionC?.contrast,
        daily.sectionC?.confidenceLine,
      ].filter(Boolean),
    },
    {
      id: "sectors",
      title: "기회 요인 · 추천 섹터",
      paragraphs: [
        daily.sectionD?.summary,
        ...(daily.sectionD?.items || []).map(
          (s) => `${s.rank}. ${s.label}${s.score != null ? ` (${Math.round(s.score)})` : ""}`,
        ),
      ].filter(Boolean),
    },
    {
      id: "stocks",
      title: "기회 요인 · 추천 종목",
      paragraphs: [
        daily.sectionE?.summary,
        ...(daily.sectionE?.items || []).map(
          (s) => `${s.rank}. ${s.name}${s.score != null ? ` (${Math.round(s.score)})` : ""}`,
        ),
      ].filter(Boolean),
    },
    {
      id: "action",
      title: "추천 행동",
      paragraphs: [
        `현재 행동 · ${daily.sectionF?.action || "—"}${
          daily.sectionF?.recommended ? ` → 권장 ${daily.sectionF.recommended}` : ""
        }`,
        daily.sectionF?.body,
        daily.sectionF?.allocation ? `포트폴리오 · ${daily.sectionF.allocation}` : null,
      ].filter(Boolean),
    },
  ]

  /** @type {string[]} */
  const tags = ["#일일리포트"]
  if (daily.sectionD?.items?.length) tags.push("#섹터")
  if (daily.sectionE?.items?.length) tags.push("#종목")

  return withReadMinutes({
    id: `ai-daily:${daily.asOfDisplay || "latest"}`,
    title: daily.title || "AI 일일 투자 리포트",
    subtitle: daily.narrative || daily.sectionA?.headline || "현재 시장 분석 기반 일일 리포트",
    archiveCategory: "fear",
    badge: "일일 리포트",
    asOf: dayKey(daily.asOfDisplay) || dayKey(daily.asOf),
    tags,
    sourceKind: "ai-daily",
    fullPath: "/ai-daily-report",
    thumbnailKind: "daily",
    overview: {
      keyConclusion: daily.narrative || daily.sectionA?.headline || "—",
      analysisPoints: [
        daily.sectionB?.title,
        daily.sectionC?.title,
        daily.sectionD?.summary,
      ].filter(Boolean),
      implications: [daily.sectionF?.body, daily.sectionF?.allocation].filter(Boolean),
      caveats: daily.notes || [],
    },
    toc: sections.map((s) => ({ id: s.id, title: s.title })),
    sections,
    charts: [],
    conclusionPreview: {
      judgment: daily.narrative || daily.sectionA?.headline || "—",
      reasons: [daily.sectionB?.body, daily.sectionD?.summary].filter(Boolean),
      risks: [daily.sectionC?.body, daily.sectionC?.bullLine].filter(Boolean),
      implications: [daily.sectionF?.body, daily.sectionF?.allocation].filter(Boolean),
    },
    searchableText: "",
  })
}

/**
 * @param {object | null | undefined} desk
 * @param {string | null | undefined} reportKey
 */
export function buildDeskBriefArchiveEntry(desk, reportKey = null) {
  if (!desk || typeof desk !== "object") return null
  const summary = Array.isArray(desk.summary)
    ? desk.summary.map(String).filter(Boolean)
    : desk.summary
      ? [String(desk.summary)]
      : []
  if (!summary.length && !desk.headline && !desk.title) return null

  const title = desk.title || desk.headline || "데스크 시장 브리핑"
  const asOf =
    dayKey(desk.tradeDate) ||
    dayKey(desk.asOf) ||
    dayKey(desk.date) ||
    (reportKey ? dayKey(String(reportKey).slice(0, 10)) : null)

  const sections = [
    {
      id: "summary",
      title: "브리핑 요약",
      paragraphs: summary.length ? summary : [desk.headline || title],
    },
  ]
  if (desk.risks && Array.isArray(desk.risks) && desk.risks.length) {
    sections.push({
      id: "risks",
      title: "위험 요인",
      paragraphs: desk.risks.map(String),
    })
  }
  if (desk.actions && Array.isArray(desk.actions) && desk.actions.length) {
    sections.push({
      id: "actions",
      title: "행동 가이드",
      paragraphs: desk.actions.map(String),
    })
  }

  return withReadMinutes({
    id: `desk:${reportKey || asOf || "latest"}`,
    title,
    subtitle: summary[0] || desk.headline || "패닉 데스크 브리핑",
    archiveCategory: "fear",
    badge: "데스크 브리핑",
    asOf,
    tags: ["#데스크", "#시장브리핑"],
    sourceKind: "desk-brief",
    fullPath: "/market-analysis",
    thumbnailKind: "fear",
    overview: {
      keyConclusion: summary[0] || desk.headline || title,
      analysisPoints: summary.slice(0, 4),
      implications: Array.isArray(desk.actions) ? desk.actions.map(String).slice(0, 3) : [],
      caveats: ["데스크 브리핑 원문 기준 · 투자 조언 아님"],
    },
    toc: sections.map((s) => ({ id: s.id, title: s.title })),
    sections,
    charts: [],
    conclusionPreview: {
      judgment: summary[0] || desk.headline || title,
      reasons: summary.slice(1, 4),
      risks: Array.isArray(desk.risks) ? desk.risks.map(String).slice(0, 3) : [],
      implications: Array.isArray(desk.actions) ? desk.actions.map(String).slice(0, 3) : [],
    },
    searchableText: "",
  })
}

/**
 * @param {object | null | undefined} creditModel
 * @param {ReturnType<typeof buildAiInsightCciChartPoints>} [cciPoints]
 */
export function buildCreditCycleArchiveEntry(creditModel, cciPoints = []) {
  const credit = buildHomeCreditSummary(creditModel)
  if (!credit?.ready && credit?.cci == null && !creditModel) return null
  if (credit.testSeedOnly) return null
  if (credit.cci == null && !credit.ready) return null

  const regimeId = resolveHomeRegimeLabel(credit.regime)
  const guide = REGIME_GUIDE.find((g) => g.id === regimeId)
  const regimeLabel = REGIME_SHORT_KO[regimeId] || credit.regimeDisplay || "—"

  const sections = [
    {
      id: "regime",
      title: "신용 국면",
      paragraphs: [
        `CCI ${credit.cciDisplay || "—"} · 국면 ${regimeLabel}`,
        guide?.meaning || credit.statusLabel || "신용 사이클 관측 중",
      ].filter(Boolean),
    },
    {
      id: "coverage",
      title: "데이터 범위",
      paragraphs: [
        credit.coverageDisplay ? `커버리지 ${credit.coverageDisplay}` : null,
        credit.pitLabel || null,
        credit.asOf ? `기준일 ${credit.asOf}` : null,
        credit.staleNames?.length ? `STALE: ${credit.staleNames.join(", ")}` : null,
      ].filter(Boolean),
    },
  ]

  const keyConclusion =
    guide?.meaning ||
    `신용 사이클 CCI ${credit.cciDisplay || "—"} · ${regimeLabel}`

  return withReadMinutes({
    id: `credit:${credit.asOf || "latest"}`,
    title: "신용 사이클 현황 리포트",
    subtitle: `CCI ${credit.cciDisplay || "—"} · ${regimeLabel}`,
    archiveCategory: "credit",
    badge: "신용 사이클",
    asOf: dayKey(credit.asOf),
    tags: ["#신용사이클", "#CCI", ...(credit.hold ? ["#판단유보"] : [])],
    sourceKind: "credit-cycle",
    fullPath: "/credit-cycle",
    thumbnailKind: "credit",
    overview: {
      keyConclusion,
      analysisPoints: [
        `CCI ${credit.cciDisplay || "—"}`,
        `국면 ${regimeLabel}`,
        credit.coverageDisplay ? `커버리지 ${credit.coverageDisplay}` : null,
      ].filter(Boolean),
      implications: [guide?.investorCheck, guide?.riskDirection].filter(Boolean),
      caveats: [
        "HY·BBB 원시 수치는 라이선스 제한으로 비공개입니다.",
        "투자 조언이 아닌 신용 사이클 관측 리포트입니다.",
      ],
    },
    toc: sections.map((s) => ({ id: s.id, title: s.title })),
    sections,
    charts: [
      {
        id: "cci-path",
        title: "CCI 경로",
        asOf: dayKey(credit.asOf),
        points: Array.isArray(cciPoints) ? cciPoints : [],
        emptyText: "표시 가능한 CCI 시계열이 없습니다.",
      },
    ],
    conclusionPreview: {
      judgment: keyConclusion,
      reasons: [`CCI ${credit.cciDisplay || "—"}`, `국면 ${regimeLabel}`, guide?.traits].filter(
        Boolean,
      ),
      risks: credit.staleNames?.length
        ? [`STALE 지표: ${credit.staleNames.join(", ")}`]
        : credit.hold
          ? ["판단 유보 상태"]
          : [guide?.riskDirection].filter(Boolean),
      implications: [guide?.investorCheck].filter(Boolean),
    },
    searchableText: "",
  })
}

/**
 * @param {object | null | undefined} etfPayload
 */
export function buildEtfDbbArchiveEntry(etfPayload) {
  const etf = buildHomeEtfDbbSummary(etfPayload)
  if (!etf?.ready) return null

  const lines = etf.topLines || []
  const sections = [
    {
      id: "summary",
      title: "DBB 요약",
      paragraphs: [
        etf.message || "ETF DBB 스냅샷",
        `후보 ${etf.candidateCount}종 · 관찰 ${etf.watchCount}종`,
        etf.asOf ? `기준일 ${etf.asOf}` : null,
      ].filter(Boolean),
    },
    {
      id: "candidates",
      title: "상위 후보",
      paragraphs: lines.length ? lines : ["표시 가능한 후보가 없습니다."],
    },
  ]

  return withReadMinutes({
    id: `etf-dbb:${etf.asOf || "latest"}`,
    title: "ETF·저점매수(DBB) 스냅샷",
    subtitle: etf.message || `DBB 후보 ${etf.candidateCount}종`,
    archiveCategory: "etf",
    badge: "ETF·DBB",
    asOf: dayKey(etf.asOf),
    tags: ["#ETF", "#DBB", "#저점매수"],
    sourceKind: "etf-dbb",
    fullPath: "/daily-bottom-buy",
    thumbnailKind: "etf",
    overview: {
      keyConclusion: etf.message || `DBB 후보 ${etf.candidateCount}종`,
      analysisPoints: [
        `후보 ${etf.candidateCount}종`,
        `관찰 ${etf.watchCount}종`,
        ...lines.slice(0, 3),
      ],
      implications: lines.slice(0, 3),
      caveats: ["DBB 스냅샷 기준 · Panic·CCI와 합산하지 않습니다."],
    },
    toc: sections.map((s) => ({ id: s.id, title: s.title })),
    sections,
    charts: [],
    conclusionPreview: {
      judgment: etf.message || `DBB 후보 ${etf.candidateCount}종`,
      reasons: lines.slice(0, 3),
      risks: etf.candidateCount === 0 ? ["현재 3/4 이상 후보 없음"] : [],
      implications: [`관찰 ${etf.watchCount}종`],
    },
    searchableText: "",
  })
}

/**
 * @param {{
 *   dailyReport?: object | null
 *   deskReport?: object | null
 *   deskReportKey?: string | null
 *   creditModel?: object | null
 *   etfPayload?: object | null
 *   events?: typeof YDS_VALIDATION_EVENT_DATASET
 * }} input
 */
export function buildAiInvestmentReportArchive(input = {}) {
  const events = Array.isArray(input.events) ? input.events : YDS_VALIDATION_EVENT_DATASET
  /** @type {ReturnType<typeof withReadMinutes>[]} */
  const entries = []

  const daily = buildAiDailyArchiveEntry(input.dailyReport)
  if (daily) entries.push(daily)

  const desk = buildDeskBriefArchiveEntry(input.deskReport, input.deskReportKey)
  if (desk) entries.push(desk)

  const cciPoints = buildAiInsightCciChartPoints(input.creditModel?.cciPath)
  const credit = buildCreditCycleArchiveEntry(input.creditModel, cciPoints)
  if (credit) entries.push(credit)

  const etf = buildEtfDbbArchiveEntry(input.etfPayload)
  if (etf) entries.push(etf)

  for (const event of events) {
    if (!event?.id || !event?.name) continue
    entries.push(buildValidationEventArchiveEntry(event))
  }

  entries.sort((a, b) => {
    const da = a.asOf || ""
    const db = b.asOf || ""
    if (da !== db) return db.localeCompare(da)
    return String(a.title).localeCompare(String(b.title), "ko")
  })

  /** @type {Record<string, number>} */
  const categoryCounts = { all: entries.length, credit: 0, fear: 0, etf: 0, strategy: 0 }
  for (const e of entries) {
    if (e.archiveCategory && categoryCounts[e.archiveCategory] != null) {
      categoryCounts[e.archiveCategory] += 1
    }
  }

  const updatedAt =
    entries.map((e) => e.asOf).filter(Boolean).sort().at(-1) ||
    new Date().toISOString().slice(0, 10)

  return { entries, categoryCounts, updatedAt }
}

/**
 * @param {ReturnType<typeof buildAiInvestmentReportArchive>["entries"]} entries
 * @param {{
 *   category?: string
 *   query?: string
 *   period?: string
 *   tag?: string
 *   savedOnly?: boolean
 *   savedIds?: Set<string> | string[]
 *   sort?: "newest" | "oldest" | "title"
 * }} filters
 */
export function filterAiReportArchiveEntries(entries, filters = {}) {
  const category = filters.category || "all"
  const query = String(filters.query || "")
    .trim()
    .toLowerCase()
  const tag = String(filters.tag || "").trim()
  const period = filters.period || "all"
  const savedOnly = Boolean(filters.savedOnly)
  const savedSet =
    filters.savedIds instanceof Set
      ? filters.savedIds
      : new Set(Array.isArray(filters.savedIds) ? filters.savedIds.map(String) : [])

  const now = Date.now()
  const periodMs =
    period === "30d"
      ? 30 * 86400000
      : period === "90d"
        ? 90 * 86400000
        : period === "365d"
          ? 365 * 86400000
          : period === "3y"
            ? 3 * 365 * 86400000
            : null

  let list = entries.slice()

  if (category !== "all") {
    list = list.filter((e) => e.archiveCategory === category)
  }

  if (savedOnly) {
    list = list.filter((e) => savedSet.has(e.id))
  }

  if (tag && tag !== "all") {
    list = list.filter((e) => (e.tags || []).includes(tag))
  }

  if (periodMs != null) {
    list = list.filter((e) => {
      if (!e.asOf) return false
      const t = new Date(`${e.asOf}T12:00:00`).getTime()
      if (!Number.isFinite(t)) return false
      return now - t <= periodMs
    })
  }

  if (query) {
    list = list.filter((e) => {
      const hay = joinSearch(
        e.title,
        e.subtitle,
        e.badge,
        e.searchableText,
        ...(e.tags || []),
      ).toLowerCase()
      return hay.includes(query)
    })
  }

  const sort = filters.sort || "newest"
  list.sort((a, b) => {
    if (sort === "title") return String(a.title).localeCompare(String(b.title), "ko")
    const da = a.asOf || ""
    const db = b.asOf || ""
    if (sort === "oldest") return da.localeCompare(db) || String(a.title).localeCompare(String(b.title), "ko")
    return db.localeCompare(da) || String(a.title).localeCompare(String(b.title), "ko")
  })

  return list
}

/**
 * @param {ReturnType<typeof withReadMinutes>} entry
 * @param {ReturnType<typeof withReadMinutes>[]} all
 * @param {number} [limit]
 */
export function buildRelatedArchiveEntries(entry, all, limit = 4) {
  if (!entry) return []
  return all
    .filter((e) => e.id !== entry.id)
    .filter(
      (e) =>
        (entry.archiveCategory && e.archiveCategory === entry.archiveCategory) ||
        (e.tags || []).some((t) => (entry.tags || []).includes(t)),
    )
    .slice(0, limit)
}

/**
 * @param {ReturnType<typeof withReadMinutes>[]} entries
 */
export function collectArchiveTags(entries) {
  const set = new Set()
  for (const e of entries) {
    for (const t of e.tags || []) set.add(t)
  }
  return [...set].sort((a, b) => a.localeCompare(b, "ko"))
}

/**
 * @param {ReturnType<typeof withReadMinutes>} entry
 */
export function buildArchivePrintableHtml(entry) {
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")

  const sectionsHtml = (entry.sections || [])
    .map(
      (s) =>
        `<h2>${esc(s.title)}</h2><ul>${(s.paragraphs || [])
          .map((p) => `<li>${esc(p)}</li>`)
          .join("")}</ul>`,
    )
    .join("")

  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"/><title>${esc(entry.title)}</title>
<style>
body{font-family:"Pretendard",system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;color:#0f172a;line-height:1.55}
h1{font-size:1.35rem;border-bottom:2px solid #334155;padding-bottom:.5rem}
h2{font-size:1rem;margin-top:1.4rem;color:#334155}
.meta{color:#64748b;font-size:.85rem}
ul{padding-left:1.2rem}
@media print{body{margin:1rem}}
</style></head><body>
<h1>${esc(entry.title)}</h1>
<p class="meta">${esc(entry.badge)} · 분석 기준일 ${esc(entry.asOf || "—")} · 약 ${esc(entry.readMinutes)}분</p>
<p><strong>${esc(entry.overview?.keyConclusion || entry.conclusionPreview?.judgment || "")}</strong></p>
${sectionsHtml}
<p class="meta">YDS AI 투자 리포트 · 투자 조언 아님</p>
</body></html>`
}

/**
 * @param {ReturnType<typeof withReadMinutes>} entry
 */
export function downloadArchiveReportPdf(entry) {
  if (!entry) return false
  return openPrintableReport(buildArchivePrintableHtml(entry))
}

/**
 * @param {ReturnType<typeof withReadMinutes>} entry
 */
export function downloadArchiveReportMarkdown(entry) {
  if (!entry) return
  const lines = [
    `# ${entry.title}`,
    "",
    `- 분류: ${entry.badge}`,
    `- 기준일: ${entry.asOf || "—"}`,
    `- 읽기: 약 ${entry.readMinutes}분`,
    "",
    `## 핵심 결론`,
    entry.overview?.keyConclusion || entry.conclusionPreview?.judgment || "—",
    "",
  ]
  for (const s of entry.sections || []) {
    lines.push(`## ${s.title}`)
    for (const p of s.paragraphs || []) lines.push(`- ${p}`)
    lines.push("")
  }
  const asOf = entry.asOf || "undated"
  downloadTextFile(lines.join("\n"), `yds-ai-report-${asOf}-${entry.id.replace(/[:/]/g, "_")}.md`)
}

/**
 * @param {ReturnType<typeof withReadMinutes>} entry
 * @param {string} url
 */
export async function shareArchiveReport(entry, url) {
  const text = `${entry.title}\n${entry.subtitle || ""}\n${url}`.trim()
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title: entry.title, text: entry.subtitle || entry.title, url })
      return { ok: true, method: "share" }
    } catch (err) {
      if (err && /** @type {{ name?: string }} */ (err).name === "AbortError") {
        return { ok: false, method: "share", aborted: true }
      }
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return { ok: true, method: "clipboard" }
  }
  return { ok: false, method: "none" }
}

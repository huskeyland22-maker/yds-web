/**
 * Credit Cycle overview view-model — Task 155 layout + Task 156 CORE/Liquidity wiring.
 * Does not invent HY/BBB values. λ=0. Design slots unchanged.
 */

import {
  CREDIT_CYCLE_DIAGRAM_STEPS,
  REGIME_GUIDE,
  REGIME_SHORT_KO,
  TABS,
  creditRiskLevelLabel,
} from "./creditCycleContent.js"
import {
  buildCreditPositionGaugeModel,
  scoreToGaugeDeg,
} from "../content/ydsPositionGaugeModel.js"
import { UI_FEED_STATUS } from "./creditCycleBridge.js"
import {
  FEATURE_SHORT_KEY,
  FEATURE_INVESTOR_META,
  investorDomainStatus,
  scoreDirection,
  interpretFeatureForInvestor,
  buildInvestorConflictNote,
  overviewBannerNote,
} from "./creditCycleInvestorCopy.js"
import { formatGovObservationDisplay } from "./govPublicReferenceAdapter.js"

export const OVERVIEW_SUMMARY_IDS = [
  { id: "hy", label: "HY Spread" },
  { id: "bbb", label: "BBB Spread" },
  { id: "sloos", label: "SLOOS 대출태도" },
  { id: "term_spread", label: "장단기 금리차", optional: true },
  { id: "sofr", label: "SOFR 금리", optional: true },
  { id: "cre", label: "CRE/중소은행" },
]

/**
 * Task 156 — map integrated CORE+liquidity analysis into 155 overview slots.
 * @param {object | null} integrated
 */
export function buildCreditCycleOverviewFromIntegrated(integrated) {
  if (!integrated) {
    return { ready: false, tabs: TABS, loading: true }
  }

  const core = integrated.core_risk
  const liq = integrated.liquidity_environment
  const cci = integrated.cci_reference
  const gov = integrated.gov_reference || null
  const integration = integrated.integration_readiness || null
  const uncalibrated = core?.calibration_status === "NOT_CALIBRATED" || !core?.risk_grade

  const gauge = buildCoreGauge(core, uncalibrated)
  const regime = buildDomainRegimeCard(integrated)
  const summary = buildIntegratedSummary(integrated)
  const tableRows = buildDomainTableRows(integrated)
  const chartPoints = buildSofrChartPoints(liq)
  const hist = integrated.core_domain_history
  const coreHistoryPoints = Array.isArray(hist?.chart_r_core) ? hist.chart_r_core : []
  const hasCoreHistory = coreHistoryPoints.length >= 2
  const checklist = (integrated.checklist || []).slice(0, 6).map((item) => ({
    id: item.id,
    label: item.label,
    state: item.state,
    stateLabel: item.stateLabel,
    uiGroupLabel: checklistUiGroupLabel(item.state),
  }))

  const diagramSteps = CREDIT_CYCLE_DIAGRAM_STEPS.map((step) => ({
    ...step,
    // Uncalibrated CORE: do not mark a definitive active stage
    active: uncalibrated
      ? false
      : mapCoreToDiagramActive(core?.R_core, step.id),
  }))

  const dateSplit = integrated.date_split || {
    core_observation: core?.as_of || null,
    core_retrieval: core?.retrieval_date || null,
    sofr_observation: liq?.sofr?.as_of || null,
    on_rrp_observation: liq?.on_rrp?.as_of || null,
  }

  return {
    ready: true,
    loading: false,
    engine: "CORE_PRIMARY",
    tabs: TABS,
    asOf: dateSplit.core_observation || core?.as_of || null,
    dateSplit,
    feedBadge: resolveCoreFeedBadge(core, integrated.core_transport),
    // Overview hides technical PIT/rights codes; detail/risk keep them.
    pitLabel: null,
    statusLabel: uncalibrated ? "미보정 · 참고용 연구 점수" : "참고 지표",
    coveragePct: coveragePct(core),
    coverageLabel: coverageLabel(core),
    coverageNote:
      "3개 CORE 도메인 입력이 존재한다는 의미이며, 데이터 품질·보정·검증 완료를 뜻하지 않습니다.",
    hold: false,
    testSeedOnly: false,
    asOfIntegrity: core?.as_of_integrity || null,
    stagingNote: overviewBannerNote({
      uncalibrated,
      dateSplit,
      asOfIntegrity: core?.as_of_integrity || null,
    }),
    technicalNote: buildTechnicalNote(integrated),
    gauge,
    regime,
    summary,
    tableRows,
    chartPoints,
    coreHistoryPoints,
    domainSeries: {
      DS: hist?.chart_ds || [],
      DQ: hist?.chart_dq || [],
      DR: hist?.chart_dr || [],
    },
    chartLegend: [
      { id: "sofr", label: "SOFR (%)", state: chartPoints.length ? "connected" : "missing" },
      {
        id: "core_hist",
        label: "CORE 위험 점수 이력",
        state: hasCoreHistory ? "connected" : "unwired",
      },
      {
        id: "on_rrp",
        label: "ON RRP",
        state: liq?.on_rrp?.status === "AVAILABLE" ? "connected" : "missing",
      },
      { id: "legacy_cci", label: "레거시 CCI", state: cci?.cci != null ? "connected" : "unwired" },
    ],
    chartUnitNote: hasCoreHistory
      ? "위: SOFR(%) · 아래: 신용위험 점수(0–100). 단위가 달라 축을 분리합니다."
      : "차트 축: SOFR(%). 신용 영역·ON RRP는 표와 상세에서 확인합니다.",
    waveDisclaimer: uncalibrated
      ? "실제 관측 기반 연구 시계열 · 미보정 · 참고용 · 공식 신용 사이클 위치 판정에 사용하지 않음"
      : "실제 관측 기반 시계열 · 공식 위치 판정 전 참고용",
    scoreDisclaimer: uncalibrated
      ? "공식 투자 위험 점수 아님 · 매수/매도 신호 아님 · 신용 사이클 국면 확정에 사용하지 않음"
      : "공식 투자 신호가 아닌 참고 점수입니다.",
    historyDisclaimer: hasCoreHistory
      ? "연구 패널 기반 과거 관측 시계열 · 미보정 · 참고용 · 검증된 역사적 신용위험 점수로 해석하지 마세요."
      : null,
    checklistGuide:
      "관측 확인된 항목, 참고 신호, 미확인 항목을 구분해 보여줍니다. 데이터가 없으면 자동으로 정상·위험으로 확정하지 않습니다.",
    diagramSteps,
    checklist,
    indicators: buildDetailIndicators(integrated),
    govReference: buildGovReferenceView(gov),
    integrationReadiness: buildIntegrationReadinessView(integration),
    history: hasCoreHistory
      ? {
          CORE_R_CORE_FULL: {
            label: "CORE 위험 점수 전체 이력",
            path: coreHistoryPoints,
            note: hist?.comparability_warning || null,
          },
        }
      : null,
    historyMeta: hist
      ? {
          ready: hist.ready,
          series_n: hist.quality?.series_n ?? 0,
          r_core_n: hist.quality?.r_core_n ?? 0,
          partial_n: hist.quality?.partial_n ?? 0,
          tip_as_of: hist.tip_point?.as_of || hist.tip?.as_of || null,
          tip_r_core: hist.tip_point?.R_core ?? hist.tip?.R_core ?? null,
          comparability_warning: hist.comparability_warning || null,
        }
      : null,
    cciPath: [],
    liquidityGuide: liq?.interpretation_guide || null,
    insight: buildInvestorInsight(integrated),
    insightRaw: integrated.insight,
    integrated,
    raw: integrated,
  }
}

/** Legacy CCI-only path (155). Kept for regression tests. */
export function buildCreditCycleOverviewModel(model) {
  if (!model) {
    return { ready: false, tabs: TABS, loading: true }
  }

  const regimeId = model.regime?.id || model.regime?.label || null
  const regimeKo = (regimeId && REGIME_SHORT_KO[regimeId]) || regimeId || "미확정"
  const guide = REGIME_GUIDE.find((g) => g.id === regimeId) || null
  const diagramSteps = CREDIT_CYCLE_DIAGRAM_STEPS.map((step) => ({
    ...step,
    active: regimeId ? step.regimes.includes(regimeId) : false,
  }))
  const activeStep = diagramSteps.find((s) => s.active) || null

  const staleRows = (model.indicators || []).filter(
    (r) => !r.licenseRestricted && String(r.quality).toUpperCase() === "STALE",
  )

  const gaugeBase = buildCreditPositionGaugeModel({
    cci: model.cci,
    cciDisplay: model.cci == null ? "—" : String(model.cci),
    regime: regimeId,
    asOf: model.asOf,
    hold: model.hold,
    pitLabel: model.pitLabel,
    statusLabel: model.statusLabel,
    staleNames: staleRows.map((r) => r.label || r.id),
    testSeedOnly: model.testSeedOnly,
  })

  const byId = new Map((model.indicators || []).map((r) => [r.id, r]))
  const summary = OVERVIEW_SUMMARY_IDS.map((spec) => {
    const row = byId.get(spec.id) || null
    return { ...spec, ...formatLegacySummary(row) }
  })

  return {
    ready: true,
    loading: false,
    engine: "CCI_LEGACY",
    tabs: TABS,
    asOf: model.asOf || null,
    feedBadge: resolveLegacyFeedBadge(model),
    pitLabel: model.pitLabel || null,
    statusLabel: model.statusLabel || null,
    coveragePct: model.coveragePct ?? null,
    hold: Boolean(model.hold),
    testSeedOnly: Boolean(model.testSeedOnly),
    stagingNote: model.stagingApiNote || null,
    gauge: gaugeBase,
    regime: {
      id: regimeId,
      labelKo: regimeKo,
      tone: activeStep?.tone || "muted",
      meaning: guide?.meaning || "국면 판정을 확정할 데이터가 부족합니다.",
      investorCheck: guide?.investorCheck || null,
    },
    summary,
    tableRows: summary.map((s) => ({
      id: s.id,
      label: s.label,
      value: s.valueText,
      delta: s.deltaText,
      deltaTone: s.deltaTone,
      risk: s.riskLabel,
      riskTone: s.riskTone,
    })),
    chartPoints: (model.cciPath || [])
      .filter((p) => p?.cci != null)
      .map((p) => ({ asOf: String(p.asOf).slice(0, 10), cci: Number(p.cci) })),
    chartLegend: [
      { id: "cci", label: "CCI (License-safe)", state: "connected" },
      { id: "hy", label: "HY Spread", state: "license" },
      { id: "bbb", label: "BBB Spread", state: "license" },
      { id: "term", label: "장단기 금리차", state: "unwired" },
    ],
    diagramSteps,
    checklist: (model.checklist || []).slice(0, 6),
    indicators: model.indicators || [],
    history: model.history || null,
    cciPath: model.cciPath || [],
    raw: model,
  }
}

function buildCoreGauge(core, uncalibrated) {
  const score =
    core?.R_core != null && Number.isFinite(Number(core.R_core)) ? Number(core.R_core) : null
  if (score == null) {
    return {
      axis: "core",
      ready: false,
      loading: false,
      emptyLabel: "CORE 점수 대기",
      emptyHint: "검증된 R_core가 없어 게이지를 확정하지 않습니다.",
      score: null,
      scoreDisplay: "—",
      unit: "R_core",
      deg: null,
      stageLabel: null,
      asOf: core?.as_of || null,
      bands: [],
      footnotes: [],
    }
  }
  const deg = scoreToGaugeDeg(score)
  return {
    axis: "core",
    ready: deg != null,
    loading: false,
    score,
    scoreDisplay: String(score),
    unit: " / 100",
    deg,
    stageLabel: uncalibrated ? "미보정 · 참고" : "참고",
    stageColor: "#a78bfa",
    stageBlurb: null,
    asOf: core?.as_of || null,
    bands: [
      { id: "low", min: 0, max: 19, label: "낮음", color: "#22c55e" },
      { id: "below_avg", min: 20, max: 39, label: "평균↓", color: "#84cc16" },
      { id: "watch", min: 40, max: 59, label: "주시", color: "#eab308" },
      { id: "elevated", min: 60, max: 79, label: "상승", color: "#f97316" },
      { id: "extreme", min: 80, max: 100, label: "극단", color: "#ef4444" },
    ],
    footnotes: uncalibrated
      ? [
          "미보정 · 참고용 연구 점수",
          "공식 투자 위험 점수·매수/매도 신호·국면 확정값 아님",
        ]
      : ["참고 지표"],
  }
}

function buildDomainRegimeCard(integrated) {
  const d = integrated.domains || {}
  const ds = investorDomainStatus(d.DS?.score)
  const dq = investorDomainStatus(d.DQ?.score)
  const dr = investorDomainStatus(d.DR?.score)
  const weakest = integrated.weakest_domain
  const conflictNote = buildInvestorConflictNote(integrated.core_risk?.conflict_flags)
  const liqStatus =
    integrated.liquidity_environment?.D_liquidity?.status === "INSUFFICIENT_DATA"
      ? "유동성: 판단 보류"
      : "유동성: 별도 참고 (신용점수와 합산하지 않음)"

  const title = weakest
    ? weakest.score >= 70
      ? `신용위험 취약 영역: ${weakest.label}`
      : `주시 영역: ${weakest.label}`
    : "신용 여건 요약"

  return {
    id: "core_domains",
    labelKo: title,
    tone:
      weakest?.score >= 70 ? "red" : weakest?.score >= 45 ? "yellow" : "green",
    meaning: [
      `신용 공급: ${ds.label}`,
      `대출 규모: ${dq.label}`,
      `실제 부실: ${dr.label}`,
      liqStatus,
    ].join(" · "),
    investorCheck: conflictNote || "단일 영역만으로 전체 국면을 단정하지 않습니다.",
  }
}

function buildIntegratedSummary(integrated) {
  const core = integrated.core_risk
  const liq = integrated.liquidity_environment
  const weakest = integrated.weakest_domain
  const easing = integrated.easing_domain
  const uncalibrated = core?.calibration_status === "NOT_CALIBRATED" || !core?.risk_grade
  const rows = [
    {
      id: "weakest",
      label: "가장 취약한 영역",
      tone: weakest?.score >= 70 ? "warn" : "neutral",
      status: weakest?.label || "—",
      detail: weakest ? `위험 점수 ${weakest.score}` : "데이터 부족",
      mark: weakest?.score >= 70 ? "!" : "•",
      available: Boolean(weakest),
      valueText: weakest ? String(weakest.score) : "—",
      deltaText: "—",
      deltaTone: "",
      riskLabel: investorDomainStatus(weakest?.score).label,
      riskTone: "muted",
    },
    {
      id: "easing",
      label: "상대적으로 완화된 영역",
      tone: "good",
      status: easing?.label || "—",
      detail: easing ? `위험 점수 ${easing.score}` : "데이터 부족",
      mark: "✓",
      available: Boolean(easing),
      valueText: easing ? String(easing.score) : "—",
      deltaText: "—",
      deltaTone: "",
      riskLabel: investorDomainStatus(easing?.score).label,
      riskTone: "green",
    },
    {
      id: "sofr",
      label: "SOFR 변화",
      tone: "neutral",
      status: liq?.sofr?.latest != null ? `${liq.sofr.latest}%` : "데이터 부족",
      detail: liq?.sofr?.guide?.observed || liq?.sofr?.interpretation || "—",
      mark: "•",
      available: liq?.sofr?.latest != null,
      valueText: liq?.sofr?.latest != null ? String(liq.sofr.latest) : "—",
      deltaText:
        liq?.sofr?.delta_approx_5d != null
          ? `${liq.sofr.delta_approx_5d > 0 ? "+" : ""}${liq.sofr.delta_approx_5d.toFixed(2)}`
          : "—",
      deltaTone: "",
      riskLabel: "단기 자금시장",
      riskTone: "muted",
    },
    {
      id: "on_rrp",
      label: "ON RRP 변화",
      tone: "neutral",
      status:
        liq?.on_rrp?.latest_billions != null
          ? `${liq.on_rrp.latest_billions.toFixed(2)}B`
          : "데이터 부족",
      detail: liq?.on_rrp?.guide?.observed || liq?.on_rrp?.interpretation || "—",
      mark: "•",
      available: liq?.on_rrp?.latest != null,
      valueText:
        liq?.on_rrp?.latest_billions != null
          ? `${liq.on_rrp.latest_billions.toFixed(2)}B`
          : "—",
      deltaText:
        liq?.on_rrp?.delta_pct_approx_5obs != null
          ? `${liq.on_rrp.delta_pct_approx_5obs.toFixed(1)}%`
          : "—",
      deltaTone: "",
      riskLabel: "유동성 참고",
      riskTone: "muted",
    },
    {
      id: "quality",
      label: "데이터 주의",
      tone: uncalibrated ? "warn" : "neutral",
      status: uncalibrated ? "참고용 점수" : "확인됨",
      detail: uncalibrated
        ? "확정 등급·매매 신호로 쓰지 마세요"
        : "관측 시점이 지표마다 다를 수 있습니다",
      mark: "!",
      available: true,
      valueText: "주의",
      deltaText: "—",
      deltaTone: "",
      riskLabel: "한계",
      riskTone: "orange",
    },
    {
      id: "liquidity_sep",
      label: "유동성 해석",
      tone: "good",
      status: "별도 참고",
      detail: "단기 유동성은 신용위험 점수와 합산하지 않습니다",
      mark: "✓",
      available: true,
      valueText: "분리",
      deltaText: "—",
      deltaTone: "",
      riskLabel: "합산 없음",
      riskTone: "green",
    },
  ]
  return rows
}

function buildDomainTableRows(integrated) {
  const d = integrated.domains || {}
  const liq = integrated.liquidity_environment
  const ds = investorDomainStatus(d.DS?.score)
  const dq = investorDomainStatus(d.DQ?.score)
  const dr = investorDomainStatus(d.DR?.score)
  return [
    {
      id: "DS",
      label: "신용 공급",
      value: fmtScore(d.DS?.score),
      delta: "대출 기준·수요",
      deltaTone: "",
      risk: ds.label,
      riskTone: toneFromInvestor(ds.tone),
    },
    {
      id: "DQ",
      label: "대출 규모",
      value: fmtScore(d.DQ?.score),
      delta: "잔액·전년비",
      deltaTone: "",
      risk: dq.label,
      riskTone: toneFromInvestor(dq.tone),
    },
    {
      id: "DR",
      label: "실제 부실",
      value: fmtScore(d.DR?.score),
      delta: "연체·상각",
      deltaTone: "",
      risk: dr.label,
      riskTone: toneFromInvestor(dr.tone),
    },
    {
      id: "LIQ",
      label: "유동성 환경",
      value:
        liq?.sofr?.latest != null
          ? `SOFR ${liq.sofr.latest}%`
          : "판단 보류",
      delta:
        liq?.on_rrp?.latest_billions != null
          ? `ON RRP ${liq.on_rrp.latest_billions.toFixed(2)}B`
          : "—",
      deltaTone: "",
      risk: "별도 참고",
      riskTone: "muted",
    },
  ]
}

function buildSofrChartPoints(liq) {
  const series = liq?.sofr?.series || []
  return series
    .filter((p) => p?.date && Number.isFinite(p.value))
    .map((p) => ({ asOf: p.date, cci: p.value }))
}

function formatBoardObservationDisplay(feature) {
  const v = feature?.observation_value
  if (v == null || !Number.isFinite(Number(v))) return null
  const n = Number(v)
  const id = feature?.id || ""
  if (/DELINQUENCY|CHARGEOFF|YOY/.test(id)) return `${n.toFixed(2)}%`
  if (/H8_CI_LOANS_SA/.test(id)) return `${n.toFixed(4)}` // WoW growth ratio/proxy
  // SLOOS net percentages
  return `${n.toFixed(1)}`
}

function buildDetailIndicators(integrated) {
  const out = []
  const liq = integrated.liquidity_environment
  const hist = integrated.core_domain_history
  const prevFeat = hist?.previous_point?.feature_scores || null
  const prevAsOf = hist?.previous_point?.as_of || null

  for (const domain of Object.values(integrated.domains || {})) {
    for (const f of domain.features || []) {
      const short = FEATURE_SHORT_KEY[f.id]
      const prevScore =
        short && prevFeat && prevFeat[short] != null ? Number(prevFeat[short]) : null
      const direction = scoreDirection(f.score, prevScore)
      const copy = interpretFeatureForInvestor(f.id, f.score)
      const obsDisplay = formatBoardObservationDisplay(f)
      const valueKind =
        obsDisplay != null
          ? "BOARD_OBSERVATION"
          : f.score != null
            ? "RISK_SCORE_ONLY"
            : "MISSING"
      out.push({
        id: f.id,
        label: FEATURE_INVESTOR_META[f.id]?.title || f.label,
        // 현재값 = Board 실관측. 위험점수는 별도 필드(riskScore).
        valueDisplay:
          obsDisplay != null
            ? obsDisplay
            : f.score != null
              ? `위험 ${f.score}`
              : "—",
        valueKind,
        observationValue: f.observation_value ?? null,
        previousValue: prevScore != null ? String(prevScore) : null,
        previousAsOf: prevScore != null ? prevAsOf : null,
        changeLabel: direction.label,
        changeDetail: direction.detail,
        riskScore: f.score,
        statusLabel: f.status,
        quality: f.quality_status || f.quality || "NON_STRICT_PIT",
        qualityStatus: f.quality_status || "NON_STRICT_PIT",
        calibrationStatus: f.calibration_status || "NOT_CALIBRATED",
        freshnessStatus: f.freshness || null,
        observationDate: f.observation_date || integrated.core_risk?.as_of || null,
        retrievalDate: f.retrieval_date || integrated.core_risk?.retrieval_date || null,
        releaseDate: f.publication_date ?? f.release_date ?? null,
        source: f.source || "Federal Reserve Board (DDP/HTML)",
        rightsStatus: f.rights_status || "RIGHTS_CONDITIONAL",
        easyExplain: copy.easy,
        interpretation: copy.meaning,
        limits: [
          copy.limit,
          "위험 점수는 미보정 Rolling Percentile 참고값입니다.",
          "NON_STRICT_PIT · NOT_CALIBRATED · RIGHTS_CONDITIONAL",
          "결측을 0으로 대체하지 않음",
        ],
        licenseRestricted: false,
        domain: domain.id,
      })
    }
  }

  const sofrGuide = liq?.sofr?.guide || liq?.interpretation_guide?.sofr
  const rrpGuide = liq?.on_rrp?.guide || liq?.interpretation_guide?.on_rrp
  const sofrSeries = liq?.sofr?.series || []
  const sofrPrev =
    sofrSeries.length >= 6 ? sofrSeries[sofrSeries.length - 6] : sofrSeries[0] || null
  const rrpSeries = liq?.on_rrp?.series || []
  const rrpPrev =
    rrpSeries.length >= 6 ? rrpSeries[rrpSeries.length - 6] : rrpSeries[0] || null

  out.push({
    id: "SOFR",
    label: "SOFR (단기 자금조달 금리)",
    valueDisplay: liq?.sofr?.latest != null ? `${liq.sofr.latest}%` : "—",
    previousValue: sofrPrev?.value != null ? `${sofrPrev.value}%` : null,
    previousAsOf: sofrPrev?.date || null,
    changeLabel: liq?.sofr?.guide?.observed || liq?.sofr?.interpretation || "—",
    changeDetail: "단기 변화는 신용위험 자동 상승이 아닙니다.",
    riskScore: null,
    statusLabel: liq?.sofr?.status || "NO_DATA",
    quality: liq?.freshness || "—",
    freshnessStatus: liq?.freshness || null,
    observationDate: liq?.sofr?.observation_date || liq?.sofr?.as_of || null,
    retrievalDate: liq?.sofr?.retrieval_date || liq?.retrieval_date || null,
    releaseDate: null,
    source: "NY Fed Markets API",
    rightsStatus: liq?.sofr?.rights_status || "RIGHTS_CONDITIONAL",
    easyExplain: sofrGuide?.means || "단기 자금 조달 금리 환경",
    interpretation: sofrGuide?.observed || liq?.sofr?.interpretation || "—",
    limits: sofrGuide
      ? [sofrGuide.cannot_alone, ...(sofrGuide.next_check || []).map((x) => `다음: ${x}`)]
      : ["SOFR 단독으로 신용위험 단정 금지"],
    licenseRestricted: false,
    domain: "LIQ",
  })
  out.push({
    id: "ON_RRP",
    label: "ON RRP (연준 역레포 잔액)",
    valueDisplay:
      liq?.on_rrp?.latest_billions != null
        ? `${liq.on_rrp.latest_billions.toFixed(2)}B`
        : "—",
    previousValue:
      rrpPrev?.value != null ? `${(rrpPrev.value / 1e9).toFixed(2)}B` : null,
    previousAsOf: rrpPrev?.date || null,
    changeLabel: liq?.on_rrp?.guide?.observed || liq?.on_rrp?.interpretation || "—",
    changeDetail: "잔액 감소만으로 유동성 악화로 단정하지 않습니다.",
    riskScore: null,
    statusLabel: liq?.on_rrp?.status || "NO_DATA",
    quality: liq?.freshness || "—",
    freshnessStatus: liq?.freshness || null,
    observationDate: liq?.on_rrp?.observation_date || liq?.on_rrp?.as_of || null,
    retrievalDate: liq?.on_rrp?.retrieval_date || liq?.retrieval_date || null,
    releaseDate: null,
    source: "NY Fed Reverse Repo Operations",
    rightsStatus: liq?.on_rrp?.rights_status || "RIGHTS_CONDITIONAL",
    easyExplain: rrpGuide?.means || "연준 ON RRP take-up",
    interpretation: rrpGuide?.observed || liq?.on_rrp?.interpretation || "—",
    limits: rrpGuide
      ? [rrpGuide.cannot_alone, ...(rrpGuide.next_check || []).map((x) => `다음: ${x}`)]
      : ["rrp_decline_alone_does_not_raise_risk"],
    licenseRestricted: false,
    domain: "LIQ",
  })
  return out
}

function buildTechnicalNote(integrated) {
  const parts = []
  if (integrated.core_risk?.calibration_status === "NOT_CALIBRATED") {
    parts.push("calibration=NOT_CALIBRATED")
  }
  if (integrated.core_risk?.pit_class) parts.push(integrated.core_risk.pit_class)
  if (integrated.liquidity_environment?.rights?.sofr === "RIGHTS_CONDITIONAL") {
    parts.push("SOFR/ON RRP RIGHTS_CONDITIONAL")
  }
  parts.push("λ=0 · D_liquidity ∉ R_core · CCI≠CORE")
  return parts.join(" · ")
}

function buildInvestorInsight(integrated) {
  const base = integrated.insight || {}
  const conflict = buildInvestorConflictNote(integrated.core_risk?.conflict_flags)
  const weakest = integrated.weakest_domain
  const easing = integrated.easing_domain
  return {
    ...base,
    core_level:
      integrated.core_risk?.R_core != null
        ? `현재 신용위험 점수 ${integrated.core_risk.R_core}/100 (참고용)`
        : base.core_level,
    weakest_domain: weakest
      ? `${weakest.label} · ${investorDomainStatus(weakest.score).label} (${weakest.score})`
      : base.weakest_domain,
    easing_domain: easing
      ? `${easing.label} · ${investorDomainStatus(easing.score).label} (${easing.score})`
      : base.easing_domain,
    supply_quantity:
      integrated.domains?.DS?.score != null && integrated.domains?.DQ?.score != null
        ? `신용 공급 ${integrated.domains.DS.score} · 대출 규모 ${integrated.domains.DQ.score}`
        : base.supply_quantity,
    realized:
      integrated.domains?.DR?.score != null
        ? `실제 부실 ${integrated.domains.DR.score}`
        : base.realized,
    liquidity:
      integrated.liquidity_environment?.sofr?.latest != null
        ? `SOFR ${integrated.liquidity_environment.sofr.latest}% · ON RRP ${
            integrated.liquidity_environment.on_rrp?.latest_billions != null
              ? `${integrated.liquidity_environment.on_rrp.latest_billions.toFixed(2)}B`
              : "—"
          } (별도 참고)`
        : base.liquidity,
    conflict_plain: conflict,
    limits: [
      integrated.core_risk?.calibration_status === "NOT_CALIBRATED"
        ? "미보정 점수로 확정 등급·매매 신호를 만들지 않습니다."
        : null,
      "단기 유동성(SOFR·ON RRP)은 신용점수와 합산하지 않습니다.",
      "관측 시점이 지표마다 다를 수 있습니다.",
      "과거 점수는 현재와 산출 조건이 다를 수 있어 직접 비교에 주의가 필요합니다.",
    ].filter(Boolean),
    next_watch: [
      weakest ? `${weakest.label} 재확인` : null,
      "C&I 연체·상각 추이",
      "SOFR·ON RRP 동행 여부",
    ].filter(Boolean),
  }
}

function toneFromInvestor(tone) {
  if (tone === "red") return "red"
  if (tone === "yellow") return "orange"
  if (tone === "green") return "green"
  return "muted"
}

function resolveCoreFeedBadge(core, transport) {
  if (!core) return "CORE 미연결"
  if (core.feed_status === "VERIFIED_PRODUCT_FEED") {
    return transport === "api_core_latest" ? "CORE API · Board" : "CORE Snapshot · Board"
  }
  return core.feed_status || "CORE"
}

function resolveLegacyFeedBadge(model) {
  if (model.feedStatus === UI_FEED_STATUS.LICENSE_SAFE_LOCAL) return "License-safe · NON_PIT"
  if (model.feedStatus === UI_FEED_STATUS.STAGING_API) return "Staging API"
  return model.feedStatus || "—"
}

function coveragePct(core) {
  const cov = core?.coverage
  if (cov?.status === "OK" || cov?.domains) {
    const d = cov.domains || {}
    const n = [d.supply, d.quantity, d.realized].filter(Boolean).length
    return Math.round((n / 3) * 100)
  }
  if (core?.confidence?.coverage_domains != null) {
    return Math.round((Number(core.confidence.coverage_domains) / 3) * 100)
  }
  return null
}

function coverageLabel(core) {
  const cov = core?.coverage
  if (cov?.status === "OK" || cov?.domains) {
    const d = cov.domains || {}
    const n = [d.supply, d.quantity, d.realized].filter(Boolean).length
    return `영역 확보: ${n}/3`
  }
  if (core?.confidence?.coverage_domains != null) {
    const n = Number(core.confidence.coverage_domains)
    if (Number.isFinite(n)) return `영역 확보: ${n}/3`
  }
  return "영역 확보: —"
}

function checklistUiGroupLabel(state) {
  if (state === "FLAGGED" || state === "CLEAR" || state === "WATCH") {
    return "참고 신호"
  }
  if (state === "INSUFFICIENT_DATA" || state === "UNAVAILABLE" || state === "MISSING") {
    return "미확인 항목"
  }
  return "관측 확인"
}

function mapCoreToDiagramActive(rCore, stepId) {
  if (rCore == null || !Number.isFinite(Number(rCore))) return false
  const s = Number(rCore)
  if (s < 40) return stepId === "expansion" || stepId === "normal"
  if (s < 60) return stepId === "warning"
  return stepId === "stress"
}

function formatLegacySummary(row) {
  if (!row) {
    return {
      available: false,
      licenseRestricted: false,
      tone: "muted",
      status: "데이터 없음",
      valueText: "—",
      deltaText: "—",
      deltaTone: "",
      riskLabel: "—",
      riskTone: "muted",
      mark: "○",
      detail: "엔진 미연결",
    }
  }
  if (row.licenseRestricted) {
    return {
      available: false,
      licenseRestricted: true,
      tone: "muted",
      status: "비공개",
      valueText: "비공개",
      deltaText: "—",
      deltaTone: "",
      riskLabel: "제한",
      riskTone: "muted",
      mark: "○",
      detail: "라이선스 제한",
    }
  }
  const level = creditRiskLevelLabel(row.riskScore)
  return {
    available: true,
    licenseRestricted: false,
    tone: level?.tone === "green" ? "good" : level?.tone === "red" ? "warn" : "neutral",
    status: level?.label || row.statusLabel || "관찰",
    valueText: row.valueDisplay != null ? String(row.valueDisplay) : "—",
    deltaText: row.valueDelta != null ? String(row.valueDelta) : "—",
    deltaTone: "",
    riskLabel: level?.label || "—",
    riskTone: level?.tone || "muted",
    mark: "•",
    detail: String(row.valueDisplay ?? "—"),
  }
}

function fmtScore(v) {
  if (v == null || !Number.isFinite(Number(v))) return "—"
  return String(v)
}

function toneFromStatus(status) {
  if (status === "ELEVATED") return "red"
  if (status === "WATCH") return "yellow"
  if (status === "CONTAINED") return "green"
  return "muted"
}


function buildGovReferenceView(gov) {
  if (!gov || !gov.ready) {
    return {
      ready: false,
      into_r_core: false,
      connected: gov?.connected || { fdic: false, treasury: false, sec: false },
      rows: [],
      notes: ["정부 공개 참고 데이터 미연결"],
    }
  }
  const rows = (gov.indicators || []).map((row) => ({
    id: row.id,
    label: row.label,
    provider: row.provider,
    domainRole: row.domain_role,
    valueDisplay: formatGovObservationDisplay(row),
    observationValue: row.observation_value,
    riskScore: null,
    observationDate: row.observation_date,
    publicationDate: row.publication_date,
    retrievalDate: row.retrieved_at ? String(row.retrieved_at).slice(0, 10) : null,
    source: row.source,
    qualityStatus: row.quality_status || "NON_STRICT_PIT",
    calibrationStatus: row.calibration_status || "NOT_CALIBRATED",
    rightsStatus: row.rights_status || "RIGHTS_CONDITIONAL",
    statusLabel: row.status || "—",
    note: row.note,
    intoRcore: false,
    ticker: row.ticker || null,
  }))
  return {
    ready: true,
    into_r_core: false,
    feed_status: gov.feed_status,
    connected: gov.connected,
    providers: gov.providers,
    domain_mapping: gov.domain_mapping,
    rows,
    notes: gov.notes || [],
  }
}


function buildIntegrationReadinessView(integration) {
  const r = integration?.readiness || null
  if (!r) {
    return {
      ready: false,
      verdict: "UNKNOWN",
      verdict_ko: "통합·보정 준비도 미산출",
      gates: [],
      tip: null,
      catalog: null,
    }
  }
  const ready = r.readiness || {}
  return {
    ready: true,
    verdict: r.verdict,
    verdict_ko: r.verdict_ko,
    tip: r.tip,
    history: r.history,
    reference_layers: r.reference_layers,
    readiness: ready,
    gates: Array.isArray(r.gates) ? r.gates : [],
    missing_for_calibration_start: r.missing_for_calibration_start || [],
    missing_for_product_promotion: r.missing_for_product_promotion || [],
    next_implementation: r.next_implementation || [],
    catalog: integration.catalog || null,
    scores_unchanged: r.scores_unchanged !== false,
  }
}

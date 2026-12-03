import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { loadCreditCycleUiModel, UI_FEED_STATUS } from "../../credit-cycle/creditCycleBridge.js"
import {
  ANALYSIS_LENSES,
  CREDIT_CYCLE_DIAGRAM_STEPS,
  HISTORY_COMPARE_COPY,
  INDICATOR_DETAIL_COPY,
  REGIME_GUIDE,
  REGIME_SHORT_KO,
  STRATEGY_FRAMES,
  STRATEGY_LINK_INTRO,
  TABS,
  buildIndicatorAnalysis,
  buildSummaryAnalysis,
  creditRiskLevelLabel,
  summarizeCciPath,
} from "../../credit-cycle/creditCycleContent.js"
import { buildCreditPositionGaugeModel } from "../../content/ydsPositionGaugeModel.js"
import YdsPositionGauge from "../home/YdsPositionGauge.jsx"

function fmt(n, suffix = "") {
  if (n == null || !Number.isFinite(Number(n))) return "—"
  return `${n}${suffix}`
}

function deltaClass(d) {
  if (d == null) return ""
  if (d > 0) return "yds-cc__delta--up"
  if (d < 0) return "yds-cc__delta--down"
  return ""
}

function qualityTone(q) {
  const u = String(q || "").toUpperCase()
  if (u === "STALE") return "stale"
  if (u === "DELAYED") return "delayed"
  if (u === "MISSING" || u === "INVALID" || u === "VINTAGE_UNAVAILABLE") return "missing"
  if (u === "LICENSE_RESTRICTED") return "license_restricted"
  if (u === "VALID") return "valid"
  return "na"
}

function indicatorRowClass(row) {
  const u = String(row?.freshnessStatus || row?.quality || "").toUpperCase()
  if (u === "STALE") return "yds-cc__row--stale"
  if (u === "DELAYED") return "yds-cc__row--delayed"
  if (u === "MISSING" || u === "INVALID" || u === "VINTAGE_UNAVAILABLE") return "yds-cc__row--missing"
  return undefined
}

function DataCompletenessPanel({ model }) {
  const dc = model?.dataCompleteness
  if (!dc) return null
  const collection = model.collectionHealth
  const lines = []
  if (dc.staleCount > 0) {
    lines.push(`STALE ${dc.staleCount}: ${dc.staleIndicators.join(", ")}`)
  }
  if (dc.delayedCount > 0) {
    lines.push(`DELAYED ${dc.delayedCount}: ${dc.delayedIndicators.join(", ")}`)
  }
  if (dc.missingCount > 0) {
    lines.push(`MISSING ${dc.missingCount}: ${dc.missingIndicators.join(", ")}`)
  }
  if (!lines.length) {
    lines.push("license_safe 5개 지표 품질 이상 없음 (VALID)")
  }
  return (
    <section className="yds-cc__trust" aria-label="데이터 완전성">
      <div className="yds-cc__panel-head">
        <h2>데이터 완전성</h2>
        <p className="yds-cc__hint">license_safe 5개 기준 · CCI 계산과 분리된 표시 정보</p>
      </div>
      <dl className="yds-cc__kv yds-cc__kv--compact">
        <div>
          <dt>STALE</dt>
          <dd>{dc.staleCount}</dd>
        </div>
        <div>
          <dt>DELAYED</dt>
          <dd>{dc.delayedCount}</dd>
        </div>
        <div>
          <dt>MISSING</dt>
          <dd>{dc.missingCount}</dd>
        </div>
        <div>
          <dt>STALE 가중치 비중</dt>
          <dd>{fmt(formatScorePct(dc.staleWeightShare), "%")}</dd>
        </div>
        <div>
          <dt>일별 STALE</dt>
          <dd>{dc.dailyStale ? "있음" : "없음"}</dd>
        </div>
        <div>
          <dt>분기 STALE</dt>
          <dd>{dc.quarterlyStale ? "있음" : "없음"}</dd>
        </div>
      </dl>
      <ul className="yds-cc__trust-list">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {collection && (
        <dl className="yds-cc__kv yds-cc__kv--compact yds-cc__trust-collection">
          <div>
            <dt>수집 상태</dt>
            <dd>{collection.collectionStatus}</dd>
          </div>
          {collection.lastSuccessfulFetchAt && (
            <div>
              <dt>최근 성공 수집</dt>
              <dd>{String(collection.lastSuccessfulFetchAt).slice(0, 19)}</dd>
            </div>
          )}
          {collection.collectionError && (
            <div>
              <dt>수집 오류</dt>
              <dd>{collection.collectionError}</dd>
            </div>
          )}
        </dl>
      )}
    </section>
  )
}

function formatScorePct(share) {
  if (share == null || !Number.isFinite(Number(share))) return null
  return Number((Number(share) * 100).toFixed(1))
}

function AnalysisTriad({ analysis }) {
  if (!analysis) return null
  const blocks = [
    { id: "fact", label: ANALYSIS_LENSES[0].label, lines: analysis.facts },
    { id: "interpretation", label: ANALYSIS_LENSES[1].label, lines: analysis.interpretation },
    { id: "unknown", label: ANALYSIS_LENSES[2].label, lines: analysis.unknown },
  ]
  return (
    <div className="yds-cc__triad" aria-label="분석 구분">
      {blocks.map((b) => (
        <article key={b.id} className={`yds-cc__triad-card yds-cc__triad-card--${b.id}`}>
          <h3>{b.label}</h3>
          <ul>
            {(b.lines || []).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  )
}

export default function CreditCycleDashboard() {
  const [tab, setTab] = useState("overview")
  const [model, setModel] = useState(null)
  const [selectedIndicator, setSelectedIndicator] = useState("sloos")
  const [historyEpisode, setHistoryEpisode] = useState("STRESS_2022_23")
  const [loadError, setLoadError] = useState(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const dto = await loadCreditCycleUiModel()
        if (!cancelled) setModel(dto)
      } catch (e) {
        if (!cancelled) {
          setLoadError(e?.message || "load_failed")
          setModel(null)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const chartData = useMemo(() => {
    const hist = model?.history?.[historyEpisode]
    if (!hist?.path?.length) return []
    return hist.path.map((p) => ({
      asOf: p.asOf,
      cci: p.cci,
    }))
  }, [model, historyEpisode])

  const overviewChartData = useMemo(() => {
    if (model?.cciPath?.length) {
      return model.cciPath
        .filter((p) => p.cci != null)
        .map((p) => ({ asOf: p.asOf, cci: p.cci }))
    }
    const stress = model?.history?.STRESS_2022_23?.path
    if (stress?.length) {
      return stress.map((p) => ({ asOf: p.asOf, cci: p.cci }))
    }
    return []
  }, [model])

  if (!model) {
    return (
      <div className="yds-cc" role="status">
        <p className="yds-cc__loading">
          {loadError ? `불러오기 실패: ${loadError}` : "신용 사이클 데이터 로드 중…"}
        </p>
      </div>
    )
  }

  const feedBadge =
    model.feedStatus === UI_FEED_STATUS.LICENSE_SAFE_LOCAL
      ? model.stagingConnected && model.testSeedOnly
        ? "License-safe 로컬 · Staging(테스트 시드만)"
        : "License-safe 로컬 · NON_PIT"
      : model.feedStatus === UI_FEED_STATUS.LOCAL_CACHE
        ? model.stagingConnected && model.testSeedOnly
          ? "로컬 캐시 · Staging 연결(테스트 시드만)"
          : "로컬 캐시 관측"
        : model.feedStatus === UI_FEED_STATUS.STAGING_API
          ? model.testSeedOnly
            ? "Staging · 실제 스냅샷 미적재"
            : "Staging API · License-safe"
          : model.feedStatus === UI_FEED_STATUS.RESEARCH_SNAPSHOT
            ? "연구 PIT 스냅샷"
            : model.feedStatus === UI_FEED_STATUS.PREPARING
              ? "데이터 준비 중"
              : model.feedStatus

  return (
    <div className="yds-cc yds-cc--monitor">
      <header className="yds-cc__header yds-cc__header--hero">
        <div className="yds-cc__header-main">
          <span className="yds-cc__shield" aria-hidden>
            ◈
          </span>
          <div>
            <h1 className="yds-cc__title">
              신용 사이클 <span className="yds-cc__title-en">Credit Cycle</span>
            </h1>
            <p className="yds-cc__sub">
              신용 경색을 미리 감지하는 금융시장 신용 위험 모니터링
            </p>
          </div>
        </div>
        <div className="yds-cc__meta">
          <p className="yds-cc__meta-line yds-cc__meta-line--stamp">
            <span aria-hidden>⏱</span> 업데이트: <strong>{model.asOf || "—"}</strong>
            <em>(미국장 종가 기준)</em>
          </p>
          <span className="yds-cc__badge">{feedBadge}</span>
          <span className="yds-cc__badge yds-cc__badge--pit">{model.pitLabel || "—"}</span>
        </div>
      </header>

      {(model.stagingApiNote || model.testSeedOnly) && (
        <aside className="yds-cc__banner" role="status">
          <p>
            {model.stagingApiNote ||
              "Staging API 검증용 테스트 시드가 감지되었습니다. 시장 데이터로 표시하지 않습니다."}
          </p>
        </aside>
      )}

      <nav className="yds-cc__tabs" aria-label="신용 사이클 섹션">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`yds-cc__tab${tab === t.id ? " is-active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <Overview
          model={model}
          chartData={overviewChartData}
          onSelectIndicator={(id) => {
            setSelectedIndicator(id)
            setTab("indicators")
          }}
        />
      )}
      {tab === "indicators" && (
        <IndicatorDetail
          model={model}
          selectedId={selectedIndicator}
          onSelect={setSelectedIndicator}
        />
      )}
      {tab === "history" && (
        <HistoryCompare
          model={model}
          episode={historyEpisode}
          setEpisode={setHistoryEpisode}
          chartData={chartData}
          livePath={overviewChartData}
        />
      )}
      {tab === "strategy" && <StrategyBridge model={model} />}
    </div>
  )
}

const SUMMARY_METRIC_ORDER = [
  { id: "hy", label: "HY Spread" },
  { id: "bbb", label: "BBB Spread" },
  { id: "sloos", label: "SLOOS 대출태도" },
  { id: "term_spread", label: "장단기 금리차", synthetic: true },
  { id: "sofr", label: "SOFR 금리", synthetic: true },
  { id: "cre", label: "CRE/중소은행" },
]

const GAUGE_BAND_KO = {
  low: "안정",
  below_avg: "안정",
  watch: "경계",
  elevated: "주의",
  extreme: "위험",
}

function pickIndicator(model, id) {
  return (model?.indicators || []).find((row) => row.id === id) || null
}

function formatSummaryLine(row, synthetic) {
  if (synthetic || !row) {
    return {
      tone: "muted",
      status: "데이터 없음",
      detail: "엔진 미연결",
      text: "데이터 없음 · 엔진 미연결",
      mark: "○",
    }
  }
  if (row.licenseRestricted) {
    return {
      tone: "muted",
      status: "비공개",
      detail: "라이선스 제한",
      text: "비공개 · 라이선스 제한",
      mark: "○",
    }
  }
  const level = creditRiskLevelLabel(row.riskScore)
  const delta = row.valueDelta ?? row.delta
  const deltaText =
    delta == null || !Number.isFinite(Number(delta))
      ? "—"
      : `${Number(delta) > 0 ? "+" : ""}${delta}`
  const valueText =
    row.valueDisplay != null && row.valueDisplay !== ""
      ? String(row.valueDisplay)
      : row.riskScore != null
        ? `점수 ${row.riskScore}`
        : "—"
  const tone =
    level?.tone === "green"
      ? "good"
      : level?.tone === "red" || level?.tone === "orange"
        ? "warn"
        : "neutral"
  const status = level?.label || row.statusLabel || "관찰"
  return {
    tone,
    status,
    detail: `${valueText} · ${deltaText}`,
    text: `${status} · ${valueText}${deltaText === "—" ? "" : ` ${deltaText}`}`,
    mark: tone === "good" ? "✓" : tone === "warn" ? "!" : "•",
  }
}

/** ResponsiveContainer 폭 0 버그 회피 — ResizeObserver로 명시 폭 측정 */
function useElementWidth(minWidth = 1) {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const update = () => {
      const next = Math.floor(el.getBoundingClientRect().width)
      setWidth(next >= minWidth ? next : 0)
    }
    update()
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null
    ro?.observe(el)
    window.addEventListener("resize", update)
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [minWidth])
  return [ref, width]
}

function CciTrendChart({ data }) {
  const [wrapRef, width] = useElementWidth(40)
  const points = useMemo(
    () =>
      (data || [])
        .filter((p) => p && p.cci != null && Number.isFinite(Number(p.cci)))
        .map((p) => ({
          asOf: String(p.asOf || "").slice(0, 10),
          cci: Number(p.cci),
        }))
        .filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.asOf)),
    [data],
  )

  if (!points.length) {
    return (
      <div className="yds-cc__empty yds-cc__empty--chart" role="status">
        <p>시계열 데이터 미연결</p>
        <span>CCI path가 준비되면 여기에 표시합니다. HY·BBB 원시 시계열은 라이선스 제한으로 그리지 않습니다.</span>
      </div>
    )
  }

  const height = 300

  return (
    <div className="yds-cc__chart" ref={wrapRef}>
      {width > 0 ? (
        <AreaChart
          width={width}
          height={height}
          data={points}
          margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
        >
          <defs>
            <linearGradient id="ydsCcCciFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a855f7" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#a855f7" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(148,163,184,0.14)" vertical={false} />
          <XAxis
            dataKey="asOf"
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            minTickGap={36}
            tickFormatter={(v) => String(v).slice(0, 7)}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            width={36}
            label={{
              value: "CCI",
              angle: -90,
              position: "insideLeft",
              fill: "#64748b",
              fontSize: 10,
            }}
          />
          <Tooltip
            contentStyle={{
              background: "#12162a",
              border: "1px solid rgba(148,163,184,0.25)",
              borderRadius: 8,
            }}
            formatter={(value) => [`${value}`, "CCI"]}
            labelFormatter={(label) => `기준 ${label}`}
          />
          <Area
            type="monotone"
            dataKey="cci"
            name="CCI"
            stroke="#c084fc"
            strokeWidth={2.5}
            fill="url(#ydsCcCciFill)"
            dot={false}
            isAnimationActive={false}
            connectNulls={false}
          />
        </AreaChart>
      ) : (
        <div className="yds-cc__chart-pending" aria-hidden>
          차트 영역 준비 중…
        </div>
      )}
      <p className="yds-cc__chart-unit">단위: CCI 0–100 · License-safe 경로</p>
    </div>
  )
}

function Overview({ model, chartData, onSelectIndicator }) {
  const staleRows = useMemo(
    () =>
      (model.indicators || []).filter(
        (r) => !r.licenseRestricted && String(r.quality).toUpperCase() === "STALE",
      ),
    [model.indicators],
  )
  const regimeId = model.regime?.id || model.regime?.label || null
  const regimeKo = (regimeId && REGIME_SHORT_KO[regimeId]) || regimeId || "미확정"
  const guide = REGIME_GUIDE.find((g) => g.id === regimeId) || null

  const gaugeModel = useMemo(() => {
    const staleNames = staleRows.map((r) => r.label || r.id)
    const base = buildCreditPositionGaugeModel({
      cci: model.cci,
      cciDisplay: model.cci == null ? "—" : String(model.cci),
      regime: regimeId,
      asOf: model.asOf,
      hold: model.hold,
      pitLabel: model.pitLabel,
      statusLabel: model.statusLabel,
      staleNames,
      testSeedOnly: model.testSeedOnly,
    })
    if (!base.ready) return base
    const bandId = base.bands?.find((b) => model.cci >= b.min && model.cci <= b.max)?.id
    return {
      ...base,
      unit: " / 100",
      stageLabel: GAUGE_BAND_KO[bandId] || base.stageLabel || "확인",
      stageBlurb: null,
      footnotes: [],
    }
  }, [model, regimeId, staleRows])

  const diagramSteps = useMemo(() => {
    return CREDIT_CYCLE_DIAGRAM_STEPS.map((step) => ({
      ...step,
      active: regimeId ? step.regimes.includes(regimeId) : false,
    }))
  }, [regimeId])

  const activeStep = diagramSteps.find((s) => s.active)

  const summaryMetrics = SUMMARY_METRIC_ORDER.map((spec) => {
    const row = spec.synthetic ? null : pickIndicator(model, spec.id)
    return { ...spec, row, line: formatSummaryLine(row, spec.synthetic) }
  })

  return (
    <>
      <section className="yds-cc__hero-row" aria-label="핵심 대시보드">
        <article className="yds-cc__dash-card yds-cc__dash-card--gauge">
          <h2>
            신용 사이클 위험 지수 <span className="yds-cc__info" title="License-safe CCI · 매수 신호 아님">ⓘ</span>
          </h2>
          <div className="yds-cc__gauge-wrap">
            <YdsPositionGauge model={gaugeModel} title="" size="panel" />
          </div>
          <p className="yds-cc__gauge-note">
            CCI는 매수·매도 신호가 아닙니다 · Panic과 합산하지 않음 · {model.pitLabel || "—"}
          </p>
        </article>

        <article className="yds-cc__dash-card yds-cc__dash-card--regime">
          <h2>신용 사이클 국면</h2>
          <p className={`yds-cc__regime-line is-${activeStep?.tone || "muted"}`}>
            <span className="yds-cc__regime-dot" aria-hidden />
            <strong>
              {regimeKo}
              {regimeId ? ` (${regimeId === "Expansion" ? "Expanding" : regimeId})` : ""}
            </strong>
          </p>
          <p className="yds-cc__body yds-cc__body--regime">
            {guide?.meaning || "국면 판정을 확정할 데이터가 부족합니다."}
          </p>
          <dl className="yds-cc__kv yds-cc__kv--compact">
            <div>
              <dt>Coverage</dt>
              <dd>{fmt(model.coveragePct, "%")}</dd>
            </div>
            <div>
              <dt>PIT</dt>
              <dd>{model.pitLabel || "—"}</dd>
            </div>
            <div>
              <dt>상태</dt>
              <dd>{model.statusLabel || "—"}</dd>
            </div>
          </dl>
        </article>

        <article className="yds-cc__dash-card yds-cc__dash-card--summary">
          <h2>핵심 요약 <em>(전일 대비)</em></h2>
          <ul className="yds-cc__summary-checks">
            {summaryMetrics.map((m) => (
              <li key={m.id} className={`is-${m.line.tone}`}>
                <button
                  type="button"
                  className="yds-cc__summary-check"
                  onClick={() => m.row && onSelectIndicator(m.id)}
                  disabled={!m.row || m.row.licenseRestricted}
                >
                  <span className="yds-cc__summary-mark" aria-hidden>
                    {m.line.mark}
                  </span>
                  <span className="yds-cc__summary-label">{m.label}</span>
                  <span className="yds-cc__summary-status">{m.line.status}</span>
                  <span className="yds-cc__summary-text">{m.line.detail}</span>
                </button>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="yds-cc__mid" aria-label="추세와 지표">
        <div className="yds-cc__chart-panel">
          <div className="yds-cc__panel-head">
            <h2>신용 위험 주요 지표 추이</h2>
            <ul className="yds-cc__chart-legend" aria-label="범례">
              <li className="is-cci">CCI (License-safe) · 연결</li>
              <li className="is-hy">HY Spread · 비공개</li>
              <li className="is-bbb">BBB Spread · 비공개</li>
              <li className="is-term">장단기 · 미연결</li>
            </ul>
          </div>
          <CciTrendChart data={chartData} />
        </div>

        <div className="yds-cc__table-panel">
          <div className="yds-cc__panel-head">
            <h2>핵심 지표 현황</h2>
          </div>
          <div className="yds-cc__table-wrap">
            <table className="yds-cc__table">
              <thead>
                <tr>
                  <th>지표</th>
                  <th>현재값</th>
                  <th>전일대비</th>
                  <th>관측일</th>
                  <th>품질</th>
                  <th>위험도</th>
                </tr>
              </thead>
              <tbody>
                {model.indicators.map((row) => {
                  const level = row.licenseRestricted ? null : creditRiskLevelLabel(row.riskScore)
                  const freshness = row.freshnessStatus || row.quality
                  return (
                    <tr key={row.id} className={indicatorRowClass(row)}>
                      <td>
                        <button
                          type="button"
                          className="yds-cc__linkish"
                          onClick={() => onSelectIndicator(row.id)}
                        >
                          {row.label}
                        </button>
                      </td>
                      <td>{row.licenseRestricted ? "비공개" : fmt(row.valueDisplay)}</td>
                      <td className={deltaClass(row.valueDelta ?? row.delta)}>
                        {row.licenseRestricted ? "—" : fmt(row.valueDelta ?? row.delta)}
                      </td>
                      <td>
                        {row.licenseRestricted
                          ? "—"
                          : row.observationDate || row.asOf || "—"}
                      </td>
                      <td>
                        {row.licenseRestricted ? (
                          <span className="yds-cc__pill yds-cc__pill--license_restricted">제한</span>
                        ) : (
                          <span className={`yds-cc__pill yds-cc__pill--${qualityTone(freshness)}`}>
                            {freshness || "—"}
                          </span>
                        )}
                      </td>
                      <td>
                        {row.licenseRestricted ? (
                          <span className="yds-cc__pill yds-cc__pill--license_restricted">비공개</span>
                        ) : level ? (
                          <span className={`yds-cc__pill yds-cc__pill--risk-${level.tone}`}>
                            {level.label}
                          </span>
                        ) : (
                          <span className="yds-cc__pill">{row.statusLabel || "—"}</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <DataCompletenessPanel model={model} />

      <section className="yds-cc__bottom" aria-label="국면 가이드와 체크리스트">
        <div className="yds-cc__guide">
          <h2>신용 사이클 단계 가이드</h2>
          <ol className="yds-cc__chevrons">
            {diagramSteps.map((step) => (
              <li key={step.id} className={`is-${step.tone}${step.active ? " is-active" : ""}`}>
                <strong>
                  {step.label} <em>({step.en})</em>
                </strong>
                <span>{step.blurb}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="yds-cc__checklist">
          <h2>
            체크리스트 <span>| 신용 경색 사전 감지 TOP 6</span>
          </h2>
          <p className="yds-cc__hint">보조 관찰 · 저장/자동 경고 없음 · 확정 신호 아님</p>
          <ul className="yds-cc__checklist-grid" aria-label="모니터링 상태">
            {(model.checklist || []).slice(0, 6).map((item) => (
              <li key={item.id} className={`yds-cc__check yds-cc__check--${item.state?.toLowerCase()}`}>
                <span
                  className="yds-cc__check-box"
                  aria-hidden="true"
                  title="모니터링 상태 표시 · 사용자 체크 아님"
                />
                <span>
                  <strong>{item.label}</strong>
                  <em>{item.stateLabel}</em>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="yds-cc__foot">
        <p className="yds-cc__hint">
          CCI·국면은 매수 신호가 아닙니다 · Panic과 합산하지 않습니다 · Coverage{" "}
          {fmt(model.coveragePct, "%")}
          {staleRows.length ? ` · STALE: ${staleRows.map((r) => r.label).join(", ")}` : ""}
        </p>
      </footer>
    </>
  )
}

function IndicatorDetail({ model, selectedId, onSelect }) {
  const preferred =
    model.indicators.find((i) => i.id === selectedId) ||
    model.indicators.find((i) => !i.licenseRestricted) ||
    model.indicators[0]
  const row = preferred
  const analysis = useMemo(() => buildIndicatorAnalysis(model, row), [model, row])
  const copy = analysis.copy || INDICATOR_DETAIL_COPY[row?.id] || {}
  const seriesData = useMemo(() => {
    if (row?.licenseRestricted || !row?.seriesPoints?.length) return []
    return row.seriesPoints.map((p) => ({
      date: p.observationDate,
      value: p.value,
    }))
  }, [row])
  const freshness = String(row?.freshnessStatus || row?.quality || "").toUpperCase()
  const isStale = freshness === "STALE"
  const isDelayed = freshness === "DELAYED"
  const isMissing = freshness === "MISSING" || freshness === "INVALID"

  return (
    <section className="yds-cc__detail">
      <div className="yds-cc__detail-nav">
        {model.indicators.map((i) => {
          const q = String(i.freshnessStatus || i.quality || "").toUpperCase()
          const tone =
            q === "STALE"
              ? " yds-cc__chip--stale"
              : q === "DELAYED"
                ? " yds-cc__chip--delayed"
                : q === "MISSING" || q === "INVALID"
                  ? " yds-cc__chip--missing"
                  : ""
          const tag =
            q === "STALE" || q === "DELAYED" || q === "MISSING" ? ` · ${q}` : ""
          return (
            <button
              key={i.id}
              type="button"
              className={`yds-cc__chip${i.id === row.id ? " is-active" : ""}${tone}`}
              onClick={() => onSelect(i.id)}
            >
              {i.label}
              {tag}
            </button>
          )
        })}
      </div>
      <article className="yds-cc__detail-panel">
        <h2>{row.label}</h2>
        <p>{copy.meaning}</p>
        <p className="yds-cc__body">{copy.market}</p>
        {isStale && (
          <p className="yds-cc__stale-callout" role="status">
            이 지표는 STALE 상태입니다. 최신 시장 상태를 대표한다고 단정하지 마세요. 관측일·갱신
            지연을 함께 확인하세요.
          </p>
        )}
        {isDelayed && (
          <p className="yds-cc__stale-callout" role="status">
            이 지표는 DELAYED(발표 지연) 상태입니다. 원천 미발표와 YDS 수집 실패를 구분하세요.
          </p>
        )}
        {isMissing && (
          <p className="yds-cc__stale-callout" role="status">
            이 지표는 MISSING 상태입니다. 제품용 CCI 기여에 사용되지 않거나 관측이 없습니다.
          </p>
        )}
        <ul className="yds-cc__kv yds-cc__kv--grid">
          <li>
            <span>위험점수</span>
            <strong>{row.licenseRestricted ? "비공개" : fmt(row.riskScore)}</strong>
          </li>
          <li>
            <span>데이터 상태</span>
            <strong>
              <span className={`yds-cc__pill yds-cc__pill--${row.quality?.toLowerCase() || "na"}`}>
                {row.statusLabel}
              </span>
            </strong>
          </li>
          <li>
            <span>관측일</span>
            <strong>{row.observationDate || row.asOf || "—"}</strong>
          </li>
          {row.releaseDate ? (
            <li>
              <span>발표일</span>
              <strong>{row.releaseDate}</strong>
            </li>
          ) : null}
          {row.retrievedAt ? (
            <li>
              <span>수집 시각</span>
              <strong>{String(row.retrievedAt).slice(0, 19)}</strong>
            </li>
          ) : null}
          {row.freshnessReason ? (
            <li>
              <span>품질 사유</span>
              <strong>{row.freshnessReason}</strong>
            </li>
          ) : null}
          <li>
            <span>CCI 기여</span>
            <strong>{row.contribution == null ? "—" : row.contribution}</strong>
          </li>
          <li>
            <span>현재 관측값</span>
            <strong>{row.licenseRestricted ? "비공개(라이선스)" : fmt(row.valueDisplay)}</strong>
          </li>
          <li>
            <span>직전 대비 Δ</span>
            <strong className={deltaClass(row.valueDelta ?? row.delta)}>
              {row.licenseRestricted ? "—" : fmt(row.valueDelta ?? row.delta)}
            </strong>
          </li>
          <li>
            <span>주기 / 단위</span>
            <strong>
              {row.frequency || "—"}
              {row.unit ? ` · ${row.unit}` : ""}
            </strong>
          </li>
          <li>
            <span>출처 / PIT</span>
            <strong>
              {row.source || copy.source || "—"} · {row.pitLabel || model.pitLabel || "—"}
            </strong>
          </li>
        </ul>
        <p className="yds-cc__body">
          <strong>위험 점수의 의미.</strong> {copy.riskMeaning || copy.cciNote}
        </p>
        <p className="yds-cc__body">
          <strong>CCI에서의 역할.</strong> {copy.role || copy.cciNote}
        </p>
        <p className="yds-cc__caution">{copy.caution}</p>

        <div className="yds-cc__analysis yds-cc__analysis--nested">
          <h3 className="yds-cc__subhead">지표 분석 구분</h3>
          <AnalysisTriad analysis={analysis} />
        </div>

        {row.licenseRestricted && (
          <p className="yds-cc__empty">
            이 지표의 수치·시계열은 라이선스 확인 전까지 노출하지 않습니다.
          </p>
        )}
        {!row.licenseRestricted && seriesData.length > 0 && (
          <div className="yds-cc__chart" style={{ marginTop: "0.75rem" }}>
            <p className="yds-cc__hint">
              원시 시계열 ({row.frequency}) · 축 단위: {row.unit || "원천 단위"}
            </p>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={seriesData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 11 }} minTickGap={28} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} width={48} domain={["auto", "auto"]} />
                <Tooltip
                  contentStyle={{
                    background: "#0f172a",
                    border: "1px solid #334155",
                    borderRadius: 8,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  name={row.label}
                  stroke="#a78bfa"
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        {!row.licenseRestricted && !seriesData.length && (
          <p className="yds-cc__empty">
            원천 시계열은 로컬 캐시 연결 시에만 표시됩니다. Staging 점수·관측일·품질은 위에
            반영됩니다.
          </p>
        )}
      </article>
    </section>
  )
}

function HistoryCompare({ model, episode, setEpisode, chartData, livePath }) {
  const hist = model.history || {}
  const ep = hist[episode]
  const pathStats = useMemo(() => summarizeCciPath(livePath), [livePath])
  const similarNotes = useMemo(() => {
    if (!pathStats.count || pathStats.latest?.cci == null || pathStats.max?.cci == null) {
      return ["비교 가능한 실데이터 시계열이 없어 형태 비교를 생략합니다."]
    }
    const latest = Number(pathStats.latest.cci)
    const peak = Number(pathStats.max.cci)
    const floor = Number(pathStats.min.cci)
    return [
      `현재(${pathStats.latest.asOf}) CCI ${latest}는 이 표본의 최저 ${floor}(${pathStats.min.asOf})~최고 ${peak}(${pathStats.max.asOf}) 사이에 있습니다.`,
      "표본 내 위치는 형태 비교일 뿐, 안전·위험·매수 구간 판정이 아닙니다.",
      "과거 최고·최저와의 거리가 완화 완료나 저점 매수 신호를 의미하지 않습니다.",
      model.pitLabel === "NON_PIT"
        ? "NON_PIT이므로 당시 투자자가 실시간으로 봤던 수치와 다를 수 있습니다."
        : "PIT/NON_PIT 구분을 확인한 뒤 해석합니다.",
    ]
  }, [pathStats, model.pitLabel])

  return (
    <section className="yds-cc__history">
      <p className="yds-cc__caution">{HISTORY_COMPARE_COPY.intro}</p>
      <p className="yds-cc__hint">{HISTORY_COMPARE_COPY.noForecast}</p>

      <div className="yds-cc__chart-panel" style={{ marginBottom: "1rem" }}>
        <div className="yds-cc__panel-head">
          <h2>실데이터 CCI 시계열</h2>
          <span className="yds-cc__hint">{pathStats.note}</span>
        </div>
        {livePath?.length ? (
          <div className="yds-cc__chart">
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={livePath} margin={{ top: 12, right: 16, left: 4, bottom: 8 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="3 3" />
                <XAxis dataKey="asOf" tick={{ fill: "#94a3b8", fontSize: 11 }} minTickGap={28} />
                <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} width={40} />
                <Tooltip
                  contentStyle={{
                    background: "#0f172a",
                    border: "1px solid #334155",
                    borderRadius: 8,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="cci"
                  name="License-safe CCI"
                  stroke="#c4b5fd"
                  strokeWidth={3}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="yds-cc__empty">실데이터 시계열 없음</p>
        )}
        <div className="yds-cc__cards yds-cc__cards--compact" style={{ marginTop: "0.85rem" }}>
          <article className="yds-cc__card">
            <h2>관측 수</h2>
            <p className="yds-cc__regime-name">{pathStats.count || "—"}</p>
          </article>
          <article className="yds-cc__card">
            <h2>표본 최저 / 최고</h2>
            <p className="yds-cc__body">
              {pathStats.min
                ? `${pathStats.min.cci} (${pathStats.min.asOf})`
                : "—"}{" "}
              /{" "}
              {pathStats.max
                ? `${pathStats.max.cci} (${pathStats.max.asOf})`
                : "—"}
            </p>
          </article>
          <article className="yds-cc__card">
            <h2>현재</h2>
            <p className="yds-cc__body">
              {pathStats.latest
                ? `${pathStats.latest.cci} (${pathStats.latest.asOf})`
                : "—"}
            </p>
          </article>
        </div>
        <AnalysisTriad
          analysis={{
            facts: [
              pathStats.note,
              `데이터 PIT 표기: ${model.pitLabel || "—"}`,
              ...(HISTORY_COMPARE_COPY.limits.slice(0, 1) || []),
            ],
            interpretation: similarNotes,
            unknown: HISTORY_COMPARE_COPY.limits.slice(1),
          }}
        />
      </div>

      <h3 className="yds-cc__subhead">연구용 위기 에피소드 (참고)</h3>
      <p className="yds-cc__caution">
        아래는 Phase 4 연구 PIT/NON_PIT 자료입니다. 상단 Staging·License-safe 실관측과 혼동하지
        마세요. 선행 경고 성능을 주장하지 않습니다.
      </p>
      <div className="yds-cc__episode-tabs">
        {[
          { id: "COVID", label: "COVID (PIT)" },
          { id: "STRESS_2022_23", label: "2022–23 (PIT)" },
          { id: "GFC", label: "GFC (NON_PIT)" },
        ].map((e) => (
          <button
            key={e.id}
            type="button"
            className={`yds-cc__tab${episode === e.id ? " is-active" : ""}`}
            onClick={() => setEpisode(e.id)}
          >
            {e.label}
          </button>
        ))}
      </div>
      {!ep ? (
        <p className="yds-cc__empty">비교 데이터 없음 · 연구 스냅샷 미연결 시 정상일 수 있습니다.</p>
      ) : (
        <>
          <div className="yds-cc__cards yds-cc__cards--compact">
            <article className="yds-cc__card">
              <h2>모드</h2>
              <p className="yds-cc__regime-name">{ep.mode}</p>
              <p className="yds-cc__hint">이벤트 앵커(연구): {ep.eventDate || "—"}</p>
            </article>
            <article className="yds-cc__card">
              <h2>피크 CCI</h2>
              <p className="yds-cc__score">{ep.peak?.cci ?? "—"}</p>
              <p className="yds-cc__hint">@{ep.peak?.asOf || "—"}</p>
            </article>
            <article className="yds-cc__card">
              <h2>고지</h2>
              <p className="yds-cc__body">{ep.note}</p>
            </article>
          </div>
          {ep.mode === "NON_PIT" && (
            <p className="yds-cc__caution">
              GFC는 PIT 검증 불가입니다. NON_PIT 연구 참고만 표시하며 선행 경고 성능을 주장하지
              않습니다.
            </p>
          )}
          {chartData.length ? (
            <div className="yds-cc__chart-panel">
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="3 3" />
                  <XAxis dataKey="asOf" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 11 }} width={36} />
                  <Tooltip
                    contentStyle={{
                      background: "#0f172a",
                      border: "1px solid #334155",
                      borderRadius: 8,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cci"
                    name="License-safe CCI"
                    stroke="#a78bfa"
                    strokeWidth={2.5}
                    dot
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="yds-cc__empty">이 에피소드의 PIT 경로 시계열이 없습니다 (GFC 등).</p>
          )}
        </>
      )}
    </section>
  )
}

function StrategyBridge({ model }) {
  const analysis = useMemo(() => buildSummaryAnalysis(model), [model])

  return (
    <section className="yds-cc__strategy">
      <p className="yds-cc__caution">{STRATEGY_LINK_INTRO.notSignal}</p>
      <p className="yds-cc__body">{STRATEGY_LINK_INTRO.role}</p>
      <p className="yds-cc__hint">{STRATEGY_LINK_INTRO.nextStep}</p>

      <div className="yds-cc__cards yds-cc__cards--compact" style={{ margin: "1rem 0" }}>
        <article className="yds-cc__card">
          <h2>현재 CCI (참고)</h2>
          <p className="yds-cc__score">{model.cci == null ? "—" : model.cci}</p>
          <p className="yds-cc__hint">
            {model.asOf || "—"} · {model.pitLabel} · Coverage {fmt(model.coveragePct, "%")}
          </p>
        </article>
        <article className="yds-cc__card">
          <h2>Buy-the-Dip과의 관계</h2>
          <p className="yds-cc__body">
            신용 환경은 저점 매수 규모·속도를 재검토하는 맥락입니다. 가격 조정의 자동
            진입 조건이 아닙니다.
          </p>
        </article>
        <article className="yds-cc__card">
          <h2>함께 볼 화면</h2>
          <p className="yds-cc__body">
            ETF 조정 매수 · 패닉·공포 매수 허브에서 가격·심리 계획을 확인하고, 여기서는 신용
            여건만 점검합니다.
          </p>
        </article>
      </div>

      <h3 className="yds-cc__subhead">보조 판단 프레임</h3>
      <div className="yds-cc__guide-grid">
        {STRATEGY_FRAMES.map((f) => (
          <article key={f.id} className="yds-cc__guide-item">
            <h3>{f.title}</h3>
            <ul>
              {f.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <div className="yds-cc__analysis" style={{ marginTop: "1rem" }}>
        <div className="yds-cc__panel-head">
          <h2>현재 신용 관측을 전략에 연결할 때</h2>
        </div>
        <AnalysisTriad
          analysis={{
            facts: analysis.facts.slice(0, 3),
            interpretation: [
              "신용 지표 악화·STALE·Coverage 저하가 보이면 분할 매수 규모를 보수적으로 재검토할 수 있습니다.",
              "지표가 안정적이어도 가격·유동성·Panic은 별도 확인이 필요합니다.",
              ...analysis.interpretation.slice(0, 2),
            ],
            unknown: [
              "CCI만으로 저점 여부·반등 시점을 알 수 없습니다.",
              ...analysis.unknown.slice(0, 2),
            ],
          }}
        />
      </div>

      <p className="yds-cc__footer-links">
        <Link to="/daily-bottom-buy">ETF 조정 매수</Link>
        <Link to="/panic-fear-buy">패닉·공포 매수 허브</Link>
        <Link to="/market-analysis">시장 브리핑</Link>
      </p>
    </section>
  )
}

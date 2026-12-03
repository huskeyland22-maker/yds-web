import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  RESEARCH_DEFAULT_TAB,
  RESEARCH_STRATEGY_SUMMARY,
  RESEARCH_SUBTITLE,
  RESEARCH_TABS,
  RESEARCH_TITLE,
  RESEARCH_TITLE_EN,
  buildResearchCompareMetrics,
  buildResearchSignalRowsFromPanicTiming,
  buildSpxCumulativeFromRows,
  buildSpyCumulativeSeries,
  formatResearchPct,
} from "../../content/ydsResearchValidationModel.js"
import {
  PANIC_SPX_VALIDATION_SERIES_URL,
  buildPanicEntryTimingTable,
  formatPanicSpxValidationSummary,
  mergeLiveHistoryIntoPanicSpxSeries,
} from "../../content/ydsPanicSpxValidationSeries.js"
import { fetchSpyDailyPrices } from "../../content/ydsSpyDailyLoader.js"
import { useAppDataStore } from "../../store/appDataStore.js"
import { resolveCycleHistoryRows } from "../../utils/panicHistoryRows.js"
import DbbReturnHorizonNote from "../dbb/DbbReturnHorizonNote.jsx"
import DbbSplitSimResearchNote from "../dbb/DbbSplitSimResearchNote.jsx"
import { fetchDailyBottomBuySnapshot } from "../../utils/dailyBottomBuyApi.js"
import YdsPanicSpxValidationChart from "../market-analysis/YdsPanicSpxValidationChart.jsx"

const TAB_IDS = new Set(RESEARCH_TABS.map((t) => t.id))

function resolveTab(raw) {
  const id = String(raw || "").trim()
  return TAB_IDS.has(id) ? id : RESEARCH_DEFAULT_TAB
}

function downsample(points, maxPoints = 180) {
  if (!points?.length || points.length <= maxPoints) return points || []
  const step = Math.ceil(points.length / maxPoints)
  const out = []
  for (let i = 0; i < points.length; i += step) out.push(points[i])
  const last = points[points.length - 1]
  if (out[out.length - 1]?.date !== last.date) out.push(last)
  return out
}

function ComparePanel({ spySeries, spxSeries, metrics, signalPack, rangeLabel, chartState }) {
  const bench = spySeries?.ok ? spySeries : spxSeries?.ok ? spxSeries : null
  const chartPoints = useMemo(() => downsample(bench?.points || []), [bench])

  return (
    <>
      <section className="yds-rv__row yds-rv__row--2" aria-label="누적 수익률과 핵심 지표">
        <article className="yds-rv__card">
          <h2>전략별 누적 수익률 비교 {rangeLabel ? `(${rangeLabel})` : ""}</h2>
          <div className="yds-rv__legend">
            <span className="is-dbb is-missing">DBB 조정 매수 · 데이터 부족</span>
            <span className="is-panic is-missing">패닉 매수 · 데이터 부족</span>
            <span className="is-spy">
              {spySeries?.ok ? "S&P 500 (SPY)" : spxSeries?.ok ? "S&P 500 (SPX)" : "S&P 500 · 데이터 부족"}
            </span>
          </div>
          {chartState === "loading" ? (
            <div className="yds-rv__chart-empty">벤치마크 시계열을 불러오는 중…</div>
          ) : chartPoints.length ? (
            <div className="yds-rv__chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartPoints} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                    minTickGap={40}
                    tickFormatter={(v) => String(v).slice(0, 7)}
                  />
                  <YAxis
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                    tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
                    width={48}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#12162a",
                      border: "1px solid rgba(148,163,184,0.2)",
                      borderRadius: 8,
                    }}
                    formatter={(value) => [formatResearchPct(value, 1), "누적"]}
                    labelFormatter={(label) => `기준일 ${label}`}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumPct"
                    name={spySeries?.ok ? "SPY" : "SPX"}
                    stroke="#94a3b8"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="yds-rv__chart-empty">
              비교 가능한 누적 수익률 시계열이 없습니다.
              <br />
              DBB·패닉 전략 자산곡선은 아직 UI에 연결되어 있지 않아 표시하지 않습니다.
            </div>
          )}
          {bench?.ok ? (
            <p className="yds-rv__muted" style={{ marginTop: "0.55rem" }}>
              벤치마크 최종 {formatResearchPct(bench.totalReturnPct)} · {bench.start} ~ {bench.end}
            </p>
          ) : null}
        </article>

        <article className="yds-rv__card">
          <h2>전략 성과 핵심 지표</h2>
          <div className="yds-rv__table-wrap">
            <table className="yds-rv__table">
              <thead>
                <tr>
                  <th>지표</th>
                  {metrics.columns.map((col) => (
                    <th key={col.id} className={`is-${col.tone === "gray" ? "gray" : col.tone}`}>
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {metrics.rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.label}</td>
                    <td className="is-purple">{formatResearchPct(row.dbb)}</td>
                    <td className="is-teal">{formatResearchPct(row.panic)}</td>
                    <td className="is-gray">{formatResearchPct(row.spy)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="yds-rv__notes">
            {metrics.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </article>
      </section>

      <section className="yds-rv__row yds-rv__row--summary" aria-label="전략 요약">
        {RESEARCH_STRATEGY_SUMMARY.map((card) => (
          <article key={card.id} className={`yds-rv__card yds-rv__summary-card is-${card.tone}`}>
            <h3>{card.title}</h3>
            <ul>
              {card.bullets.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="yds-rv__card" aria-label="주요 매수 신호 검증 결과">
        <h2>주요 매수 신호 검증 결과</h2>
        <p className="yds-rv__muted" style={{ marginBottom: "0.55rem" }}>
          패닉×SPX 저점 타이밍 관측 (최근 {signalPack.rows.length || 0}건). DBB 거래 검증 이력은 상세 검증·전향
          검증에서 확인합니다.
        </p>
        <div className="yds-rv__table-wrap">
          <table className="yds-rv__table">
            <thead>
              <tr>
                <th>신호일</th>
                <th>전략</th>
                <th>시장 상황</th>
                <th>매수 조건 요약</th>
                <th>관측</th>
                <th>보유</th>
                <th>결과</th>
              </tr>
            </thead>
            <tbody>
              {signalPack.rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.signalDate}</td>
                  <td>
                    <span className={`yds-rv__pill yds-rv__pill--${row.strategyTone}`}>{row.strategy}</span>
                  </td>
                  <td>{row.market}</td>
                  <td>{row.condition}</td>
                  <td>{row.returnLabel}</td>
                  <td>{row.holdLabel}</td>
                  <td>
                    <span className={`yds-rv__pill yds-rv__pill--${row.resultTone}`}>{row.result}</span>
                  </td>
                </tr>
              ))}
              {signalPack.empty ? (
                <tr>
                  <td colSpan={7}>표시할 검증 기록이 없습니다.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {signalPack.disclaimer ? (
          <p className="yds-rv__muted" style={{ marginTop: "0.55rem" }}>
            {signalPack.disclaimer}
          </p>
        ) : null}
        <p className="yds-rv__muted" style={{ marginTop: "0.45rem" }}>
          전체 연구 데스크: <Link to="/lab">패닉 지수 검증(/lab)</Link> ·{" "}
          <Link to="/performance-validation/track-record">AI 과거 신호 성과</Link>
        </p>
      </section>
    </>
  )
}

function DbbPanel({ etfSummary }) {
  return (
    <div className="yds-rv__row" style={{ gridTemplateColumns: "1fr" }}>
      <article className="yds-rv__card">
        <h2>DBB 전략 분석</h2>
        <p className="yds-rv__muted">
          기존 Train/Test·분할매수 연구 고지와 라이브 스냅샷을 연결합니다. 전략 자산곡선은 아직 없습니다.
        </p>
        <div style={{ marginTop: "0.75rem" }}>
          <DbbReturnHorizonNote />
          <DbbSplitSimResearchNote />
        </div>
        <p className="yds-rv__muted" style={{ marginTop: "0.75rem" }}>
          {etfSummary}
        </p>
      </article>
      <div className="yds-rv__links">
        <Link to="/daily-bottom-buy?tab=etf">
          ETF 저점 매수 (실신호)
          <span>15종 ETF DBB 현황 · 품질과 신호 분리</span>
        </Link>
        <Link to="/daily-bottom-buy?tab=equity">
          개별 종목 저점 매수
          <span>유니버스 스캔 · N/4 조건</span>
        </Link>
        <Link to="/dbb-prospective-v12">
          DBB 전향적 검증
          <span>관측·기록 기반 전향 검증 화면</span>
        </Link>
      </div>
    </div>
  )
}

function PanicPanel({ historyRows, summary }) {
  const summaryLines = summary?.lines?.length
    ? `${summary.headline || ""} · ${summary.lines.join(" · ")}`
    : null
  return (
    <div className="yds-rv__row" style={{ gridTemplateColumns: "1fr" }}>
      <article className="yds-rv__card">
        <h2>패닉 매수 분석</h2>
        <p className="yds-rv__muted">
          VIX · CNN Fear & Greed · Put/Call만 사용합니다. HY·BBB·신용 사이클은 포함하지 않습니다.
        </p>
        {summaryLines ? (
          <p className="yds-rv__muted" style={{ marginTop: "0.55rem" }}>
            {summaryLines}
          </p>
        ) : null}
        <div style={{ marginTop: "0.75rem" }}>
          <YdsPanicSpxValidationChart historyRows={historyRows} />
        </div>
      </article>
      <div className="yds-rv__links">
        <Link to="/lab">
          패닉 지수 검증 데스크 (/lab)
          <span>조건별 성과 · 공포 구간 · 배분 백테스트</span>
        </Link>
        <Link to="/daily-bottom-buy">
          패닉 매수 운영 화면
          <span>저점 매수 전략 · 패닉 탭</span>
        </Link>
        <Link to="/market-analysis">
          시장 위험 분석
          <span>실시간 패닉 지수 · 히스토리</span>
        </Link>
      </div>
    </div>
  )
}

function DetailPanel() {
  return (
    <div className="yds-rv__links" aria-label="상세 검증">
      <Link to="/performance-validation">
        성과검증 홈 (AI 추천 실적)
        <span>기존 성과검증 홈 · 월별·패턴 분석</span>
      </Link>
      <Link to="/performance-validation/track-record">
        과거 신호 성과
        <span>AI 추천 트랙레코드</span>
      </Link>
      <Link to="/performance-validation/backtest">
        전략 백테스트 (AI 추천)
        <span>저장된 추천 실적 기반 백테스트</span>
      </Link>
      <Link to="/performance-validation/dashboard">
        AI 성과 대시보드
        <span>기간 필터 · KPI</span>
      </Link>
      <Link to="/lab">
        과거 위기·국면 연구 (/lab)
        <span>패닉 이벤트 · 확장 히스토리</span>
      </Link>
      <Link to="/dbb-prospective-v12">
        DBB 전향적 검증
        <span>상세 거래·관측 기록</span>
      </Link>
    </div>
  )
}

export default function ResearchValidationDashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabFromUrl = resolveTab(searchParams.get("tab"))
  const [tab, setTab] = useState(tabFromUrl)

  const storeRows = useAppDataStore((s) => s.cycleMetricHistory)
  const history = useMemo(() => resolveCycleHistoryRows(storeRows ?? []), [storeRows])

  const [spyPrices, setSpyPrices] = useState(null)
  const [spyState, setSpyState] = useState("loading")
  const [panicSeries, setPanicSeries] = useState(null)
  const [panicState, setPanicState] = useState("loading")
  const [etfSummary, setEtfSummary] = useState("ETF 스냅샷 확인 중…")

  useEffect(() => {
    setTab(tabFromUrl)
  }, [tabFromUrl])

  useEffect(() => {
    let cancelled = false
    setSpyState("loading")
    fetchSpyDailyPrices()
      .then((prices) => {
        if (cancelled) return
        setSpyPrices(prices)
        setSpyState(Object.keys(prices || {}).length ? "ready" : "empty")
      })
      .catch(() => {
        if (cancelled) return
        setSpyPrices({})
        setSpyState("error")
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setPanicState("loading")
    fetch(PANIC_SPX_VALIDATION_SERIES_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((json) => {
        if (cancelled) return
        const merged = mergeLiveHistoryIntoPanicSpxSeries(json, history)
        setPanicSeries(merged)
        setPanicState(merged?.rows?.length ? "ready" : "empty")
      })
      .catch(() => {
        if (cancelled) return
        setPanicSeries(null)
        setPanicState("error")
      })
    return () => {
      cancelled = true
    }
  }, [history])

  useEffect(() => {
    const ctrl = new AbortController()
    fetchDailyBottomBuySnapshot({ signal: ctrl.signal })
      .then((json) => {
        if (ctrl.signal.aborted) return
        const all = Array.isArray(json?.all) ? json.all : []
        const buy = all.filter((c) => c?.ok && Number(c.count) >= 3).length
        setEtfSummary(
          all.length
            ? `라이브 ETF ${all.length}종 · 매수 후보(≥3/4) ${buy}종 · 기준 ${json?.updatedAt || "—"}`
            : "ETF 스냅샷이 비어 있습니다.",
        )
      })
      .catch(() => {
        if (ctrl.signal.aborted) return
        setEtfSummary("ETF 스냅샷을 불러오지 못했습니다.")
      })
    return () => ctrl.abort()
  }, [])

  const spySeries = useMemo(() => buildSpyCumulativeSeries(spyPrices || {}), [spyPrices])
  const spxSeries = useMemo(
    () => buildSpxCumulativeFromRows(panicSeries?.rows || []),
    [panicSeries],
  )
  const metrics = useMemo(
    () => buildResearchCompareMetrics({ spy: spySeries, spx: spxSeries }),
    [spySeries, spxSeries],
  )
  const timing = useMemo(() => buildPanicEntryTimingTable(panicSeries), [panicSeries])
  const signalPack = useMemo(() => buildResearchSignalRowsFromPanicTiming(timing, 8), [timing])
  const panicSummary = useMemo(() => formatPanicSpxValidationSummary(panicSeries), [panicSeries])

  const rangeLabel = spySeries.ok
    ? `${spySeries.start?.slice(0, 7)} ~ ${spySeries.end?.slice(0, 7)}`
    : spxSeries.ok
      ? `${spxSeries.start?.slice(0, 7)} ~ ${spxSeries.end?.slice(0, 7)}`
      : null

  const asOf = spySeries.end || spxSeries.end || panicSeries?.span?.[1] || null
  const chartState = spyState === "loading" && panicState === "loading" ? "loading" : "ready"

  function openTab(nextId) {
    const id = resolveTab(nextId)
    setTab(id)
    const next = new URLSearchParams(searchParams)
    if (id === RESEARCH_DEFAULT_TAB) next.delete("tab")
    else next.set("tab", id)
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="yds-rv">
      <header className="yds-rv__header">
        <div className="yds-rv__header-main">
          <span className="yds-rv__icon" aria-hidden>
            ⌬
          </span>
          <div>
            <h1 className="yds-rv__title">
              {RESEARCH_TITLE}
              <span className="yds-rv__title-en">{RESEARCH_TITLE_EN}</span>
            </h1>
            <p className="yds-rv__sub">{RESEARCH_SUBTITLE}</p>
          </div>
        </div>
        <div className="yds-rv__meta">
          {rangeLabel ? (
            <p className="yds-rv__range">
              검증 기간 <strong>{rangeLabel}</strong>
            </p>
          ) : null}
          <p className="yds-rv__stamp">
            데이터 기준일 <strong>{asOf || "—"}</strong>
          </p>
        </div>
      </header>

      <nav className="yds-rv__tabs" aria-label="연구·검증 섹션">
        {RESEARCH_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`yds-rv__tab${tab === item.id ? " is-active" : ""}`}
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => openTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "compare" ? (
        <ComparePanel
          spySeries={spySeries}
          spxSeries={spxSeries}
          metrics={metrics}
          signalPack={signalPack}
          rangeLabel={rangeLabel}
          chartState={chartState}
        />
      ) : null}
      {tab === "dbb" ? <DbbPanel etfSummary={etfSummary} /> : null}
      {tab === "panic" ? <PanicPanel historyRows={history} summary={panicSummary} /> : null}
      {tab === "detail" ? <DetailPanel /> : null}
    </div>
  )
}

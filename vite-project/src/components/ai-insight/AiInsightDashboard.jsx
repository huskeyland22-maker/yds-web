import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { loadCreditCycleUiModel } from "../../credit-cycle/creditCycleBridge.js"
import { loadCoreRiskProductModel } from "../../credit-cycle/coreStagingBridge.js"
import {
  buildHomeCreditSummary,
  buildHomeEquityDbbSummary,
  buildHomeEtfDbbSummary,
  buildHomeFearSummary,
  buildHomeHeaderAsOfLabel,
  buildHomeJudgmentNarrative,
  homeDayKey,
} from "../../content/ydsHomeSummaryEngine.js"
import { buildPanicPositionGaugeModel } from "../../content/ydsPositionGaugeModel.js"
import {
  buildAiInsightCciChartPoints,
  buildAiInsightDashboardView,
} from "../../content/ydsAiInsightDashboardModel.js"
import { useBuyStrategyPanicData } from "../../hooks/useBuyStrategyPanicData.js"
import { fetchDailyBottomBuySnapshot } from "../../utils/dailyBottomBuyApi.js"
import { fetchEquityDailyBottomBuy } from "../../utils/equityDailyBottomBuyApi.js"
import { kstCalendarKey } from "../../utils/formatDataAge.js"
import { panicAsOfDate } from "../../utils/panicDataFreshness.js"

const EQUITY_SYMBOL = "AMZN"

function ChartBlock({ title, points, currentLabel, color, emptyText, nowClass = "" }) {
  return (
    <article className="yds-ai__card">
      <h2>{title}</h2>
      {points?.length ? (
        <>
          <div className="yds-ai__chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id={`fill-${title}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  minTickGap={28}
                  tickFormatter={(v) => String(v).slice(5)}
                />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} width={36} />
                <Tooltip
                  contentStyle={{
                    background: "#12162a",
                    border: "1px solid rgba(148,163,184,0.2)",
                    borderRadius: 8,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={color}
                  fill={`url(#fill-${title})`}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {currentLabel ? <p className={`yds-ai__chart-now ${nowClass}`}>{currentLabel}</p> : null}
        </>
      ) : (
        <div className="yds-ai__chart-empty">{emptyText}</div>
      )}
    </article>
  )
}

export default function AiInsightDashboard() {
  const panic = useBuyStrategyPanicData()
  const [creditModel, setCreditModel] = useState(null)
  const [creditState, setCreditState] = useState("loading")
  const [coreRisk, setCoreRisk] = useState(null)
  const [etfPayload, setEtfPayload] = useState(null)
  const [etfState, setEtfState] = useState("loading")
  const [equityPayload, setEquityPayload] = useState(null)
  const [equityState, setEquityState] = useState("loading")

  useEffect(() => {
    let cancelled = false
    setCreditState("loading")
    Promise.all([loadCreditCycleUiModel(), loadCoreRiskProductModel()])
      .then(([dto, core]) => {
        if (cancelled) return
        setCreditModel(dto)
        setCoreRisk(core?.core_risk || null)
        setCreditState("ready")
      })
      .catch(() => {
        if (cancelled) return
        setCreditModel(null)
        setCoreRisk(null)
        setCreditState("error")
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()
    setEtfState("loading")
    fetchDailyBottomBuySnapshot({ signal: ctrl.signal })
      .then((json) => {
        if (ctrl.signal.aborted) return
        setEtfPayload(json)
        setEtfState("ready")
      })
      .catch(() => {
        if (ctrl.signal.aborted) return
        setEtfPayload(null)
        setEtfState("error")
      })
    return () => ctrl.abort()
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()
    setEquityState("loading")
    fetchEquityDailyBottomBuy(EQUITY_SYMBOL, { signal: ctrl.signal })
      .then((json) => {
        if (ctrl.signal.aborted) return
        setEquityPayload(json)
        setEquityState("ready")
      })
      .catch(() => {
        if (ctrl.signal.aborted) return
        setEquityPayload(null)
        setEquityState("error")
      })
    return () => ctrl.abort()
  }, [])

  const fear = useMemo(() => buildHomeFearSummary(panic.panicData), [panic.panicData])
  const fearAsOf = homeDayKey(panicAsOfDate(panic.panicData) || fear.asOf || panic.asOf)
  const panicGauge = useMemo(
    () => buildPanicPositionGaugeModel(panic.panicData, fearAsOf),
    [panic.panicData, fearAsOf],
  )

  const credit = useMemo(() => {
    if (creditState === "loading") {
      return { ...buildHomeCreditSummary(null), loading: true, ready: false }
    }
    return buildHomeCreditSummary(creditModel)
  }, [creditModel, creditState])

  const etf = useMemo(() => {
    if (etfState === "loading") {
      return { ...buildHomeEtfDbbSummary(null), loading: true, message: "로딩 중…" }
    }
    if (etfState === "error") return { ...buildHomeEtfDbbSummary(null), message: "데이터 없음" }
    return buildHomeEtfDbbSummary(etfPayload)
  }, [etfPayload, etfState])

  const equity = useMemo(() => {
    if (equityState === "loading") {
      return { ...buildHomeEquityDbbSummary(null), loading: true, message: "로딩 중…" }
    }
    if (equityState === "error") return { ...buildHomeEquityDbbSummary(null), message: "데이터 없음" }
    return buildHomeEquityDbbSummary(equityPayload)
  }, [equityPayload, equityState])

  const todayKst = kstCalendarKey(new Date())
  const creditAsOf = homeDayKey(coreRisk?.as_of || credit.asOf)
  const panicScore = panic?.panicData?.score ?? panic?.score ?? null
  const judgment = useMemo(
    () =>
      buildHomeJudgmentNarrative({
        fear,
        credit,
        fearAsOf,
        creditAsOf,
        today: todayKst,
        etf,
        equity,
        coreRisk,
        panicScore,
      }),
    [fear, credit, fearAsOf, creditAsOf, todayKst, etf, equity, coreRisk, panicScore],
  )

  const headerAsOf = useMemo(
    () => buildHomeHeaderAsOfLabel({ fearAsOf, creditAsOf, today: todayKst }),
    [fearAsOf, creditAsOf, todayKst],
  )

  const view = useMemo(
    () =>
      buildAiInsightDashboardView({
        credit,
        fear,
        panicGauge,
        etf,
        equity,
        judgment,
        coreRisk,
      }),
    [credit, fear, panicGauge, etf, equity, judgment, coreRisk],
  )

  const cciPoints = useMemo(
    () => buildAiInsightCciChartPoints(creditModel?.cciPath),
    [creditModel],
  )

  const cciNow =
    credit.cci != null
      ? `현재 ${credit.cciDisplay} · ${credit.regimeDisplay || view.creditCard.status}`
      : null

  return (
    <div className="yds-ai">
      <header className="yds-ai__header">
        <div className="yds-ai__header-main">
          <span className="yds-ai__icon" aria-hidden>
            ✦
          </span>
          <div>
            <div className="yds-ai__title-row">
              <h1 className="yds-ai__title">AI 투자 인사이트</h1>
              <span className="yds-ai__badge">YDS AI INSIGHT</span>
            </div>
            <p className="yds-ai__sub">데이터와 AI로 해석하는 오늘의 시장, 지금 무엇을 봐야 하는가</p>
          </div>
        </div>
        <p className="yds-ai__stamp">
          최종 업데이트 : <strong>{headerAsOf.text}</strong>
          <span> (미국장 종가 기준)</span>
        </p>
      </header>

      <section className="yds-ai__hero" aria-label="오늘의 시장 판단">
        <div>
          <p className="yds-ai__hero-kicker">TODAY&apos;S MARKET INSIGHT</p>
          <h2 className="yds-ai__hero-title">오늘의 시장 판단</h2>
          <p className="yds-ai__hero-lead">
            신용·공포·매수 신호를 축별로 확인하는 AI 투자 브리핑입니다. 세 축 점수를 합산하지 않습니다.
          </p>
        </div>
        <aside
          className={`yds-ai__hero-verdict${view.composite.ready ? "" : " is-muted"}`}
          aria-label="YDS 종합 판단"
        >
          <p className="yds-ai__hero-verdict-label">{view.composite.title}</p>
          <p className="yds-ai__hero-verdict-status">{view.composite.status}</p>
          <p className="yds-ai__hero-verdict-body">{view.composite.body}</p>
        </aside>
      </section>

      <section className="yds-ai__signals" aria-label="핵심 신호">
        <Link to="/credit-cycle" className={`yds-ai__card yds-ai__signal yds-ai__signal--credit is-${view.creditCard.tone}`}>
          <h2>{view.creditCard.title}</h2>
          <p className="yds-ai__signal-status">{view.creditCard.status}</p>
          <span className="yds-ai__signal-dir">{view.creditCard.direction}</span>
          <p className="yds-ai__signal-body">{view.creditCard.body}</p>
          <p className="yds-ai__signal-meta">{view.creditCard.meta}</p>
        </Link>

        <Link to="/market-analysis" className={`yds-ai__card yds-ai__signal yds-ai__signal--fear is-${view.fearCard.tone}`}>
          <h2>{view.fearCard.title}</h2>
          <p className="yds-ai__signal-status">{view.fearCard.status}</p>
          <span className="yds-ai__signal-dir">{view.fearCard.direction}</span>
          <p className="yds-ai__signal-body">{view.fearCard.body}</p>
          <p className="yds-ai__signal-meta">{view.fearCard.meta}</p>
        </Link>

        <Link
          to="/daily-bottom-buy?tab=etf"
          className={`yds-ai__card yds-ai__signal yds-ai__signal--dbb is-${view.dbbCard.tone}`}
        >
          <h2>{view.dbbCard.title}</h2>
          <p className="yds-ai__signal-status">{view.dbbCard.status}</p>
          <span className="yds-ai__signal-dir">{view.dbbCard.direction}</span>
          <p className="yds-ai__signal-body">{view.dbbCard.body}</p>
          <p className="yds-ai__signal-meta">{view.dbbCard.meta}</p>
        </Link>
      </section>

      <section className="yds-ai__mid" aria-label="AI 핵심 판단과 추이">
        <article className="yds-ai__card">
          <h2>AI 핵심 판단</h2>
          <p className="yds-ai__mid-sub">오늘 반드시 체크할 투자 포인트</p>
          {view.points.length ? (
            <ol className="yds-ai__points">
              {view.points.map((point, index) => (
                <li key={point.id}>
                  <span className="yds-ai__points-num" aria-hidden>
                    {index + 1}
                  </span>
                  <span>{point.text}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="yds-ai__signal-body">표시할 확인된 사실이 아직 부족합니다.</p>
          )}
        </article>

        <ChartBlock
          title="시장 위험도 추이"
          points={cciPoints}
          currentLabel={cciNow}
          color="#a855f7"
          emptyText="신용 사이클 CCI 시계열이 부족합니다. 임의 그래프를 만들지 않습니다."
        />

        <ChartBlock
          title="매수 기회 지수(DBB)"
          points={[]}
          currentLabel={
            etf.ready
              ? `현재 후보 ${etf.candidateCount}종 · ${view.dbbCard.status}`
              : null
          }
          color="#2dd4bf"
          nowClass="is-mint"
          emptyText="DBB 기회 지수 시계열이 UI에 연결되어 있지 않습니다. 라이브 후보 건수만 카드·지표바에 표시합니다."
        />
      </section>

      <section className="yds-ai__metrics" aria-label="한눈에 보는 주요 지표">
        <h2 className="yds-ai__metrics-title">한눈에 보는 주요 지표</h2>
        {view.metricBar.map((item) => (
          <div key={item.id} className={`yds-ai__metric is-${item.tone}`}>
            <span className="yds-ai__metric-label">{item.label}</span>
            <span className="yds-ai__metric-value">{item.value}</span>
            <span className="yds-ai__metric-hint">{item.hint}</span>
          </div>
        ))}
      </section>
    </div>
  )
}

import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useMembership } from "../context/MembershipContext.jsx"
import {
  PortfolioStateProvider,
  usePortfolioHoldings,
} from "../context/PortfolioStateContext.jsx"
import { loadCreditCycleUiModel } from "../credit-cycle/creditCycleBridge.js"
import { loadCoreRiskProductModel } from "../credit-cycle/coreStagingBridge.js"
import {
  buildHomeCreditSummary,
  buildHomeEquityDbbSummary,
  buildHomeEtfDbbSummary,
  buildHomeFearSummary,
  buildHomeHeaderAsOfLabel,
  buildHomeJudgmentNarrative,
  homeDayKey,
} from "../content/ydsHomeSummaryEngine.js"
import { buildPanicPositionGaugeModel } from "../content/ydsPositionGaugeModel.js"
import {
  buildInsightCreditStageBar,
  buildInsightHeroCopy,
  buildInsightPhaseGuide,
  buildInsightPortfolioCard,
  buildInsightStatusPills,
} from "../content/ydsInsightDashboardModel.js"
import YdsMarketCycleWave from "../components/home/YdsMarketCycleWave.jsx"
import { buildMarketCyclePositionModel } from "../home/marketCyclePositionModel.js"
import { useAppDataStore } from "../store/appDataStore.js"
import { usePanicStore } from "../store/panicStore.js"
import { mergeCycleRows, panicDataFromCycleRow } from "../utils/cycleHistoryUtils.js"
import { panicDataFromHubMetrics } from "../utils/resolveLatestPanicMetrics.js"
import { resolveCycleHistoryRows } from "../utils/panicHistoryRows.js"
import {
  latestCollectedHistoryRow,
  panicAsOfDate,
  resolveLivePanicData,
} from "../utils/panicDataFreshness.js"
import { fetchDailyBottomBuySnapshot } from "../utils/dailyBottomBuyApi.js"
import { fetchPanicHubLatestOptional } from "../config/api.js"
import { fetchEquityDailyBottomBuy } from "../utils/equityDailyBottomBuyApi.js"
import { kstCalendarKey } from "../utils/formatDataAge.js"
import { resolveOfficialPanicScore } from "../panic/panicOfficialScore.js"
import { resolvePanicDataQuality } from "../panic/panicDataQuality.js"

const EQUITY_HOME_SYMBOL = "AMZN"

function formatKrw(n) {
  if (n == null || !Number.isFinite(n)) return "—"
  return `${Math.round(n).toLocaleString("ko-KR")}원`
}

function formatSignedPct(n) {
  if (n == null || !Number.isFinite(n)) return "—"
  const sign = n > 0 ? "+" : ""
  return `${sign}${n.toFixed(1)}%`
}

function InsightPortfolioCard() {
  const { isLoggedOut, authReady, isLoading } = useMembership()
  const { portfolio, cashAmount, isLoggedIn } = usePortfolioHoldings()

  const card = useMemo(() => {
    if (!authReady || isLoading) {
      return {
        mode: "loading",
        title: "내 포트폴리오",
        subtitle: "보유 현황과 수익률",
        body: "로그인 상태 확인 중…",
        showNumbers: false,
      }
    }
    return buildInsightPortfolioCard(portfolio, isLoggedIn && !isLoggedOut, cashAmount)
  }, [authReady, isLoading, portfolio, isLoggedIn, isLoggedOut, cashAmount])

  return (
    <Link to="/portfolio" className="yds-insight-card yds-insight-card--portfolio" data-section="portfolio">
      <header className="yds-insight-card__head">
        <span className="yds-insight-card__icon yds-insight-card__icon--pink" aria-hidden>
          ◐
        </span>
        <div>
          <h2 className="yds-insight-card__title">{card.title}</h2>
          <p className="yds-insight-card__sub">{card.subtitle}</p>
        </div>
      </header>

      {card.mode === "ready" && card.showNumbers ? (
        <>
          <p className="yds-insight-card__return-label">총 수익률</p>
          <p
            className={[
              "yds-insight-card__return",
              card.totalReturnPct != null && card.totalReturnPct >= 0 ? "is-up" : "is-down",
            ].join(" ")}
          >
            {formatSignedPct(card.totalReturnPct)}
          </p>
          {card.unrealizedPnl != null ? (
            <p className="yds-insight-card__pnl">
              평가손익 {formatKrw(card.unrealizedPnl)}
            </p>
          ) : null}
          <div className="yds-insight-card__spark" aria-hidden>
            <svg viewBox="0 0 120 36" preserveAspectRatio="none">
              <path
                d="M0 28 C20 26, 28 22, 40 18 S60 8, 75 12 S100 22, 120 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
          </div>
          <dl className="yds-insight-card__foot-stats">
            <div>
              <dt>보유</dt>
              <dd>{card.holdingCount}종</dd>
            </div>
            <div>
              <dt>평가금액</dt>
              <dd>{formatKrw(card.totalValue)}</dd>
            </div>
            <div>
              <dt>현금비중</dt>
              <dd>{card.cashPct != null ? `${card.cashPct}%` : "—"}</dd>
            </div>
          </dl>
        </>
      ) : (
        <div className="yds-insight-card__empty">
          <p className="yds-insight-card__body">{card.body}</p>
          <p className="yds-insight-card__empty-hint">
            실제 보유 종목이 있을 때만 수익률·평가금액을 표시합니다.
          </p>
        </div>
      )}
      <span className="yds-insight-card__cta">
        {card.mode === "guest" ? "로그인 · 포트폴리오" : "포트폴리오 열기"}
      </span>
    </Link>
  )
}

export default function YdsHomePage() {
  const storeRows = useAppDataStore((s) => s.cycleMetricHistory)
  const deskPanic = useAppDataStore((s) => s.deskResolvedPanicData)
  const hubPanic = useAppDataStore((s) => s.hubPanicMetrics)
  const storePanic = usePanicStore((s) => s.panicData)

  const [creditModel, setCreditModel] = useState(null)
  const [creditState, setCreditState] = useState("loading")
  const [coreRisk, setCoreRisk] = useState(null)
  const [coreState, setCoreState] = useState("loading")
  const [etfPayload, setEtfPayload] = useState(null)
  const [etfState, setEtfState] = useState("loading")
  const [equityPayload, setEquityPayload] = useState(null)
  const [equityState, setEquityState] = useState("loading")

  const history = useMemo(
    () => resolveCycleHistoryRows(mergeCycleRows(storeRows ?? [], [])),
    [storeRows],
  )
  const latestCycleRow = latestCollectedHistoryRow(history)

  const historyPanic = useMemo(() => {
    if (!latestCycleRow) return null
    const panic = panicDataFromCycleRow(latestCycleRow)
    const rowDate = String(latestCycleRow.date ?? "").slice(0, 10)
    if (panic) {
      return {
        ...latestCycleRow,
        ...panic,
        date: /^\d{4}-\d{2}-\d{2}$/.test(rowDate) ? rowDate : latestCycleRow.date,
      }
    }
    return latestCycleRow
  }, [latestCycleRow])

  const [liveHub, setLiveHub] = useState(null)
  useEffect(() => {
    let cancelled = false
    let refreshing = false
    const load = async () => {
      if (refreshing) return
      refreshing = true
      try {
        const data = await fetchPanicHubLatestOptional({ debugLog: false })
        if (!cancelled && data && data.__emergency !== true) setLiveHub(data)
      } finally {
        refreshing = false
      }
    }
    void load()
    const timer = setInterval(() => {
      void load()
    }, 30000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  const panicData = useMemo(() => {
    const source = liveHub ?? hubPanic
    const hubTriad = panicDataFromHubMetrics(source)
    if (hubTriad) {
      const date = String(source?.updatedAt ?? source?.date ?? "").slice(0, 10)
      return {
        ...source,
        ...hubTriad,
        date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : hubTriad.date ?? null,
      }
    }
    return resolveLivePanicData(historyPanic, deskPanic ?? hubPanic, storePanic)
  }, [liveHub, historyPanic, deskPanic, hubPanic, storePanic])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const dto = await loadCreditCycleUiModel()
        if (!cancelled) {
          setCreditModel(dto)
          setCreditState("ready")
        }
      } catch {
        if (!cancelled) {
          setCreditModel(null)
          setCreditState("error")
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const model = await loadCoreRiskProductModel()
        if (!cancelled) {
          setCoreRisk(model?.core_risk || null)
          setCoreState("ready")
        }
      } catch {
        if (!cancelled) {
          setCoreRisk(null)
          setCoreState("error")
        }
      }
    })()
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
    fetchEquityDailyBottomBuy(EQUITY_HOME_SYMBOL, { signal: ctrl.signal })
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

  const fear = useMemo(() => buildHomeFearSummary(panicData), [panicData])
  const credit = useMemo(() => {
    if (creditState === "loading") {
      return { ...buildHomeCreditSummary(null), loading: true, ready: false }
    }
    return buildHomeCreditSummary(creditModel)
  }, [creditModel, creditState])

  const etf = useMemo(() => {
    if (etfState === "loading") {
      return {
        ...buildHomeEtfDbbSummary(null),
        loading: true,
        statusKind: "LOADING",
        message: "로딩 중…",
        candidateDisplay: "…",
        watchDisplay: "…",
      }
    }
    if (etfState === "error") {
      return {
        ...buildHomeEtfDbbSummary(null),
        statusKind: "NO_DATA",
        message: "조회 실패 · 데이터 없음",
        candidateDisplay: "—",
        watchDisplay: "—",
      }
    }
    return buildHomeEtfDbbSummary(etfPayload)
  }, [etfPayload, etfState])

  const equity = useMemo(() => {
    if (equityState === "loading") {
      return {
        ...buildHomeEquityDbbSummary(null),
        loading: true,
        statusKind: "LOADING",
        message: "로딩 중…",
      }
    }
    if (equityState === "error") {
      return {
        ...buildHomeEquityDbbSummary(null),
        statusKind: "NO_DATA",
        message: "조회 실패 · 데이터 없음",
      }
    }
    return buildHomeEquityDbbSummary(equityPayload)
  }, [equityPayload, equityState])

  const todayKst = kstCalendarKey(new Date())
  const fearAsOf = homeDayKey(panicAsOfDate(panicData) || fear.asOf)
  const creditAsOf = homeDayKey(coreRisk?.as_of || credit.asOf)
  const coreRetrievalAsOf = homeDayKey(coreRisk?.retrieval_date)
  const coreFreshness = coreRisk?.as_of_integrity?.freshness || null
  const coreFreshnessKo = coreRisk?.as_of_integrity?.labels?.freshness_ko || null
  const etfAsOf = homeDayKey(etf.asOf)
  const coverageDomains =
    coreRisk?.confidence?.coverage_domains != null &&
    Number.isFinite(Number(coreRisk.confidence.coverage_domains))
      ? Number(coreRisk.confidence.coverage_domains)
      : credit?.coverageDomains != null && Number.isFinite(Number(credit.coverageDomains))
        ? Number(credit.coverageDomains)
        : null
  const coverageSummary =
    coverageDomains != null ? `${Math.round(coverageDomains)}/3` : credit.coverageDisplay || "—"

  const panicQuality = useMemo(() => resolvePanicDataQuality(panicData), [panicData])
  const panicScore = useMemo(() => resolveOfficialPanicScore(panicData), [panicData])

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
        panicQualityStatus: panicQuality.qualityStatus,
      }),
    [fear, credit, fearAsOf, creditAsOf, todayKst, etf, equity, coreRisk, panicScore, panicQuality],
  )

  const headerAsOf = useMemo(
    () =>
      buildHomeHeaderAsOfLabel({
        fearAsOf,
        creditAsOf,
        etfAsOf,
        today: todayKst,
      }),
    [fearAsOf, creditAsOf, etfAsOf, todayKst],
  )

  const panicGauge = useMemo(
    () => buildPanicPositionGaugeModel(panicData, fearAsOf),
    [panicData, fearAsOf],
  )

  const rCore =
    coreRisk?.R_core != null && Number.isFinite(Number(coreRisk.R_core))
      ? Number(coreRisk.R_core)
      : null
  const coreUncalibrated =
    coreRisk?.calibration_status === "NOT_CALIBRATED" || !coreRisk?.risk_grade

  /** Task 210 — no combined CORE+PANIC market score / gauge */
  const marketCycleModel = useMemo(() => buildMarketCyclePositionModel(), [])

  const heroCopy = useMemo(
    () => buildInsightHeroCopy(credit, panicGauge, etf, coreRisk),
    [credit, panicGauge, etf, coreRisk],
  )
  const statusPills = useMemo(
    () => buildInsightStatusPills(credit, panicGauge, etf, coreRisk),
    [credit, panicGauge, etf, coreRisk],
  )
  const creditStages = useMemo(
    () => buildInsightCreditStageBar(credit, coreRisk),
    [credit, coreRisk],
  )
  const phaseGuide = useMemo(
    () => buildInsightPhaseGuide(credit, panicGauge, coreRisk),
    [credit, panicGauge, coreRisk],
  )

  const aiLine = judgment.deferred
    ? judgment.headline
    : `${judgment.headline}${judgment.lines[0] ? ` ${judgment.lines[0]}` : ""}`.trim()
  const aiGuidance = judgment.guidance || null
  const dataTrustLabel = judgment.trust?.data_trust_label || "축별 독립 확인 · 합산 점수 없음"

  return (
    <div className="yds-insight yds-insight--v162" data-page="yds-insight-home" data-task="210">
      <header className="yds-insight__top" data-section="home-header">
        <div className="yds-insight__top-text">
          <p className="yds-insight__brand">YDS INSIGHT</p>
          <h1 className="yds-insight__title">YDS 인사이트</h1>
          <p className="yds-insight__lead">
            시장 심리·밸류 위치 · 중장기 신용 · 단기 Panic · 저점 매수를 분리해 진단합니다. 미래를
            예측하지 않습니다.
          </p>
        </div>
        <div className="yds-insight__stamp" title={headerAsOf.text}>
          <span className="yds-insight__stamp-ico" aria-hidden>
            ▣
          </span>
          <span>
            미국장 종가 기준
            {fearAsOf || creditAsOf || etfAsOf
              ? ` · 관측 ${[creditAsOf && `신용 ${creditAsOf}`, fearAsOf && `공포 ${fearAsOf}`, etfAsOf && `ETF ${etfAsOf}`]
                  .filter(Boolean)
                  .join(" · ")}`
              : ` · ${headerAsOf.text}`}
          </span>
        </div>
      </header>

      <section className="yds-insight__hero yds-insight__hero--cycle" aria-label="시장 사이클 위치" data-section="home-position">
        <YdsMarketCycleWave model={marketCycleModel} />
        <ul className="yds-insight__pills" aria-label="축별 상태 · 합산 없음">
          {statusPills.map((pill) => (
            <li key={pill.id} className={`yds-insight__pill is-${pill.tone}`}>
              <span className="yds-insight__pill-label">{pill.label}</span>
              <span className="yds-insight__pill-value">{pill.value}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="yds-insight__diagnose" aria-label="시장 진단 · CORE와 Panic">
        <p className="yds-insight__band-label">시장 진단 · 중장기 위험과 단기 공포</p>
        <div className="yds-insight__tri yds-insight__tri--diagnose">
          <Link to="/credit-cycle" className="yds-insight-card" data-section="credit">
            <header className="yds-insight-card__head">
              <span className="yds-insight-card__icon yds-insight-card__icon--gold" aria-hidden>
                ◆
              </span>
              <div>
                <h2 className="yds-insight-card__title">CORE 중장기 진단</h2>
                <p className="yds-insight-card__sub">신용·유동성 위험 · Panic과 합산 없음</p>
              </div>
            </header>

            <ol className="yds-insight-stages" aria-label="신용 위험 단계">
              {creditStages.map((stage) => (
                <li key={stage.id} className={stage.active ? "is-active" : ""}>
                  <span>{stage.label}</span>
                </li>
              ))}
            </ol>

            {coreState === "loading" || credit.loading ? (
              <p className="yds-insight-card__body">로딩 중…</p>
            ) : (
              <dl className="yds-insight-rows">
                <div>
                  <dt>CORE 참고 점수</dt>
                  <dd>
                    {rCore != null ? `${rCore}/100` : "미확정"}
                  </dd>
                </div>
                <div>
                  <dt>신용 사이클 위치</dt>
                  <dd>{coreUncalibrated ? "미확정" : heroCopy.phaseLabel || credit.regimeDisplay || "—"}</dd>
                </div>
                <div>
                  <dt>영역 확보</dt>
                  <dd>{coverageSummary}</dd>
                </div>
                <div>
                  <dt>데이터</dt>
                  <dd>
                    {coreUncalibrated ? "미보정 · 참고" : credit.pitLabel || "확인"}
                    {creditAsOf ? ` · 관측 ${creditAsOf}` : " · 관측일 미확인"}
                    {coreRetrievalAsOf && coreRetrievalAsOf !== creditAsOf
                      ? ` · 수집 ${coreRetrievalAsOf}`
                      : ""}
                    {coreFreshness && coreFreshness !== "CURRENT"
                      ? ` · ${coreFreshnessKo || coreFreshness}`
                      : ""}
                  </dd>
                </div>
              </dl>
            )}
            <p className="yds-insight-card__note">미보정 · 공식 투자 위험 점수 아님 · 신용 사이클 위치 확정에 사용하지 않음</p>
            <p className="yds-insight-card__note">단기 공포·DBB와 합산하지 않음</p>
            <span className="yds-insight-card__cta">신용 사이클 상세</span>
          </Link>

          <Link to="/market-analysis" className="yds-insight-card" data-section="panic">
            <header className="yds-insight-card__head">
              <span className="yds-insight-card__icon yds-insight-card__icon--violet" aria-hidden>
                ◈
              </span>
              <div>
                <h2 className="yds-insight-card__title">Panic 단기 진단</h2>
                <p className="yds-insight-card__sub">단기 충격 · VIX · CNN · Put/Call만</p>
              </div>
            </header>

            {panicScore == null ? (
              <p className="yds-insight-card__body">
                {panicQuality.qualityStatus === "DEGRADED"
                  ? "제한적 참고 · DEGRADED · 공식 점수 미제공"
                  : panicQuality.qualityStatus === "BLOCKED" &&
                      (String(panicQuality.qualityReason || "").startsWith("missing:") ||
                        panicQuality.qualityReason === "no_snapshot")
                    ? "입력 누락 · BLOCKED_MISSING_INPUT · 점수 미확정"
                    : panicQuality.qualityStatus === "BLOCKED"
                      ? `분석 불가 · BLOCKED · ${panicQuality.qualityReason || "차단"}`
                      : fear.vix.missing ||
                          fear.cnn.missing ||
                          fear.putCall.missing ||
                          fear.putCall.ok === false
                        ? "입력 누락 · BLOCKED_MISSING_INPUT · 점수 미확정"
                        : "점수 미확정 · 합산·대체 없음"}
              </p>
            ) : panicQuality.qualityStatus === "CAUTION" ? (
              <p className="yds-insight-card__body">분석 가능 · CAUTION · 데이터 주의</p>
            ) : null}

            <dl className="yds-insight-rows">
              <div>
                <dt>Panic V2</dt>
                <dd>{panicScore == null ? "미확정" : `${panicScore}/100`}</dd>
              </div>
              <div>
                <dt>품질</dt>
                <dd>{panicQuality.qualityStatus}</dd>
              </div>
              <div>
                <dt>VIX</dt>
                <dd>
                  {fear.vix.display}
                  {fear.vix.missing ? " · 누락" : ""}
                  {panicQuality.metrics?.vix?.asOf ? ` · ${panicQuality.metrics.vix.asOf}` : ""}
                </dd>
              </div>
              <div>
                <dt>CNN F&amp;G</dt>
                <dd>
                  {fear.cnn.display}
                  {fear.cnn.missing ? " · 누락" : ""}
                  {panicQuality.metrics?.fearGreed?.asOf
                    ? ` · ${panicQuality.metrics.fearGreed.asOf}`
                    : ""}
                </dd>
              </div>
              <div>
                <dt>Put/Call</dt>
                <dd>
                  {fear.putCall.display}
                  {fear.putCall.ok === false || fear.putCall.missing ? " · 누락" : ""}
                  {panicQuality.metrics?.putCall?.asOf
                    ? ` · ${panicQuality.metrics.putCall.asOf}`
                    : ""}
                  {panicQuality.referenceMetrics?.putCall
                    ? ` · 참고 ${panicQuality.referenceMetrics.putCall.value} (${panicQuality.referenceMetrics.putCall.asOf})`
                    : ""}
                </dd>
              </div>
            </dl>
            <p className="yds-insight-card__note">
              HY/BBB 미포함 · 관측 {fearAsOf || "—"} · {panicQuality.labels?.status_ko || ""}
            </p>
            <span className="yds-insight-card__cta">시장 분석 상세</span>
          </Link>
        </div>
      </section>

      <section className="yds-insight__execute" aria-label="매수 전략 · DBB">
        <p className="yds-insight__band-label">매수 전략 · 진단 환경 안의 저점 매수 기회</p>
        <div className="yds-insight__tri yds-insight__tri--execute">
          <section className="yds-insight-card" data-section="dbb" aria-label="저점 매수 신호">
            <header className="yds-insight-card__head">
              <span className="yds-insight-card__icon yds-insight-card__icon--violet" aria-hidden>
                ◎
              </span>
              <div>
                <h2 className="yds-insight-card__title">DBB 저점 매수</h2>
                <p className="yds-insight-card__sub">실행 전략 · N/4 · 위험 점수 상쇄 없음</p>
              </div>
            </header>
            <ul className="yds-insight-signals">
              <li>
                <Link to="/daily-bottom-buy?tab=etf" className="yds-insight-signal">
                  <span className="yds-insight-signal__label">ETF 후보 (N/4≥3)</span>
                  <span className="yds-insight-signal__value">
                    {etf.loading
                      ? "로딩…"
                      : etf.statusKind === "NO_DATA"
                        ? "—"
                        : `${etf.candidateDisplay ?? etf.candidateCount}건`}
                  </span>
                </Link>
              </li>
              <li>
                <Link to="/daily-bottom-buy?tab=etf" className="yds-insight-signal is-green">
                  <span className="yds-insight-signal__label">관심 (2/4)</span>
                  <span className="yds-insight-signal__value">
                    {etf.loading
                      ? "로딩…"
                      : etf.statusKind === "NO_DATA"
                        ? "—"
                        : `${etf.watchDisplay ?? etf.watchCount}건`}
                  </span>
                </Link>
              </li>
              <li>
                <Link to="/equity-daily-bottom-buy" className="yds-insight-signal is-blue">
                  <span className="yds-insight-signal__label">개별 종목 DBB</span>
                  <span className="yds-insight-signal__value">
                    {equity.loading ? "로딩…" : equity.message || "확인"}
                  </span>
                </Link>
              </li>
            </ul>
            <p className="yds-insight-card__note">
              {etf.message || "매수 신호 ≠ 실제 매수"} · 자동 주문 없음
              {etf.observationAsOf
                ? ` · 관측 ${etf.observationAsOf}`
                : etfAsOf
                  ? ` · 기준 ${etfAsOf}`
                  : ""}
              {etf.source ? ` · ${etf.source}` : ""}
            </p>
            <p className="yds-insight-card__note">
              CORE·Panic 위험을 상쇄하지 않음 · 신호와 매수 기록은 분리
            </p>
            <Link to="/daily-bottom-buy?tab=etf" className="yds-insight-card__cta">
              ETF 저점 매수 상세
            </Link>
          </section>

          <PortfolioStateProvider>
            <InsightPortfolioCard />
          </PortfolioStateProvider>
        </div>
      </section>

      <section className="yds-insight__ai" aria-label="AI 오늘의 한 줄 판단" data-section="home-judgment">
        <span className="yds-insight__ai-ico" aria-hidden>
          ✦
        </span>
        <div className="yds-insight__ai-body">
          <p className="yds-insight__ai-kicker">AI 오늘의 한 줄 판단</p>
          <p className="yds-insight__ai-text">{aiLine}</p>
          {aiGuidance ? (
            <p className="yds-insight__ai-guidance">행동 가이드 · {aiGuidance}</p>
          ) : null}
          <p className="yds-insight__ai-trust">{dataTrustLabel}</p>
        </div>
      </section>

      <section className="yds-insight__bottom" aria-label="보조 정보">
        <article className="yds-insight-panel">
          <h3 className="yds-insight-panel__title">시장 국면 및 전략 가이드</h3>
          <ol className="yds-insight-chevrons">
            {phaseGuide.steps.map((step) => (
              <li key={step.id} className={step.active ? "is-active" : ""}>
                {step.label}
              </li>
            ))}
          </ol>
          <p className="yds-insight-panel__meta">현재 시장 국면: {phaseGuide.currentLabel}</p>
          <p className="yds-insight-panel__body">{phaseGuide.strategy}</p>
          <p className="yds-insight-panel__meta">개념 안내용 단계이며 자동 주문 신호가 아닙니다.</p>
        </article>

        <article className="yds-insight-panel">
          <h3 className="yds-insight-panel__title">주요 시장 지표</h3>
          <dl className="yds-insight-metrics">
            <div>
              <dt>VIX</dt>
              <dd>
                <span>{fear.vix.display}</span>
                <em className={`yds-insight-metric-badge is-${fear.vix.missing ? "muted" : "neutral"}`}>
                  {fear.vix.missing ? "대기" : "관측"}
                </em>
              </dd>
            </div>
            <div>
              <dt>CNN Fear &amp; Greed</dt>
              <dd>
                <span>{fear.cnn.display}</span>
                <em className={`yds-insight-metric-badge is-${fear.cnn.missing ? "muted" : "neutral"}`}>
                  {fear.cnn.missing ? "대기" : "관측"}
                </em>
              </dd>
            </div>
            <div>
              <dt>Put/Call Ratio</dt>
              <dd>
                <span>{fear.putCall.display}</span>
                <em
                  className={`yds-insight-metric-badge is-${
                    fear.putCall.ok === false || fear.putCall.missing ? "muted" : "neutral"
                  }`}
                >
                  {fear.putCall.ok === false || fear.putCall.missing ? "대기" : "관측"}
                </em>
              </dd>
            </div>
          </dl>
          <p className="yds-insight-panel__meta">
            관측 {fearAsOf || "—"} · HY/BBB 미포함 · 패닉 3지표만
          </p>
        </article>

        <article className="yds-insight-panel">
          <h3 className="yds-insight-panel__title">최근 업데이트 및 리포트</h3>
          <ul className="yds-insight-updates">
            <li>
              <Link to="/ai-daily-report">
                <span>AI 투자 리포트</span>
                <em>열기</em>
              </Link>
            </li>
            <li>
              <Link to="/strategy-validation">
                <span>연구 · 전략 검증</span>
                <em>열기</em>
              </Link>
            </li>
            <li>
              <Link to="/credit-cycle">
                <span>신용 사이클</span>
                <em>{creditAsOf || "상세"}</em>
              </Link>
            </li>
          </ul>
        </article>
      </section>
    </div>
  )
}

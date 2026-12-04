import { useEffect, useMemo, useState } from "react"
import {
  BUY_STRATEGY_PHASE_STEPS,
  buildBuyStrategyTodaySummary,
  resolveBuyStrategyPhaseId,
} from "../../content/ydsBuyStrategyContent.js"
import { useBuyStrategyPanicData } from "../../hooks/useBuyStrategyPanicData.js"
import { loadCreditCycleUiModel } from "../../credit-cycle/creditCycleBridge.js"
import { buildCreditPositionGaugeModel } from "../../content/ydsPositionGaugeModel.js"
import { REGIME_SHORT_KO } from "../../credit-cycle/creditCycleContent.js"
import { fetchDailyBottomBuySnapshot } from "../../utils/dailyBottomBuyApi.js"
import { resolveBuyStrategyHeaderAsOf } from "../../utils/dailyBottomBuyHeaderAsOf.js"
import {
  DBB_SIGNAL_EQUITY_UNIVERSE,
  DBB_SIGNAL_ETF_UNIVERSE,
  readDbbSignalDailyHistory,
  saveDbbSignalDay,
} from "../../utils/dbbSignalDailyHistory.js"
import PanicV2TrendPanel from "./PanicV2TrendPanel.jsx"
import {
  applyEquityDailyBottomBuyAccess,
  fetchEquityDailyBottomBuy,
} from "../../utils/equityDailyBottomBuyApi.js"
import { selectEquityBuyCandidates } from "../../utils/equityDailyBottomBuyCandidates.js"
import { fetchUsStockIndicatorsBatch } from "../../utils/stockIndicatorsApi.js"
import { formatOneMonthReturn, oneMonthCloseReturnPct } from "../../utils/oneMonthCloseReturn.js"
import { useMembership } from "../../context/MembershipContext.jsx"

function returnTone(label) {
  if (!label || label === "—") return ""
  if (String(label).startsWith("-")) return "is-down"
  if (String(label).startsWith("+")) return "is-up"
  return ""
}

function signalMeta(count, ok) {
  if (!ok || count == null) return { id: "wait", label: "대기", pill: "wait" }
  if (count >= 4) return { id: "strong", label: "강한 저점", pill: "strong" }
  if (count >= 3) return { id: "zone", label: "매수 구간", pill: "zone" }
  return { id: "wait", label: "대기", pill: "wait" }
}

function CountValue({ ready, value }) {
  if (!ready) return "…"
  if (value == null) return "—"
  return String(value)
}

/**
 * 패닉 매수 중심 첫 화면. 신용 사이클 UI 없음. 실엔진만.
 */
export default function DbbPanicBuyDashboard({ onOpenTab }) {
  const { detailAccess, authReady, isLoading: membershipLoading } = useMembership()
  const analysisAllowed = detailAccess === true
  const panic = useBuyStrategyPanicData()

  const [etfPayload, setEtfPayload] = useState(null)
  const [etfState, setEtfState] = useState("loading")
  const [etfFilter, setEtfFilter] = useState("all")
  const [equityFilter, setEquityFilter] = useState("all")
  const [equityViews, setEquityViews] = useState(null)
  const [equityState, setEquityState] = useState("loading")
  const [creditModel, setCreditModel] = useState(null)
  const [creditState, setCreditState] = useState("loading")
  const [returnBySymbol, setReturnBySymbol] = useState({})
  const [signalHistory, setSignalHistory] = useState(() => readDbbSignalDailyHistory())

  useEffect(() => {
    if (!authReady || membershipLoading) return undefined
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
  }, [authReady, membershipLoading])

  useEffect(() => {
    if (!authReady || membershipLoading) return undefined
    const ctrl = new AbortController()
    let cancelled = false
    setEquityState("loading")

    ;(async () => {
      try {
        const seed = await fetchEquityDailyBottomBuy("AMZN", { signal: ctrl.signal })
        const gatedSeed = applyEquityDailyBottomBuyAccess(seed, analysisAllowed)
        const symbols = (gatedSeed?.universe || []).map((row) => row.symbol).filter(Boolean)
        if (!symbols.length) {
          if (!cancelled) {
            setEquityViews([])
            setEquityState("ready")
          }
          return
        }

        const views = new Array(symbols.length).fill(null)
        const cursor = { i: 0 }
        async function worker() {
          while (cursor.i < symbols.length) {
            const index = cursor.i
            cursor.i += 1
            const sym = symbols[index]
            try {
              const json = await fetchEquityDailyBottomBuy(sym, { signal: ctrl.signal })
              const gated = applyEquityDailyBottomBuyAccess(json, analysisAllowed)
              views[index] = gated?.view || null
            } catch (err) {
              if (ctrl.signal.aborted) throw err
              views[index] = null
            }
          }
        }
        await Promise.all(Array.from({ length: Math.min(6, symbols.length) }, () => worker()))
        if (!cancelled && !ctrl.signal.aborted) {
          setEquityViews(views.filter(Boolean))
          setEquityState("ready")
        }
      } catch (err) {
        if (cancelled || ctrl.signal.aborted || err?.name === "AbortError") return
        setEquityViews([])
        setEquityState("error")
      }
    })()

    return () => {
      cancelled = true
      ctrl.abort()
    }
  }, [authReady, membershipLoading, analysisAllowed])

  useEffect(() => {
    let cancelled = false
    setCreditState("loading")
    loadCreditCycleUiModel()
      .then((dto) => {
        if (!cancelled) {
          setCreditModel(dto)
          setCreditState("ready")
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCreditModel(null)
          setCreditState("error")
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const returnSymbols = useMemo(() => {
    const etf = (Array.isArray(etfPayload?.all) ? etfPayload.all : []).map((card) => card?.symbol)
    const equity = (Array.isArray(equityViews) ? equityViews : []).map((view) => view?.symbol)
    return [...new Set([...etf, ...equity].map((symbol) => String(symbol || "").trim()).filter(Boolean))]
  }, [etfPayload, equityViews])

  useEffect(() => {
    if (!returnSymbols.length) return undefined
    const ctrl = new AbortController()
    let cancelled = false
    fetchUsStockIndicatorsBatch({ codes: returnSymbols.slice(0, 40), signal: ctrl.signal })
      .then((batch) => {
        if (cancelled) return
        const next = {}
        for (const symbol of returnSymbols) {
          const row = batch?.results?.[symbol]
          next[symbol] = oneMonthCloseReturnPct(row?.chart?.bars)
        }
        setReturnBySymbol(next)
      })
      .catch((err) => {
        if (cancelled || err?.name === "AbortError") return
        setReturnBySymbol({})
      })
    return () => {
      cancelled = true
      ctrl.abort()
    }
  }, [returnSymbols])

  const etfRows = useMemo(() => {
    const all = Array.isArray(etfPayload?.all) ? etfPayload.all : []
    return all.map((card) => {
      const count = Number(card?.count)
      const ok = Boolean(card?.ok)
      const sig = signalMeta(count, ok)
      return {
        symbol: card.symbol,
        theme: card.themeShort || card.theme || card.sector || "—",
        dbb: ok && Number.isFinite(count) ? `${count}/4` : "—",
        signal: sig,
        returnLabel: formatOneMonthReturn(returnBySymbol[card.symbol]),
      }
    })
  }, [etfPayload, returnBySymbol])

  const etfStrong = useMemo(() => etfRows.filter((r) => r.signal.id === "strong"), [etfRows])
  const etfZone = useMemo(() => etfRows.filter((r) => r.signal.id === "zone"), [etfRows])
  const etfBuyCount = etfState === "ready" ? etfStrong.length + etfZone.length : null
  const etfVisible = useMemo(() => {
    if (etfFilter === "strong") return etfStrong
    if (etfFilter === "zone") return etfZone
    return etfRows
  }, [etfFilter, etfRows, etfStrong, etfZone])

  const equityRows = useMemo(() => {
    const list = Array.isArray(equityViews) ? equityViews : []
    return list.map((view) => {
      const count = Number(view?.score)
      const ok = Boolean(view?.ok)
      const sig = signalMeta(count, ok)
      return {
        symbol: view.symbol,
        name: view.name || view.symbol,
        sector: view.group || view.sector || "—",
        dbb: ok && Number.isFinite(count) ? `${count}/4` : "—",
        signal: sig,
        returnLabel: formatOneMonthReturn(returnBySymbol[view.symbol]),
      }
    })
  }, [equityViews, returnBySymbol])

  const equityCandidates = useMemo(() => {
    const list = Array.isArray(equityViews) ? equityViews : []
    return selectEquityBuyCandidates(
      list,
      list.map((v) => v.symbol),
    )
  }, [equityViews])

  const equityStrong = useMemo(() => equityRows.filter((r) => r.signal.id === "strong"), [equityRows])
  const equityZone = useMemo(() => equityRows.filter((r) => r.signal.id === "zone"), [equityRows])
  const equityBuyCount = equityState === "ready" ? equityCandidates.length : null
  const equityVisible = useMemo(() => {
    if (equityFilter === "strong") return equityStrong
    if (equityFilter === "zone") return equityZone
    return equityRows
  }, [equityFilter, equityRows, equityStrong, equityZone])

  useEffect(() => {
    if (etfState !== "ready" || equityState !== "ready") return
    if (etfRows.length !== DBB_SIGNAL_ETF_UNIVERSE || equityRows.length !== DBB_SIGNAL_EQUITY_UNIVERSE) return
    const asOf = resolveBuyStrategyHeaderAsOf(etfPayload)
    if (asOf.kind !== "observation" || !asOf.asOf) return
    setSignalHistory(
      saveDbbSignalDay({
        date: asOf.asOf,
        strong: etfStrong.length + equityStrong.length,
        zone: etfZone.length + equityZone.length,
      }),
    )
  }, [etfState, equityState, etfRows.length, equityRows.length, etfPayload, etfStrong, etfZone, equityStrong, equityZone])

  const panicCountReady = !(panic.loading || (panic.apiState === "loading" && !panic.panicData && !panic.displayPanic))
  const panicBuyCount = !panicCountReady
    ? null
    : panic.score == null
      ? null
      : panic.dca?.stage > 0
        ? panic.dca.stage
        : 0

  const phaseId = resolveBuyStrategyPhaseId(panic.score)
  const today = useMemo(
    () =>
      buildBuyStrategyTodaySummary({
        score: panic.score,
        dca: panic.dca,
        etfCount: etfBuyCount,
        equityCount: equityBuyCount,
        etfReady: etfState === "ready",
        equityReady: equityState === "ready",
      }),
    [panic.score, panic.dca, etfBuyCount, equityBuyCount, etfState, equityState],
  )

  const scoreReady = panic.score != null && Number.isFinite(Number(panic.score))
  const volatilityPass = panic.vix != null && Number(panic.vix) >= 25
  const sentimentPass = panic.cnn != null && Number(panic.cnn) <= 25
  const panicChecks = [
    {
      id: "score",
      label: scoreReady ? `패닉 점수 ${Math.round(Number(panic.score))}/100` : "패닉 점수 판단 유보",
      pass: scoreReady && Number(panic.score) >= 50,
    },
    {
      id: "volatility",
      label: volatilityPass ? "변동성 조건 충족" : "변동성 조건 미충족",
      pass: volatilityPass,
    },
    {
      id: "sentiment",
      label: sentimentPass ? "심리 조건 충족" : "심리 조건 미충족",
      pass: sentimentPass,
    },
  ]
  const gaugeModel = panic.gauge
    ? {
        ...panic.gauge,
        emptyHint: "세 핵심 지표가 모두 있어야 점수를 표시합니다.",
        footnotes: ["신용 사이클과 합산하지 않음"],
      }
    : null
  const creditGauge = buildCreditPositionGaugeModel(
    creditState === "loading"
      ? { loading: true }
      : creditModel
        ? {
            cci: creditModel.cci,
            cciDisplay: creditModel.cci == null ? "—" : String(creditModel.cci),
            regime: creditModel.regime?.id || creditModel.regime?.label || creditModel.regime || null,
            asOf: creditModel.asOf,
            hold: creditModel.hold,
            pitLabel: creditModel.pitLabel,
            statusLabel: creditModel.statusLabel,
            testSeedOnly: creditModel.testSeedOnly,
          }
        : null,
  )
  const creditRegime = creditGauge.stageLabel
  const creditTitle =
    creditState === "error"
      ? "조회 실패"
      : (creditRegime && REGIME_SHORT_KO[creditRegime]) || creditRegime || creditGauge.emptyLabel || "판단 유보"
  const creditBlurb =
    creditState === "error"
      ? "신용 사이클 결과를 불러오지 못했습니다."
      : creditGauge.stageBlurb || "공식 국면이 확정되지 않았습니다."

  const panicHeadline =
    panic.loading
      ? "패닉 지표를 불러오는 중입니다."
      : panic.dca?.stage >= 1
        ? "지금은 공포가 기회로 바뀌는 구간입니다."
        : panic.score == null
          ? "패닉지수 입력이 부족해 판단 유보입니다."
          : "패닉 분할매수 대기 구간입니다."

  const panicTrendRefreshKey = `${Array.isArray(panic.history) ? panic.history.length : 0}:${panic.asOf || ""}:${panic.score ?? "x"}`

  return (
    <div className="yds-bs-dash" aria-label="저점 매수 종합 대시보드">
      <section className="yds-bs-dash__row yds-bs-dash__row--top">
        <article className="yds-bs__card yds-bs-dash__panic">
          <div className="yds-bs-dash__panic-head">
            <h2>시장 패닉 지수</h2>
            <p className="yds-bs-dial__asof" title="관측 기준일">
              <span className="yds-bs-dial__clock" aria-hidden>
                ⏱
              </span>
              <span>{panic.asOf || gaugeModel?.asOf || "—"}</span>
            </p>
          </div>
          <div className="yds-bs-dial" data-ready={gaugeModel?.ready ? "true" : "false"}>
            <div
              className="yds-bs-dial__arc"
              style={{ "--yds-dial-deg": `${gaugeModel?.deg ?? 0}deg` }}
              aria-hidden
            />
            <div className="yds-bs-dial__read">
              <strong>
                {gaugeModel?.ready ? gaugeModel.scoreDisplay : "—"}
                <small>/100</small>
              </strong>
              <span>{gaugeModel?.stageLabel || gaugeModel?.emptyLabel || "판단 유보"}</span>
            </div>
          </div>
          <p className="yds-bs-dash__blurb">{gaugeModel?.stageBlurb || gaugeModel?.emptyHint || "점수 확인 중"}</p>
        </article>

        <article className="yds-bs__card yds-bs-dash__credit">
          <h2>신용 사이클</h2>
          <p className={`yds-bs-dash__status${creditGauge.ready ? " is-ready" : ""}`}>{creditTitle}</p>
          <p className="yds-bs-dash__blurb">{creditBlurb}</p>
          <p className="yds-bs__muted">신용 여건 · Panic과 합산하지 않음</p>
        </article>

        <article className="yds-bs__card">
          <h2>DBB 매수 기회 요약</h2>
          <div className="yds-bs-dash__counts">
            <button type="button" className="is-panic" onClick={() => onOpenTab?.("panic")}>
              <CountValue ready={panicCountReady} value={panicBuyCount} />
              <span>패닉 매수</span>
            </button>
            <button type="button" className="is-etf" onClick={() => onOpenTab?.("etf")}>
              <CountValue ready={etfState === "ready"} value={etfBuyCount} />
              <span>ETF 매수</span>
            </button>
            <button type="button" className="is-equity" onClick={() => onOpenTab?.("equity")}>
              <CountValue ready={equityState === "ready"} value={equityBuyCount} />
              <span>개별 종목</span>
            </button>
          </div>
        </article>
      </section>

      <section className="yds-bs-dash__row yds-bs-dash__row--trend" aria-label="패닉 역사 분석">
        <article className="yds-bs__card yds-bs-dash__trend-card">
          <PanicV2TrendPanel refreshKey={panicTrendRefreshKey} />
        </article>
      </section>

      <section className="yds-bs-dash__row yds-bs-dash__row--mid">
        <article className="yds-bs__card yds-bs-dash__story">
          <h2>패닉 매수</h2>
          <p className="yds-bs-dash__kicker">시장 공포 기반</p>
          <p className="yds-bs-dash__headline">{panicHeadline}</p>
          <p className="yds-bs-dash__blurb">
            패닉 점수가 매수 구간에 들어올 때 분할 매수를 검토합니다. 자동 주문은 없습니다.
          </p>
          <ul className="yds-bs__check-list">
            {panicChecks.map((row) => (
              <li key={row.id} className={row.pass ? "is-pass" : ""}>
                <span className="yds-bs__check-mark" aria-hidden>
                  {row.pass ? "✓" : "·"}
                </span>
                <span>{row.label}</span>
              </li>
            ))}
          </ul>
          <div className="yds-bs-dash__plan">
            <strong>{panic.dca?.stage >= 1 ? "실행 구간" : "매수 대기"}</strong>
            <p>{panic.dca?.bandLabel || "판단 유보"}</p>
            <span>
              {panic.dca?.stage >= 1
                ? `${panic.dca.addLabel} ${panic.dca.addPct}% · 누적 ${panic.dca.cumulativePct}%`
                : "분할 매수 조건 미충족"}
            </span>
          </div>
        </article>

        <article className="yds-bs__card">
          <h2>ETF 저점 매수</h2>
          <div className="yds-bs__filters" role="tablist" aria-label="ETF 필터">
            <button type="button" className={`yds-bs__filter${etfFilter === "all" ? " is-active" : ""}`} onClick={() => setEtfFilter("all")}>
              전체 {etfState === "ready" ? etfRows.length : "…"}
            </button>
            <button
              type="button"
              className={`yds-bs__filter${etfFilter === "strong" ? " is-active" : ""}`}
              onClick={() => setEtfFilter("strong")}
            >
              강한 저점 {etfState === "ready" ? etfStrong.length : "…"}
            </button>
            <button
              type="button"
              className={`yds-bs__filter${etfFilter === "zone" ? " is-active" : ""}`}
              onClick={() => setEtfFilter("zone")}
            >
              매수 구간 {etfState === "ready" ? etfZone.length : "…"}
            </button>
          </div>
          <SignalTable
            rows={(etfFilter === "all" ? etfVisible.slice(0, 6) : etfVisible).map((row) => ({
              key: row.symbol,
              name: row.symbol,
              meta: row.theme,
              dbb: row.dbb,
              signal: row.signal,
              returnLabel: row.returnLabel,
            }))}
            nameLabel="티커"
            metaLabel="테마"
            empty={etfState === "ready" ? "표시할 ETF 신호가 없습니다." : "ETF 데이터 준비 중…"}
          />
        </article>

        <article className="yds-bs__card">
          <h2>개별 종목 저점 매수</h2>
          <div className="yds-bs__filters" role="tablist" aria-label="개별 종목 필터">
            <button
              type="button"
              className={`yds-bs__filter${equityFilter === "all" ? " is-active" : ""}`}
              onClick={() => setEquityFilter("all")}
            >
              전체 {equityState === "ready" ? equityRows.length : "…"}
            </button>
            <button
              type="button"
              className={`yds-bs__filter${equityFilter === "strong" ? " is-active" : ""}`}
              onClick={() => setEquityFilter("strong")}
            >
              강한 저점 {equityState === "ready" ? equityStrong.length : "…"}
            </button>
            <button
              type="button"
              className={`yds-bs__filter${equityFilter === "zone" ? " is-active" : ""}`}
              onClick={() => setEquityFilter("zone")}
            >
              매수 구간 {equityState === "ready" ? equityZone.length : "…"}
            </button>
          </div>
          <SignalTable
            rows={(equityFilter === "all" ? equityVisible.slice(0, 6) : equityVisible.slice(0, 8)).map((row) => ({
              key: row.symbol,
              name: row.name,
              meta: row.sector,
              dbb: row.dbb,
              signal: row.signal,
              returnLabel: row.returnLabel,
            }))}
            nameLabel="종목"
            metaLabel="섹터"
            empty={equityState === "ready" ? "표시할 개별 종목 신호가 없습니다." : "개별 종목 스캔 중…"}
          />
        </article>
      </section>

      <section className="yds-bs-dash__row yds-bs-dash__row--bot">
        <article className="yds-bs__card">
          <h2>DBB 종합 신호 추이</h2>
          <div className="yds-bs-dash__legend">
            <span className="is-strong">강한 저점 (4/4)</span>
            <span className="is-zone">매수 구간 (3/4)</span>
          </div>
          <SignalTrend rows={signalHistory} />
        </article>

        <article className="yds-bs__card">
          <h2>시장 국면 및 투자 전략 가이드</h2>
          <ol className="yds-bs-dash__phases">
            {BUY_STRATEGY_PHASE_STEPS.map((step) => (
              <li key={step.id} className={`is-${step.tone}${phaseId === step.id ? " is-active" : ""}`}>
                <strong>
                  {step.label}
                  <small>{step.en}</small>
                </strong>
                <span>{step.blurb}</span>
              </li>
            ))}
          </ol>
        </article>

        <article className="yds-bs__card">
          <h2>오늘의 전략 요약</h2>
          <ul className="yds-bs-dash__today">
            {today.lines.map((line) => (
              <li key={line.id} className={line.ok ? "is-ok" : ""}>
                {line.text}
              </li>
            ))}
          </ul>
          <p className="yds-bs-dash__blurb">{today.strategy}</p>
        </article>
      </section>
    </div>
  )
}

function SignalTrend({ rows }) {
  if (!rows.length) {
    return (
      <p className="yds-bs-dash__empty">
        저장된 날짜별 DBB 신호 건수가 없습니다. 관측되지 않은 과거 추세는 표시하지 않습니다.
      </p>
    )
  }
  const max = Math.max(1, ...rows.flatMap((row) => [row.strong, row.zone]))
  return (
    <>
      <div className="yds-bs-trend" role="img" aria-label="DBB 일별 신호 건수">
        {rows.map((row) => (
          <div key={row.date} className="yds-bs-trend__day">
            <div className="yds-bs-trend__bars">
              <span className="is-strong" style={{ height: `${(row.strong / max) * 100}%` }}>
                <b>{row.strong}</b>
              </span>
              <span className="is-zone" style={{ height: `${(row.zone / max) * 100}%` }}>
                <b>{row.zone}</b>
              </span>
            </div>
            <span className="yds-bs-trend__date">{row.date.slice(5)}</span>
          </div>
        ))}
      </div>
      <p className="yds-bs-dash__empty">
        공통 저장 이력은 아직 없습니다. 이 브라우저에서 확인한 ETF 15종과 개별 종목 20종의 날짜만 표시합니다.
      </p>
    </>
  )
}

function SignalTable({ rows, nameLabel, metaLabel, empty }) {
  return (
    <div className="yds-bs__table-wrap">
      <table className="yds-bs__table">
        <thead>
          <tr>
            <th>{nameLabel}</th>
            <th>{metaLabel}</th>
            <th>DBB</th>
            <th>신호</th>
            <th>수익률(1M)</th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row) => (
              <tr key={row.key}>
                <td>{row.name}</td>
                <td>{row.meta}</td>
                <td>{row.dbb}</td>
                <td>
                  <span className={`yds-bs__pill yds-bs__pill--${row.signal.pill}`}>{row.signal.label}</span>
                </td>
                <td className={returnTone(row.returnLabel)}>{row.returnLabel || "—"}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={5}>{empty}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

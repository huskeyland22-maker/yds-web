import { useEffect, useMemo, useState } from "react"
import {
  BUY_STRATEGY_PHASE_STEPS,
  buildBuyStrategyTodaySummary,
  resolveBuyStrategyPhaseId,
} from "../../content/ydsBuyStrategyContent.js"
import { useBuyStrategyPanicData } from "../../hooks/useBuyStrategyPanicData.js"
import YdsPositionGauge from "../home/YdsPositionGauge.jsx"
import { fetchDailyBottomBuySnapshot } from "../../utils/dailyBottomBuyApi.js"
import {
  applyEquityDailyBottomBuyAccess,
  fetchEquityDailyBottomBuy,
} from "../../utils/equityDailyBottomBuyApi.js"
import { selectEquityBuyCandidates } from "../../utils/equityDailyBottomBuyCandidates.js"
import { useMembership } from "../../context/MembershipContext.jsx"
import { PUT_CALL_RATIO_MAX, PUT_CALL_RATIO_MIN } from "../../content/ydsHomeSummaryEngine.js"
import { panicDataFromCycleRow } from "../../utils/cycleHistoryUtils.js"
import { getPanicScoreV2 } from "../../utils/tradingScores.js"

function fmtNum(v, digits = 2) {
  if (v == null || !Number.isFinite(Number(v))) return null
  return Number(v).toFixed(digits)
}

function signalMeta(count, ok) {
  if (!ok || count == null) return { id: "wait", label: "대기", pill: "wait" }
  if (count >= 4) return { id: "strong", label: "강한 저점", pill: "strong" }
  if (count >= 3) return { id: "zone", label: "매수 구간", pill: "zone" }
  return { id: "wait", label: "대기", pill: "wait" }
}

function putCallDisplay(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return { text: "데이터 없음", muted: true }
  }
  const n = Number(value)
  const text = n.toFixed(2)
  if (n < PUT_CALL_RATIO_MIN || n > PUT_CALL_RATIO_MAX) {
    return { text: `${text} · 확인 필요`, muted: true }
  }
  return { text, muted: false }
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
      }
    })
  }, [etfPayload])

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
      }
    })
  }, [equityViews])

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

  const panicBuyCount =
    panic.loading || (!panic.panicData && panic.apiState === "loading")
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

  const putUi = putCallDisplay(panic.putCall)
  const panicHistoryRows = useMemo(() => {
    const rows = Array.isArray(panic.history) ? panic.history : []
    return [...rows].reverse().slice(0, 24).map((row) => {
      const snap = panicDataFromCycleRow(row) || row
      return {
        date: String(row?.date ?? "").slice(0, 10),
        vix: snap?.vix,
        cnn: snap?.fearGreed,
        putCall: snap?.putCall,
        score: getPanicScoreV2(snap),
      }
    })
  }, [panic.history])
  const panicChecks = [
    {
      id: "score",
      label: "패닉지수 50 이상 (1차 구간)",
      pass: panic.score != null && panic.score >= 50,
    },
    {
      id: "vix",
      label: `VIX ${panic.vix != null ? fmtNum(panic.vix, 2) : "—"}`,
      pass: panic.vix != null && Number(panic.vix) >= 25,
    },
    {
      id: "cnn",
      label: `CNN Fear & Greed ${panic.cnn != null ? fmtNum(panic.cnn, 0) : "—"}`,
      pass: panic.cnn != null && Number(panic.cnn) <= 25,
    },
  ]

  const panicHeadline =
    panic.loading
      ? "패닉 지표를 불러오는 중입니다."
      : panic.dca?.stage >= 1
        ? "지금은 공포가 기회로 바뀌는 구간입니다."
        : panic.score == null
          ? "패닉지수 입력이 부족해 판단 유보입니다."
          : "패닉 분할매수 대기 구간입니다."

  return (
    <div className="yds-bs__overview" aria-label="패닉 매수 대시보드">
      <section className="yds-bs__row yds-bs__row--3" aria-label="패닉과 매수 기회">
        <article className="yds-bs__card yds-bs__card--panic-hero">
          <h2>시장 패닉 지수</h2>
          <div className="yds-bs__gauge-block">
            <YdsPositionGauge model={panic.gauge} title="패닉 지수" size="panel" />
            <dl className="yds-bs__metric-list">
              <li className={panic.vix != null ? "" : "is-muted"}>
                <dt>VIX</dt>
                <dd>{panic.vix != null ? fmtNum(panic.vix, 2) : panic.loading ? "불러오는 중" : "데이터 없음"}</dd>
              </li>
              <li className={panic.cnn != null ? "" : "is-muted"}>
                <dt>CNN Fear & Greed</dt>
                <dd>
                  {panic.cnn != null ? fmtNum(panic.cnn, 0) : panic.loading ? "불러오는 중" : "데이터 없음"}
                </dd>
              </li>
              <li className={putUi.muted ? "is-muted" : ""}>
                <dt>Put/Call Ratio</dt>
                <dd>{panic.loading && panic.putCall == null ? "불러오는 중" : putUi.text}</dd>
              </li>
            </dl>
          </div>
          {panic.asOf ? (
            <p className="yds-bs__muted" style={{ marginTop: "0.55rem" }}>
              패닉 점수 기준일 {panic.scoreAsOf || panic.asOf}
              {panic.collectedAt && panic.collectedAt !== (panic.scoreAsOf || panic.asOf)
                ? ` · 수집 참고 ${panic.collectedAt}`
                : ""}
              {" · "}
              {panic.scoreTrusted
                ? "표시 지표 = 점수 입력값"
                : "점수 미확정(표시 지표는 참고)"}
              {" · "}
              VIX·CNN·Put/Call만 사용 · HY/BBB/BofA 제외
            </p>
          ) : null}
        </article>

        <article className="yds-bs__card">
          <h2>패닉 매수</h2>
          <p className="yds-bs__panic-copy">{panicHeadline}</p>
          <ul className="yds-bs__check-list">
            {panicChecks.map((row) => (
              <li key={row.id} className={row.pass ? "is-pass" : ""}>
                <span className="yds-bs__check-mark" aria-hidden>
                  ✓
                </span>
                <span>{row.label}</span>
              </li>
            ))}
          </ul>
          <div className="yds-bs__strategy-box">
            <strong>{panic.dca?.bandLabel || "[ 매수 대기 ]"}</strong>
            <p>
              {panic.dca?.stage >= 1
                ? `${panic.dca.addLabel} ${panic.dca.addPct}% · 누적 ${panic.dca.cumulativePct}% (참고 비중 40/27/33 · 과거 성과 검증 아님)`
                : "패닉 분할매수 조건 미충족 · 자동 주문 없음"}
            </p>
          </div>
        </article>

        <article className="yds-bs__card">
          <h2>DBB 매수 기회 요약</h2>
          <div className="yds-bs__opp-grid">
            <button type="button" className="yds-bs__opp yds-bs__opp--panic" onClick={() => onOpenTab?.("panic")}>
              <span className="yds-bs__opp-count">
                <CountValue ready={panicBuyCount != null} value={panicBuyCount} />
              </span>
              <span className="yds-bs__opp-label">패닉 매수 건</span>
            </button>
            <button type="button" className="yds-bs__opp yds-bs__opp--etf" onClick={() => onOpenTab?.("etf")}>
              <span className="yds-bs__opp-count">
                <CountValue ready={etfState === "ready"} value={etfBuyCount} />
              </span>
              <span className="yds-bs__opp-label">ETF 매수 건</span>
            </button>
            <button
              type="button"
              className="yds-bs__opp yds-bs__opp--equity"
              onClick={() => onOpenTab?.("equity")}
            >
              <span className="yds-bs__opp-count">
                <CountValue ready={equityState === "ready"} value={equityBuyCount} />
              </span>
              <span className="yds-bs__opp-label">개별 종목 매수 건</span>
            </button>
          </div>
          <p className="yds-bs__muted" style={{ marginTop: "0.65rem" }}>
            패닉·ETF·개별 신호는 합산하지 않습니다.
          </p>
        </article>
      </section>

      <section className="yds-bs__row yds-bs__row--2" aria-label="저점 매수 신호">
        <article className="yds-bs__card">
          <h2>ETF 저점 매수</h2>
          <div className="yds-bs__filters" role="tablist" aria-label="ETF 필터">
            <button
              type="button"
              className={`yds-bs__filter${etfFilter === "all" ? " is-active" : ""}`}
              onClick={() => setEtfFilter("all")}
            >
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
          <div className="yds-bs__table-wrap">
            <table className="yds-bs__table">
              <thead>
                <tr>
                  <th>티커</th>
                  <th>테마</th>
                  <th>DBB</th>
                  <th>신호</th>
                  <th>수익률(1M)</th>
                </tr>
              </thead>
              <tbody>
                {(etfFilter === "all" ? etfVisible.slice(0, 8) : etfVisible).map((row) => (
                  <tr key={row.symbol}>
                    <td>{row.symbol}</td>
                    <td>{row.theme}</td>
                    <td>{row.dbb}</td>
                    <td>
                      <span className={`yds-bs__pill yds-bs__pill--${row.signal.pill}`}>{row.signal.label}</span>
                    </td>
                    <td>—</td>
                  </tr>
                ))}
                {etfState === "ready" && !etfVisible.length ? (
                  <tr>
                    <td colSpan={5}>표시할 ETF 신호가 없습니다.</td>
                  </tr>
                ) : null}
                {etfState === "loading" ? (
                  <tr>
                    <td colSpan={5}>ETF 데이터 준비 중…</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          {etfState === "ready" && etfRows.length > 8 && etfFilter === "all" ? (
            <p className="yds-bs__muted" style={{ marginTop: "0.45rem" }}>
              전체 {etfRows.length}종은 ETF 매수 탭에서 확인
            </p>
          ) : null}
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
          <div className="yds-bs__table-wrap">
            <table className="yds-bs__table">
              <thead>
                <tr>
                  <th>종목</th>
                  <th>섹터</th>
                  <th>DBB</th>
                  <th>신호</th>
                  <th>수익률(1M)</th>
                </tr>
              </thead>
              <tbody>
                {(equityFilter === "all" ? equityVisible.slice(0, 8) : equityVisible.slice(0, 12)).map((row) => (
                  <tr key={row.symbol}>
                    <td>{row.name}</td>
                    <td>{row.sector}</td>
                    <td>{row.dbb}</td>
                    <td>
                      <span className={`yds-bs__pill yds-bs__pill--${row.signal.pill}`}>{row.signal.label}</span>
                    </td>
                    <td>—</td>
                  </tr>
                ))}
                {equityState === "ready" && !equityVisible.length ? (
                  <tr>
                    <td colSpan={5}>표시할 개별 종목 신호가 없습니다.</td>
                  </tr>
                ) : null}
                {equityState === "loading" ? (
                  <tr>
                    <td colSpan={5}>개별 종목 스캔 중…</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      <section className="yds-bs__row yds-bs__row--2" aria-label="추이와 전략 가이드">
        <article className="yds-bs__card">
          <h2>DBB 종합 신호 추이</h2>
          <div className="yds-bs__chart-legend">
            <span className="is-strong">강한 저점 신호</span>
            <span className="is-zone">매수 구간 신호</span>
          </div>
          {panicHistoryRows.length ? (
            <div className="yds-bs__table-wrap">
              <table className="yds-bs__table">
                <thead>
                  <tr>
                    <th>기준일</th>
                    <th>VIX</th>
                    <th>CNN</th>
                    <th>Put/Call</th>
                    <th>패닉 점수</th>
                  </tr>
                </thead>
                <tbody>
                  {panicHistoryRows.map((row) => (
                    <tr key={row.date}>
                      <td>{row.date}</td>
                      <td>{fmtNum(row.vix, 2) ?? "—"}</td>
                      <td>{fmtNum(row.cnn, 0) ?? "—"}</td>
                      <td>{fmtNum(row.putCall, 2) ?? "—"}</td>
                      <td>{row.score == null ? "판단 보류" : row.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="yds-bs__chart-empty" role="status">
              저장된 PANIC 이력을 불러오는 중입니다.
              <br />
              오늘 기준 · ETF 강한 저점 {etfState === "ready" ? etfStrong.length : "…"} · 매수 구간{" "}
              {etfState === "ready" ? etfZone.length : "…"}
              <br />
              개별 · 강한 저점 {equityState === "ready" ? equityStrong.length : "…"} · 매수 구간{" "}
              {equityState === "ready" ? equityZone.length : "…"}
            </div>
          )}
        </article>

        <article className="yds-bs__card">
          <h2>시장 국면 및 투자 전략 가이드</h2>
          <ul className="yds-bs__chevrons">
            {BUY_STRATEGY_PHASE_STEPS.map((step) => (
              <li
                key={step.id}
                className={`is-${step.tone}${phaseId === step.id ? " is-active" : ""}`}
              >
                <strong>
                  {step.label} ({step.en})
                </strong>
                {step.blurb}
              </li>
            ))}
          </ul>
          <div className="yds-bs__today">
            <h3>오늘의 전략 요약</h3>
            <ul>
              {today.lines.map((line) => (
                <li key={line.id} className={line.ok ? "" : "is-pending"}>
                  {line.text}
                </li>
              ))}
            </ul>
            <p className="yds-bs__body">{today.strategy}</p>
          </div>
        </article>
      </section>
    </div>
  )
}

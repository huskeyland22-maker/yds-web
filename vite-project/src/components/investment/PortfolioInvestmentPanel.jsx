import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { loadPortfolioInvestmentSummary } from "../../investment/portfolioInvestmentAdapter.js"

export default function PortfolioInvestmentPanel({ symbolRows = [], compact = false } = {}) {
  const [summary, setSummary] = useState(null)
  const [state, setState] = useState("loading")

  useEffect(() => {
    let cancelled = false
    setState("loading")
    loadPortfolioInvestmentSummary({ symbolRows })
      .then((s) => {
        if (cancelled) return
        setSummary(s)
        setState("ready")
      })
      .catch(() => {
        if (cancelled) return
        setSummary(null)
        setState("error")
      })
    return () => {
      cancelled = true
    }
  }, [symbolRows])

  if (state === "loading" && !summary) {
    return (
      <section className="yds-core-risk" aria-label="포트폴리오 요약">
        <h3 className="yds-core-risk__title">보유 포트폴리오</h3>
        <p className="yds-core-risk__status">로딩 중…</p>
      </section>
    )
  }

  if (state === "error" || !summary) {
    return (
      <section className="yds-core-risk" aria-label="포트폴리오 요약">
        <h3 className="yds-core-risk__title">보유 포트폴리오</h3>
        <p className="yds-core-risk__status">요약 로드 실패 — 다른 기능은 유지</p>
        <Link to="/portfolio">포트폴리오</Link>
      </section>
    )
  }

  const s = summary.summary
  return (
    <section className="yds-core-risk" aria-label="포트폴리오 요약" data-section="portfolio-investment">
      <header className="yds-core-risk__header">
        <div>
          <h3 className="yds-core-risk__title">보유 포트폴리오</h3>
          <p className="yds-core-risk__subtitle">{s?.note}</p>
        </div>
      </header>

      <dl className="yds-core-risk__kv">
        <div>
          <dt>총 투자(원가)</dt>
          <dd>{fmt(s?.total_cost)}</dd>
        </div>
        <div>
          <dt>평가금액</dt>
          <dd>{fmt(s?.total_market_value)}</dd>
        </div>
        <div>
          <dt>평가손익</dt>
          <dd>{fmt(s?.unrealized_pnl)}</dd>
        </div>
        <div>
          <dt>실현손익</dt>
          <dd>{fmt(s?.realized_pnl)}</dd>
        </div>
      </dl>

      {summary.empty ? (
        <p>
          보유 종목이 없습니다. <Link to="/portfolio">포트폴리오</Link>
        </p>
      ) : (
        <ul>
          {(compact ? summary.rows.slice(0, 6) : summary.rows).map((r) => (
            <li key={r.ticker}>
              {r.ticker} · 수량={r.quantity ?? "—"} · 평단={fmt(r.avg_cost)} · 현재=
              {r.current_price ?? "—"} · 평가={r.market_value == null ? "null" : fmt(r.market_value)} ·
              평가손익={r.unrealized_pnl == null ? "null" : fmt(r.unrealized_pnl)} · 수익=
              {r.return_pct == null ? "—" : `${r.return_pct}%`} · 비중=
              {r.weight_pct == null ? "—" : `${r.weight_pct}%`} · 조정={r.adjustment} · Panic=
              {r.panic_buy} · 추가매수={r.add_buy_review} · {r.risk_status}
            </li>
          ))}
        </ul>
      )}

      <p>
        <Link to="/portfolio">포트폴리오</Link>
        {" · "}
        <Link to="/operating-journal">매매일지</Link>
      </p>
    </section>
  )
}

function fmt(v) {
  if (v == null || !Number.isFinite(Number(v))) return "—"
  return Number(v).toLocaleString("ko-KR")
}

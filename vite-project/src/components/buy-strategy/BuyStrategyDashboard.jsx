import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  BUY_STRATEGY_DEFAULT_TAB,
  BUY_STRATEGY_GUIDE_BLOCKS,
  BUY_STRATEGY_SUBTITLE,
  BUY_STRATEGY_TABS,
  BUY_STRATEGY_TITLE,
  BUY_STRATEGY_TITLE_EN,
  BUY_STRATEGY_VALIDATION_LINKS,
} from "../../content/ydsBuyStrategyContent.js"
import DbbReturnHorizonNote from "../dbb/DbbReturnHorizonNote.jsx"
import DbbSplitSimResearchNote from "../dbb/DbbSplitSimResearchNote.jsx"
import DailyBottomBuyPage from "../../pages/DailyBottomBuyPage.jsx"
import EquityDailyBottomBuyPage from "../../pages/EquityDailyBottomBuyPage.jsx"
import DbbPanicBuyDashboard from "./DbbPanicBuyDashboard.jsx"
import { fetchDailyBottomBuySnapshot } from "../../utils/dailyBottomBuyApi.js"
import { resolveBuyStrategyHeaderAsOf } from "../../utils/dailyBottomBuyHeaderAsOf.js"

const TAB_IDS = new Set(BUY_STRATEGY_TABS.map((t) => t.id))

function resolveTab(raw, fallback = BUY_STRATEGY_DEFAULT_TAB) {
  const id = String(raw || "").trim()
  if (id === "overview") return BUY_STRATEGY_DEFAULT_TAB
  return TAB_IDS.has(id) ? id : fallback
}

function GuidePanel() {
  return (
    <div className="yds-bs__guide-grid" aria-label="전략 가이드">
      {BUY_STRATEGY_GUIDE_BLOCKS.map((block) => (
        <article key={block.id}>
          <h3>{block.title}</h3>
          <ul>
            {block.body.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  )
}

function ValidationPanel() {
  return (
    <div aria-label="성과 검증">
      <div className="yds-bs__val-links">
        {BUY_STRATEGY_VALIDATION_LINKS.filter((row) => row.path).map((row) => (
          <Link key={row.id} to={row.path}>
            {row.title}
            <span>{row.note}</span>
          </Link>
        ))}
      </div>
      <div className="yds-bs__guide-grid">
        <article>
          <h3>연구 노트 (기존 자료)</h3>
          <DbbReturnHorizonNote />
          <DbbSplitSimResearchNote />
        </article>
        <article>
          <h3>표시 원칙</h3>
          <ul>
            <li>검증되지 않은 수익률·승률을 새로 만들지 않습니다.</li>
            <li>백테스트·트랙레코드는 실제 제공되는 화면만 연결합니다.</li>
            <li>시안의 숫자는 디자인 예시이며 데이터로 사용하지 않습니다.</li>
            <li>
              Task 233 역사 시뮬레이션은 가상 자본·NON_STRICT_PIT 참고값이며, 실제 체결·실현 수익이
              아닙니다.
            </li>
            <li>현재 매수 조건 표시와 과거 가상 수익률을 혼동하지 않습니다.</li>
          </ul>
        </article>
      </div>
    </div>
  )
}

export default function BuyStrategyDashboard({ initialTab = BUY_STRATEGY_DEFAULT_TAB }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabFromUrl = resolveTab(searchParams.get("tab"), initialTab)
  const [tab, setTab] = useState(tabFromUrl)
  const [headerAsOf, setHeaderAsOf] = useState(null)
  const [headerSource, setHeaderSource] = useState(null)
  const [headerKind, setHeaderKind] = useState("loading")
  const [headerLabel, setHeaderLabel] = useState("기준일 확인 중…")

  useEffect(() => {
    setTab(tabFromUrl)
  }, [tabFromUrl])

  useEffect(() => {
    const ctrl = new AbortController()
    setHeaderKind("loading")
    setHeaderLabel("기준일 확인 중…")
    fetchDailyBottomBuySnapshot({ signal: ctrl.signal })
      .then((json) => {
        if (ctrl.signal.aborted) return
        const resolved = resolveBuyStrategyHeaderAsOf(json)
        setHeaderAsOf(resolved.asOf)
        setHeaderSource(resolved.source)
        setHeaderKind(resolved.kind)
        setHeaderLabel(resolved.label)
      })
      .catch(() => {
        if (ctrl.signal.aborted) return
        setHeaderAsOf(null)
        setHeaderSource(null)
        setHeaderKind("missing")
        setHeaderLabel("기준일 없음 · 조회 실패")
      })
    return () => ctrl.abort()
  }, [])

  function openTab(nextId) {
    const id = resolveTab(nextId)
    setTab(id)
    const next = new URLSearchParams(searchParams)
    if (id === BUY_STRATEGY_DEFAULT_TAB) next.delete("tab")
    else next.set("tab", id)
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="yds-bs">
      <header className="yds-bs__header">
        <div className="yds-bs__header-main">
          <span className="yds-bs__icon" aria-hidden>
            ◎
          </span>
          <div>
            <h1 className="yds-bs__title">
              {BUY_STRATEGY_TITLE}
              <span className="yds-bs__title-en">{BUY_STRATEGY_TITLE_EN}</span>
            </h1>
            <p className="yds-bs__sub">{BUY_STRATEGY_SUBTITLE}</p>
          </div>
        </div>
        <p className="yds-bs__stamp" data-asof-kind={headerKind}>
          <strong>{headerLabel}</strong>
          {headerKind === "observation" ? <span> (미국장 종가)</span> : null}
          {headerKind === "response" ? <span> · 관측일과 혼동 금지</span> : null}
          {headerSource === "snapshot" ? <span> · 스냅샷 폴백</span> : null}
          {headerSource === "live" && headerAsOf ? <span> · API</span> : null}
        </p>
      </header>

      <nav className="yds-bs__tabs" aria-label="저점 매수 전략 섹션">
        {BUY_STRATEGY_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`yds-bs__tab${tab === item.id ? " is-active" : ""}`}
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => openTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="yds-bs__panel">
        {tab === "panic" ? <DbbPanicBuyDashboard onOpenTab={openTab} /> : null}
        {tab === "etf" ? (
          <div className="yds-bs__embedded">
            <DailyBottomBuyPage embedded />
          </div>
        ) : null}
        {tab === "equity" ? (
          <div className="yds-bs__embedded">
            <EquityDailyBottomBuyPage embedded />
          </div>
        ) : null}
        {tab === "guide" ? <GuidePanel /> : null}
        {tab === "validation" ? <ValidationPanel /> : null}
      </div>
    </div>
  )
}

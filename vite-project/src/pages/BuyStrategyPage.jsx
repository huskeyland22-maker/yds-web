import BuyStrategyDashboard from "../components/buy-strategy/BuyStrategyDashboard.jsx"
import { BUY_STRATEGY_DEFAULT_TAB } from "../content/ydsBuyStrategyContent.js"

/**
 * 저점 매수 전략(DBB) — 패닉 매수 중심 + ETF/개별 상세 탭.
 */
export default function BuyStrategyPage({ initialTab = BUY_STRATEGY_DEFAULT_TAB } = {}) {
  return <BuyStrategyDashboard initialTab={initialTab} />
}

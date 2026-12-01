import MarketShellNav, { MarketShellDockActions } from "./MarketShellNav.jsx"
import SidebarAccountPanel from "./SidebarAccountPanel.jsx"

/**
 * @param {{
 *   sidebarPulse?: object
 *   onOpenInputPanel: () => void
 *   onOpenAccountSettings: () => void
 *   user: object | null
 *   onLogin: () => void
 *   onLogout: () => void
 *   buildVersion?: string | null
 *   pwaLastSyncLabel?: string | null
 * }} props
 */
export default function AppSidebar({
  onOpenInputPanel,
  onOpenAccountSettings,
  user,
  onLogin,
  onLogout,
}) {
  return (
    <aside className="yds-sidebar yds-sidebar--unified hidden w-[15.5rem] shrink-0 flex-col border-r border-white/[0.06] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] lg:flex">
      <div className="yds-sidebar__brand shrink-0 px-3.5 pb-3 pt-3.5 lg:border-b lg:border-white/[0.06]">
        <span className="yds-sidebar__mark yds-sidebar__mark--cube" aria-hidden>
          Y
        </span>
        <span className="min-w-0">
          <p className="m-0 font-display text-[15px] font-semibold leading-tight tracking-[0.02em] text-slate-50">
            YDS
          </p>
          <p className="m-0 mt-1 text-[10px] font-medium leading-snug tracking-[0.01em] text-slate-400">
            투자 인텔리전스 플랫폼
          </p>
        </span>
      </div>

      <div className="yds-sidebar__scroll">
        <MarketShellNav />
      </div>

      <div className="yds-sidebar__dock">
        <MarketShellDockActions
          onOpenAccountSettings={onOpenAccountSettings}
          onOpenInputPanel={onOpenInputPanel}
          inputLabel="AI 리포트 입력"
        />
        <SidebarAccountPanel user={user} onLogin={onLogin} onLogout={onLogout} />
      </div>
    </aside>
  )
}

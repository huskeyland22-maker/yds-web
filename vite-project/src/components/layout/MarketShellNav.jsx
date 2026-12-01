import { Link, useLocation } from "react-router-dom"
import {
  SHELL_NAV_DOCK,
  SHELL_NAV_MAIN,
  shellNavItemIsActive,
} from "../../content/ydsShellNavConfig.js"

const NAV_ICONS = {
  home: "⌂",
  credit: "◇",
  buy: "◎",
  research: "▣",
  insight: "✦",
  report: "☰",
  crown: "♛",
  portfolio: "◐",
  settings: "⚙",
}

/**
 * @param {{ icon?: string, className?: string }} props
 */
export function ShellNavIcon({ icon, className = "" }) {
  const glyph = NAV_ICONS[icon] || "•"
  return (
    <span className={["yds-market-nav__icon", className].filter(Boolean).join(" ")} aria-hidden>
      {glyph}
    </span>
  )
}

/**
 * Optional status chip from nav config (e.g. non-CORE preview labels).
 * Do not pass Ops "준비 중" onto live credit-cycle — CORE is shipping on probe.
 * @param {{
 *   item: import("../../content/ydsShellNavConfig.js").ShellNavItem
 *   onNavigate?: () => void
 *   statusLabel?: string
 * }} props
 */
function NavItem({ item, onNavigate, statusLabel = "" }) {
  const location = useLocation()
  const active = shellNavItemIsActive(item, location)
  const status = typeof statusLabel === "string" ? statusLabel.trim() : ""
  return (
    <Link
      to={item.path}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={item.englishLabel ? `${item.label} (${item.englishLabel})` : undefined}
      title={item.englishLabel || undefined}
      className={[
        "yds-market-nav__link",
        active ? "is-active" : null,
        item.emphasis ? "is-emphasis" : null,
        status ? "has-status" : null,
      ]
        .filter(Boolean)
        .join(" ")}
      data-nav-id={item.id}
    >
      <ShellNavIcon icon={item.icon} />
      <span className="yds-market-nav__label">{item.label}</span>
      {status ? (
        <span className="yds-market-nav__status" data-testid={`nav-status-${item.id}`}>
          {status}
        </span>
      ) : null}
    </Link>
  )
}

/**
 * 하단 PRO · 설정 (공통)
 * @param {{
 *   onNavigate?: () => void
 *   onOpenAccountSettings?: () => void
 *   onOpenInputPanel?: () => void
 *   inputLabel?: string
 * }} props
 */
export function MarketShellDockActions({
  onNavigate,
  onOpenAccountSettings,
  onOpenInputPanel,
  inputLabel = "AI 리포트 입력",
}) {
  const openAccount = () => {
    onNavigate?.()
    onOpenAccountSettings?.()
  }

  return (
    <div className="yds-market-nav__dock-actions" aria-label="계정 및 설정">
      {SHELL_NAV_DOCK.map((entry) => (
        <button
          key={entry.id}
          type="button"
          className={[
            "yds-market-nav__dock-btn",
            entry.action === "pro" ? "is-pro" : null,
            entry.action === "settings" ? "is-settings" : null,
          ]
            .filter(Boolean)
            .join(" ")}
          data-nav-id={entry.id}
          onClick={openAccount}
          title={
            entry.action === "pro"
              ? "계정에서 PRO 플랜 상태를 확인합니다"
              : "계정 설정을 엽니다"
          }
        >
          <ShellNavIcon icon={entry.icon} className={entry.action === "pro" ? "is-gold" : ""} />
          <span className="yds-market-nav__label">{entry.label}</span>
        </button>
      ))}

      {onOpenInputPanel ? (
        <button
          type="button"
          className="yds-sidebar-metric-input-btn"
          onClick={() => {
            onNavigate?.()
            onOpenInputPanel()
          }}
        >
          {inputLabel}
        </button>
      ) : null}
    </div>
  )
}

/**
 * @param {{
 *   onNavigate?: () => void
 *   pickAlertUnread?: number
 *   onOpenAccountSettings?: () => void
 *   onOpenInputPanel?: () => void
 *   inputLabel?: string
 *   accountPanel?: import("react").ReactNode
 * }} props
 */
export default function MarketShellNav({ onNavigate }) {
  return (
    <nav className="yds-market-nav yds-market-nav--unified" aria-label="YDS 메뉴">
      <div className="yds-market-nav__primary" role="list">
        {SHELL_NAV_MAIN.map((main) => (
          <div key={main.id} className="yds-market-nav__group yds-market-nav__group--main-link" role="listitem">
            <NavItem
              item={{
                id: main.id,
                label: main.label,
                path: main.path,
                emphasis: main.emphasis,
                matchPaths: main.matchPaths,
                englishLabel: main.englishLabel,
                icon: main.icon,
              }}
              statusLabel={main.statusLabel || ""}
              onNavigate={onNavigate}
            />
          </div>
        ))}
      </div>
    </nav>
  )
}

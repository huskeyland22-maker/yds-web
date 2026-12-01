/**
 * PRO 사이드바 IA — 홈·신용·저점매수·연구·AI·내 투자 + 하단 PRO·설정.
 * 실운영 페이지로 직결한다. 중간 허브 카드는 사용하지 않는다.
 */

/** @typedef {{ id: string, label: string, path: string, note?: string }} ShellNavLink */
/** @typedef {{
 *   id: string
 *   label: string
 *   path: string
 *   alias?: boolean
 *   emphasis?: boolean
 *   englishLabel?: string
 *   matchPaths?: string[]
 *   icon?: string
 * }} ShellNavItem */

/** @typedef {{
 *   id: string
 *   label: string
 *   items: ShellNavItem[]
 * }} ShellNavSection */

/**
 * @typedef {{
 *   id: string
 *   label: string
 *   kind: 'link' | 'tree' | 'accordion' | 'action'
 *   path?: string
 *   matchPaths?: string[]
 *   emphasis?: boolean
 *   englishLabel?: string
 *   statusLabel?: string
 *   icon?: string
 *   action?: 'pro' | 'settings'
 *   sections?: ShellNavSection[]
 *   items?: ShellNavItem[]
 * }} ShellNavMain
 */

/** @type {Record<string, { id: string, path: string, title: string, subtitle: string, links: ShellNavLink[], notice?: string }>} */
export const SHELL_NAV_HUBS = {
  "market-briefing": {
    id: "market-briefing",
    path: "/market-briefing",
    title: "YDS 인사이트",
    subtitle: "YDS INSIGHT · 시장 상황과 투자 판단을 한눈에 확인합니다.",
    links: [
      { id: "market-analysis", label: "시장 위험 분석", path: "/market-analysis" },
      {
        id: "macro",
        label: "매크로·유동성",
        path: "/macro-risk",
        note: "시장 분석의 채권·유동성 구간으로 이동합니다.",
      },
      { id: "market-report", label: "시장 리포트", path: "/ai-daily-report" },
    ],
  },
  "buy-strategy": {
    id: "buy-strategy",
    path: "/buy-strategy",
    title: "저점 매수 전략",
    subtitle: "패닉·ETF·개별 종목 저점 매수 전략을 모았습니다.",
    links: [
      { id: "daily-buy", label: "ETF 저점 매수", path: "/daily-bottom-buy" },
      { id: "equity-buy", label: "개별 종목 저점 매수", path: "/equity-daily-bottom-buy" },
      { id: "leverage", label: "레버리지 조정매매", path: "/leverage-adjustment" },
      { id: "panic-index", label: "패닉지수 분석", path: "/market-analysis" },
      { id: "journal", label: "실전 매매일지", path: "/operating-journal" },
    ],
  },
  "panic-fear-buy": {
    id: "panic-fear-buy",
    path: "/panic-fear-buy",
    title: "패닉·공포 매수",
    subtitle: "패닉지수와 공포 기반 매수 전략. AI 입력은 VIX · CNN Fear & Greed · Put/Call만 사용합니다.",
    notice:
      "HY·BBB 스프레드는 패닉 데이터와 섞지 않습니다. 신용 위험은 신용 사이클에서 별도로 다룹니다. BofA는 패닉 AI 입력에서 제외됩니다.",
    links: [
      {
        id: "panic-index",
        label: "패닉지수 · 시장 위험",
        path: "/market-analysis",
        note: "VIX · CNN Fear & Greed · Put/Call Ratio 기준",
      },
      { id: "panic-lab", label: "패닉 연구실", path: "/panic-lab" },
    ],
  },
  "strategy-validation": {
    id: "strategy-validation",
    path: "/strategy-validation",
    title: "연구·검증",
    subtitle: "백테스트와 과거 신호 성과를 검증합니다.",
    links: [
      { id: "backtest", label: "전략 백테스트", path: "/performance-validation/backtest" },
      { id: "track-record", label: "과거 신호 성과", path: "/performance-validation/track-record" },
      { id: "perf-home", label: "성과검증 홈", path: "/performance-validation" },
      { id: "perf-dashboard", label: "AI 성과 대시보드", path: "/performance-validation/dashboard" },
    ],
  },
  "ai-insight": {
    id: "ai-insight",
    path: "/ai-insight",
    title: "AI 투자 인사이트",
    subtitle: "오늘의 시장 판단과 축별 해석을 확인합니다.",
    links: [
      { id: "ai-insight-main", label: "AI 투자 인사이트", path: "/ai-insight" },
      { id: "ai-report", label: "AI 투자 리포트", path: "/ai-daily-report" },
    ],
  },
}

/** @type {ShellNavMain[]} */
export const SHELL_NAV_MAIN = [
  {
    id: "home",
    label: "홈",
    englishLabel: "HOME",
    kind: "link",
    path: "/",
    icon: "home",
    emphasis: true,
    matchPaths: ["/", "/market-briefing"],
  },
  {
    id: "credit-cycle",
    label: "신용 사이클",
    kind: "link",
    path: "/credit-cycle",
    icon: "credit",
    emphasis: true,
    matchPaths: ["/credit-cycle"],
  },
  {
    id: "bottom-buy",
    label: "저점 매수 전략",
    kind: "link",
    path: "/daily-bottom-buy",
    icon: "buy",
    emphasis: true,
    matchPaths: [
      "/daily-bottom-buy",
      "/equity-daily-bottom-buy",
      "/leverage-adjustment",
      "/market-analysis",
      "/panic-lab",
      "/buy-strategy",
      "/panic-fear-buy",
    ],
  },
  {
    id: "research",
    label: "연구·검증",
    kind: "link",
    path: "/strategy-validation",
    icon: "research",
    emphasis: true,
    matchPaths: [
      "/strategy-validation",
      "/performance-validation",
      "/performance-validation/backtest",
      "/performance-validation/track-record",
      "/performance-validation/dashboard",
      "/performance-validation/picks",
      "/lab",
      "/panic-validation",
      "/dbb-prospective-v12",
    ],
  },
  {
    id: "ai-insight",
    label: "AI 투자 인사이트",
    kind: "link",
    path: "/ai-insight",
    icon: "insight",
    emphasis: true,
    matchPaths: ["/ai-insight"],
  },
  {
    id: "ai-report",
    label: "AI 투자 리포트",
    kind: "link",
    path: "/ai-daily-report",
    icon: "report",
    emphasis: true,
    matchPaths: ["/ai-daily-report"],
  },
  {
    id: "my-invest",
    label: "내 투자",
    kind: "link",
    path: "/portfolio",
    icon: "portfolio",
    emphasis: true,
    matchPaths: ["/portfolio", "/operating-journal"],
  },
]

/**
 * 하단 고정: PRO 멤버십 · 설정
 * PRO 전용 결제 페이지가 없어 계정 설정(플랜 표시)으로 연결한다.
 * @type {ShellNavMain[]}
 */
export const SHELL_NAV_DOCK = [
  {
    id: "pro-membership",
    label: "PRO 멤버십",
    kind: "action",
    action: "pro",
    icon: "crown",
    englishLabel: "PRO",
  },
  {
    id: "settings",
    label: "설정",
    kind: "action",
    action: "settings",
    icon: "settings",
  },
]

/** @deprecated 호환 — 기존 그룹 형태가 필요하면 MAIN에서 유도 */
export const SHELL_NAV_GROUPS = SHELL_NAV_MAIN.filter((entry) => entry.kind === "tree" || entry.kind === "link").map(
  (entry) => ({
    id: entry.id,
    kicker: entry.label,
    items:
      entry.kind === "link"
        ? [
            {
              id: entry.id,
              label: entry.label,
              path: entry.path,
              emphasis: entry.emphasis,
              matchPaths: entry.matchPaths,
              icon: entry.icon,
              englishLabel: entry.englishLabel,
            },
          ]
        : entry.items ?? [],
  }),
)

/** @deprecated 호환 — 기타 기능은 6대메뉴 IA에서 제거됨 */
export const SHELL_NAV_MORE = []

export const SHELL_NAV_FOOTER = [
  { id: "intro", label: "YDS 소개", path: "/intro" },
  { id: "faq", label: "FAQ", path: "/faq" },
  { id: "feedback", label: "피드백", path: "/feedback" },
]

/**
 * @param {ShellNavItem | ShellNavMain} item
 * @param {{ pathname: string, hash?: string }} location
 */
function pathMatchesLocation(path, pathname) {
  if (!path) return false
  if (path === "/") return pathname === "/"
  return pathname === path || pathname.startsWith(`${path}/`)
}

export function shellNavItemIsActive(item, location) {
  if (!item || item.alias) return false
  const pathname = String(location?.pathname ?? "")

  // Exact "/" only for home; never treat other pages as home.
  if (item.path === "/") {
    if (pathname === "/") return true
    if (Array.isArray(item.matchPaths)) {
      return item.matchPaths.some((path) => path !== "/" && pathMatchesLocation(path, pathname))
    }
    return false
  }

  if (pathMatchesLocation(item.path, pathname)) return true

  if (!Array.isArray(item.matchPaths) || !item.matchPaths.length) {
    return false
  }

  return item.matchPaths.some((path) => pathMatchesLocation(path, pathname))
}

/** @param {ShellNavMain} main */
export function shellNavMainCollectPaths(main) {
  /** @type {string[]} */
  const paths = []
  if (main.path) paths.push(main.path)
  if (Array.isArray(main.matchPaths)) paths.push(...main.matchPaths)
  for (const item of main.items ?? []) {
    if (item.path) paths.push(item.path)
    if (Array.isArray(item.matchPaths)) paths.push(...item.matchPaths)
  }
  for (const section of main.sections ?? []) {
    for (const item of section.items ?? []) {
      if (item.path) paths.push(item.path)
      if (Array.isArray(item.matchPaths)) paths.push(...item.matchPaths)
    }
  }
  return [...new Set(paths.filter(Boolean))]
}

/** @param {ShellNavMain} main @param {{ pathname: string }} location */
export function shellNavMainContainsPath(main, location) {
  const pathname = String(location?.pathname ?? "")
  return shellNavMainCollectPaths(main).some((path) => pathMatchesLocation(path, pathname))
}

/** @param {string} hubId */
export function getShellNavHub(hubId) {
  return SHELL_NAV_HUBS[hubId] ?? null
}

/** @param {string} pathname */
export function getShellNavHubByPath(pathname) {
  const path = String(pathname ?? "")
  return Object.values(SHELL_NAV_HUBS).find((hub) => hub.path === path) ?? null
}

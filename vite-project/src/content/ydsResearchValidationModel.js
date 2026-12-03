/**
 * 연구·검증 대시보드 — 표시용 조립만.
 * DBB/패닉 전략 누적 수익 시계열이 없으면 만들지 않는다.
 */

export const RESEARCH_TABS = [
  { id: "compare", label: "전략 성과 비교" },
  { id: "dbb", label: "DBB 전략 분석" },
  { id: "panic", label: "패닉 매수 분석" },
  { id: "detail", label: "상세 검증" },
]

export const RESEARCH_DEFAULT_TAB = "compare"

export const RESEARCH_TITLE = "연구·검증"
export const RESEARCH_TITLE_EN = "Research & Backtest"
export const RESEARCH_SUBTITLE = "전략 백테스트 · 과거 신호 성과 · 데이터 기반 검증"

export const RESEARCH_STRATEGY_SUMMARY = [
  {
    id: "dbb",
    tone: "purple",
    title: "DBB 조정 매수",
    bullets: [
      "조정 구간에서 분할 매수",
      "ETF·개별 종목의 RSI·Stoch·BB·MA20 조건 검증",
      "장기 품질과 매수 신호는 합산하지 않음",
    ],
  },
  {
    id: "panic",
    tone: "teal",
    title: "패닉 매수",
    bullets: [
      "시장 공포 확대 구간에서 단계 매수",
      "VIX · CNN Fear & Greed · Put/Call Ratio만 사용",
      "HY·BBB·신용 사이클은 패닉 전략에 포함하지 않음",
    ],
  },
]

/**
 * @param {Record<string, number>} prices
 * @param {string | null} start
 * @param {string | null} end
 */
export function buildSpyCumulativeSeries(prices, start = null, end = null) {
  const dates = Object.keys(prices || {})
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .filter((d) => (!start || d >= start) && (!end || d <= end))
    .sort()
  if (dates.length < 2) {
    return { ok: false, points: [], start: null, end: null, totalReturnPct: null, cagrPct: null, mddPct: null }
  }

  const firstPx = Number(prices[dates[0]])
  if (!Number.isFinite(firstPx) || firstPx <= 0) {
    return { ok: false, points: [], start: null, end: null, totalReturnPct: null, cagrPct: null, mddPct: null }
  }

  let peak = 1
  let mdd = 0
  /** @type {Array<{ date: string, cumPct: number }>} */
  const points = []
  for (const d of dates) {
    const px = Number(prices[d])
    if (!Number.isFinite(px) || px <= 0) continue
    const nav = px / firstPx
    peak = Math.max(peak, nav)
    const dd = peak > 0 ? (nav / peak - 1) * 100 : 0
    mdd = Math.min(mdd, dd)
    points.push({ date: d, cumPct: (nav - 1) * 100 })
  }

  if (points.length < 2) {
    return { ok: false, points: [], start: null, end: null, totalReturnPct: null, cagrPct: null, mddPct: null }
  }

  const last = points[points.length - 1]
  const totalReturnPct = last.cumPct
  const t0 = new Date(`${points[0].date}T12:00:00`).getTime()
  const t1 = new Date(`${last.date}T12:00:00`).getTime()
  const years = (t1 - t0) / (365.25 * 86_400_000)
  const navEnd = 1 + totalReturnPct / 100
  const cagrPct =
    years > 0 && navEnd > 0 ? (Math.pow(navEnd, 1 / years) - 1) * 100 : null

  return {
    ok: true,
    points,
    start: points[0].date,
    end: last.date,
    totalReturnPct,
    cagrPct,
    mddPct: mdd,
    winRatePct: null,
  }
}

/**
 * SPX 지수 종가 → 동일 기간 누적 수익률 (벤치마크 표시용).
 * @param {Array<{ date: string, spx?: number }> | null | undefined} rows
 * @param {string | null} start
 * @param {string | null} end
 */
export function buildSpxCumulativeFromRows(rows, start = null, end = null) {
  const list = (Array.isArray(rows) ? rows : [])
    .map((r) => ({
      date: String(r?.date ?? "").slice(0, 10),
      spx: Number(r?.spx),
    }))
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && Number.isFinite(r.spx) && r.spx > 0)
    .filter((r) => (!start || r.date >= start) && (!end || r.date <= end))
    .sort((a, b) => a.date.localeCompare(b.date))

  if (list.length < 2) {
    return { ok: false, points: [], start: null, end: null, totalReturnPct: null, cagrPct: null, mddPct: null }
  }

  const first = list[0].spx
  let peak = 1
  let mdd = 0
  const points = list.map((r) => {
    const nav = r.spx / first
    peak = Math.max(peak, nav)
    mdd = Math.min(mdd, (nav / peak - 1) * 100)
    return { date: r.date, cumPct: (nav - 1) * 100 }
  })
  const last = points[points.length - 1]
  const totalReturnPct = last.cumPct
  const years =
    (new Date(`${last.date}T12:00:00`).getTime() - new Date(`${points[0].date}T12:00:00`).getTime()) /
    (365.25 * 86_400_000)
  const navEnd = 1 + totalReturnPct / 100
  const cagrPct =
    years > 0 && navEnd > 0 ? (Math.pow(navEnd, 1 / years) - 1) * 100 : null

  return {
    ok: true,
    points,
    start: points[0].date,
    end: last.date,
    totalReturnPct,
    cagrPct,
    mddPct: mdd,
    winRatePct: null,
  }
}

/**
 * 메인 비교표 — 없는 지표는 null (0으로 채우지 않음).
 * @param {{
 *   spy?: ReturnType<typeof buildSpyCumulativeSeries> | null
 *   spx?: ReturnType<typeof buildSpxCumulativeFromRows> | null
 * }} parts
 */
export function buildResearchCompareMetrics(parts) {
  const bench = parts?.spy?.ok ? parts.spy : parts?.spx?.ok ? parts.spx : null
  const benchLabel = parts?.spy?.ok ? "S&P 500 (SPY)" : parts?.spx?.ok ? "S&P 500 (SPX)" : "S&P 500"

  return {
    columns: [
      { id: "dbb", label: "DBB 조정 매수", tone: "purple" },
      { id: "panic", label: "패닉 매수", tone: "teal" },
      { id: "spy", label: benchLabel, tone: "gray" },
    ],
    rows: [
      {
        id: "total",
        label: "총 누적 수익률",
        dbb: null,
        panic: null,
        spy: bench?.totalReturnPct ?? null,
      },
      {
        id: "cagr",
        label: "연평균 수익률(CAGR)",
        dbb: null,
        panic: null,
        spy: bench?.cagrPct ?? null,
      },
      {
        id: "win",
        label: "승률",
        dbb: null,
        panic: null,
        spy: null,
      },
      {
        id: "mdd",
        label: "최대 낙폭(MDD)",
        dbb: null,
        panic: null,
        spy: bench?.mddPct ?? null,
      },
    ],
    notes: [
      "DBB·패닉 전략의 동일 기준 누적 수익 시계열이 아직 UI에 연결되어 있지 않습니다.",
      "S&P 열은 실제 종가 기준 매수·보유 누적입니다. 승률은 매수·보유에 적용하지 않습니다.",
      "시안의 예시 수치(+643% 등)는 표시하지 않습니다.",
    ],
  }
}

/**
 * 패닉 저점 타이밍표 → 검증 결과 테이블 행.
 * @param {ReturnType<import("./ydsPanicSpxValidationSeries.js").buildPanicEntryTimingTable>} timing
 * @param {number} limit
 */
export function buildResearchSignalRowsFromPanicTiming(timing, limit = 8) {
  if (!timing?.rows?.length) {
    return { rows: [], empty: true, disclaimer: timing?.disclaimer || null }
  }
  const rows = timing.rows
    .slice()
    .sort((a, b) => String(b.d0).localeCompare(String(a.d0)))
    .slice(0, limit)
    .map((r) => {
      const hit = r.t50Date || r.t60Date || r.t70Date
      return {
        id: `panic-${r.d0}`,
        signalDate: r.d0,
        strategy: "패닉",
        strategyTone: "teal",
        market: r.ddPct != null ? `저점 구간 · 낙폭 ${r.ddLabel}` : "저점 구간",
        condition: "Panic ≥50/60/70 도달 시점 vs SPX 저점",
        returnLabel: hit
          ? `신호→저점 추가낙폭 50:${r.t50ToBottomLabel} · 60:${r.t60ToBottomLabel}`
          : "구간 내 미도달",
        holdLabel: "—",
        result: hit ? "관측" : "미도달",
        resultTone: hit ? "ok" : "muted",
      }
    })
  return {
    rows,
    empty: !rows.length,
    disclaimer: timing.disclaimer,
  }
}

/**
 * @param {number | null | undefined} n
 * @param {number} digits
 */
export function formatResearchPct(n, digits = 1) {
  if (n == null || !Number.isFinite(Number(n))) return "—"
  const v = Number(n)
  const sign = v > 0 ? "+" : ""
  return `${sign}${v.toFixed(digits)}%`
}

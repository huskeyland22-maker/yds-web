import { useCallback, useEffect, useMemo, useState } from "react"
import { fetchPanicV2HistoryRows } from "../../utils/fetchPanicV2HistoryRows.js"
import {
  PANIC_V2_TREND_RANGES,
  buildPanicV2TrendModel,
} from "../../utils/panicV2HistorySeries.js"

/**
 * 저점 매수 · 시장 패닉지수 카드용 V2 추이.
 * 원시 VIX/CNN/PutCall 수치는 렌더하지 않는다.
 */
export default function PanicV2TrendPanel({ refreshKey = 0 }) {
  const [rangeId, setRangeId] = useState("3m")
  const [rows, setRows] = useState([])
  const [status, setStatus] = useState("loading")

  const load = useCallback(async () => {
    setStatus("loading")
    try {
      const result = await fetchPanicV2HistoryRows({ limit: 500 })
      setRows(result.rows)
      setStatus(result.rows.length ? "ready" : "empty")
    } catch {
      setRows([])
      setStatus("error")
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, refreshKey])

  const model = useMemo(
    () => buildPanicV2TrendModel(rows, { rangeId }),
    [rows, rangeId],
  )

  const path = useMemo(() => buildSparkPath(model.points), [model.points])

  return (
    <div className="yds-bs-panic-trend" aria-label="패닉지수 추이">
      <div className="yds-bs-panic-trend__head">
        <p className="yds-bs-panic-trend__title">PANIC V2 추이</p>
        <div className="yds-bs-panic-trend__ranges" role="tablist" aria-label="추이 기간">
          {PANIC_V2_TREND_RANGES.map((range) => (
            <button
              key={range.id}
              type="button"
              role="tab"
              aria-selected={rangeId === range.id}
              className={rangeId === range.id ? "is-active" : undefined}
              onClick={() => setRangeId(range.id)}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      {status === "loading" ? (
        <p className="yds-bs-dash__empty">추이 데이터를 불러오는 중입니다.</p>
      ) : status === "error" ? (
        <p className="yds-bs-dash__empty">추이 이력을 불러오지 못했습니다.</p>
      ) : model.empty ? (
        <p className="yds-bs-dash__empty">
          선택한 기간에 유효한 PANIC V2 점수가 없습니다. 임의 추세는 표시하지 않습니다.
        </p>
      ) : (
        <>
          <div className="yds-bs-panic-trend__chart" role="img" aria-label={`PANIC V2 ${model.pointCount}일`}>
            <svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden>
              <path d={path} className="yds-bs-panic-trend__line" />
            </svg>
            <div className="yds-bs-panic-trend__meta">
              <span>{model.start}</span>
              <strong>
                {model.pointCount}일 · {model.min}–{model.max}
              </strong>
              <span>{model.end}</span>
            </div>
          </div>
          {model.gaps.length > 0 ? (
            <ul className="yds-bs-panic-trend__gaps" aria-label="3거래일 이상 공백">
              {model.gaps.slice(0, 4).map((gap) => (
                <li key={`${gap.from}_${gap.to}`}>
                  공백 {gap.from} ~ {gap.to} ({gap.tradingDays}거래일)
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  )
}

/**
 * @param {{ date: string, score: number }[]} points
 */
function buildSparkPath(points) {
  if (!points.length) return ""
  const min = Math.min(...points.map((p) => p.score), 0)
  const max = Math.max(...points.map((p) => p.score), 100)
  const span = Math.max(max - min, 1)
  return points
    .map((p, i) => {
      const x = points.length === 1 ? 50 : (i / (points.length - 1)) * 100
      const y = 32 - ((p.score - min) / span) * 28
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join(" ")
}

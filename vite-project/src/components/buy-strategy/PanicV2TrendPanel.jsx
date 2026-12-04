import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { fetchPanicV2HistoryRows } from "../../utils/fetchPanicV2HistoryRows.js"
import {
  PANIC_V2_TREND_RANGES,
  buildPanicV2TrendModel,
  panicGradeFromScore,
} from "../../utils/panicV2HistorySeries.js"

const CHART = Object.freeze({
  w: 100,
  h: 56,
  padX: 1.2,
  padTop: 4,
  padBottom: 8,
})

/**
 * 저점 매수 · 시장 패닉지수 카드용 V2 추이.
 * 원시 VIX/CNN/PutCall 수치는 렌더하지 않는다.
 */
export default function PanicV2TrendPanel({ refreshKey = 0 }) {
  const [rangeId, setRangeId] = useState("3m")
  const [rows, setRows] = useState([])
  const [status, setStatus] = useState("loading")
  const [selectedIdx, setSelectedIdx] = useState(null)
  const chartRef = useRef(null)

  const load = useCallback(async () => {
    setStatus("loading")
    try {
      const result = await fetchPanicV2HistoryRows({ limit: 2000 })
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

  useEffect(() => {
    setSelectedIdx(model.points.length ? model.points.length - 1 : null)
  }, [model.points, rangeId])

  const selected = selectedIdx != null ? model.points[selectedIdx] : null
  const selectedGrade = selected ? panicGradeFromScore(selected.score) : null

  const geometry = useMemo(() => buildChartGeometry(model.points), [model.points])

  const pickFromClientX = useCallback(
    (clientX) => {
      const el = chartRef.current
      if (!el || !model.points.length) return
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0) return
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
      const idx = Math.round(ratio * (model.points.length - 1))
      setSelectedIdx(idx)
    },
    [model.points],
  )

  return (
    <div className="yds-bs-panic-trend yds-bs-panic-trend--expanded" aria-label="패닉지수 추이">
      <div className="yds-bs-panic-trend__head">
        <div>
          <p className="yds-bs-panic-trend__title">PANIC V2 추이</p>
          <p className="yds-bs-panic-trend__subtitle">실제 관측일 점수만 · 보간 없음</p>
        </div>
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
          <HistorySummary summary={model.summary} rangeEvents={model.events} />

          <div
            className="yds-bs-panic-trend__chart"
            ref={chartRef}
            role="img"
            aria-label={`PANIC V2 ${model.pointCount}일`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId)
              pickFromClientX(e.clientX)
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1 || e.pointerType === "touch") pickFromClientX(e.clientX)
            }}
          >
            <svg viewBox={`0 0 ${CHART.w} ${CHART.h}`} preserveAspectRatio="none" aria-hidden>
              {model.bands.map((band) => {
                const y1 = scoreToY(band.max)
                const y2 = scoreToY(band.min)
                return (
                  <rect
                    key={band.id}
                    className={`yds-bs-panic-trend__band yds-bs-panic-trend__band--${band.id}`}
                    x={0}
                    y={y1}
                    width={CHART.w}
                    height={Math.max(0.2, y2 - y1)}
                    fill={band.color}
                  />
                )
              })}
              {model.moveSpans.map((span) => {
                const a = geometry.coords[span.fromIdx]
                const b = geometry.coords[span.toIdx]
                if (!a || !b) return null
                return (
                  <rect
                    key={`${span.kind}_${span.fromDate}_${span.toDate}`}
                    className={`yds-bs-panic-trend__move yds-bs-panic-trend__move--${span.kind}`}
                    x={a.x}
                    y={CHART.padTop}
                    width={Math.max(0.4, b.x - a.x)}
                    height={CHART.h - CHART.padTop - CHART.padBottom}
                  />
                )
              })}
              <path d={geometry.areaPath} className="yds-bs-panic-trend__area" />
              <path d={geometry.linePath} className="yds-bs-panic-trend__line" />
              {geometry.coords.map((c, i) => (
                <circle
                  key={model.points[i].date}
                  className={
                    i === selectedIdx
                      ? "yds-bs-panic-trend__dot is-selected"
                      : "yds-bs-panic-trend__dot"
                  }
                  cx={c.x}
                  cy={c.y}
                  r={i === selectedIdx ? 1.35 : 0.7}
                />
              ))}
              {selected && geometry.coords[selectedIdx] ? (
                <line
                  className="yds-bs-panic-trend__cursor"
                  x1={geometry.coords[selectedIdx].x}
                  x2={geometry.coords[selectedIdx].x}
                  y1={CHART.padTop}
                  y2={CHART.h - CHART.padBottom}
                />
              ) : null}
            </svg>
            <div className="yds-bs-panic-trend__scale" aria-hidden>
              <span>100</span>
              <span>50</span>
              <span>0</span>
            </div>
            <div className="yds-bs-panic-trend__meta">
              <span>{model.points[0]?.date || model.start}</span>
              <strong>
                {model.pointCount}일 · {model.min}–{model.max}
              </strong>
              <span>{model.points[model.points.length - 1]?.date || model.end}</span>
            </div>
          </div>

          {selected ? (
            <p className="yds-bs-panic-trend__selected" aria-live="polite">
              <strong>{selected.date}</strong>
              <span>
                {selected.score}
                <small>/100</small>
              </span>
              <em style={selectedGrade?.color ? { color: selectedGrade.color } : undefined}>
                {selectedGrade?.label || "—"}
              </em>
            </p>
          ) : null}

          <EventList events={model.events} />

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

function HistorySummary({ summary, rangeEvents }) {
  if (!summary?.validCount) {
    return <p className="yds-bs-panic-trend__summary-empty">데이터 부족</p>
  }
  const dirLabel =
    summary.direction === "up"
      ? "상승"
      : summary.direction === "down"
        ? "하락"
        : summary.direction === "flat"
          ? "보합"
          : null
  return (
    <ul className="yds-bs-panic-trend__summary" aria-label="역사적 패닉 요약">
      <li>
        <span>전체 최고</span>
        <strong>
          {summary.maxScore}
          <small>/100</small>
        </strong>
        <em>{summary.maxDate}</em>
      </li>
      <li>
        <span>최근 관측</span>
        <strong>
          {summary.latestScore}
          <small>/100</small>
        </strong>
        {summary.deltaVsPrev != null ? (
          <em>
            직전 대비 {summary.deltaVsPrev > 0 ? "+" : ""}
            {summary.deltaVsPrev}
            {dirLabel ? ` · ${dirLabel}` : ""}
          </em>
        ) : (
          <em>직전 관측 없음</em>
        )}
      </li>
      <li>
        <span>패닉 이벤트</span>
        <strong>{summary.eventCount}건</strong>
        <em>
          {rangeEvents?.length
            ? `선택 기간 ${rangeEvents.length}건`
            : summary.eventCount
              ? "선택 기간 없음"
              : "데이터 부족"}
        </em>
      </li>
    </ul>
  )
}

function EventList({ events }) {
  if (!Array.isArray(events) || events.length === 0) return null
  return (
    <ul className="yds-bs-panic-trend__events" aria-label="선택 기간 패닉 이벤트">
      {events.map((evt) => (
        <li key={evt.id}>
          <strong>
            {evt.startDate} → 최고 {evt.peakScore}
            {evt.peakGrade ? ` · ${evt.peakGrade}` : ""} ({evt.peakDate})
          </strong>
          <span>
            {evt.turnedDownAfterPeak ? "최고점 이후 하락 전환" : "최고점 이후 하락 미확인"}
            {" · "}
            {evt.relieved
              ? `완화 ${evt.reliefTradingDays ?? "—"}거래일 (${evt.reliefDate})`
              : "완화 미완료"}
            {evt.deltaPeakVsPrev != null
              ? ` · 이전 이벤트 대비 ${evt.deltaPeakVsPrev > 0 ? "+" : ""}${evt.deltaPeakVsPrev}`
              : ""}
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * @param {{ date: string, score: number }[]} points
 */
function buildChartGeometry(points) {
  if (!points.length) return { linePath: "", areaPath: "", coords: [] }
  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? CHART.w / 2
        : CHART.padX + (i / (points.length - 1)) * (CHART.w - CHART.padX * 2)
    return { x, y: scoreToY(p.score) }
  })
  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(2)} ${c.y.toFixed(2)}`)
    .join(" ")
  const baseY = scoreToY(0)
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(2)} ${baseY.toFixed(2)} L${coords[0].x.toFixed(2)} ${baseY.toFixed(2)} Z`
  return { linePath, areaPath, coords }
}

function scoreToY(score) {
  const s = Math.max(0, Math.min(100, Number(score) || 0))
  const usable = CHART.h - CHART.padTop - CHART.padBottom
  return CHART.padTop + ((100 - s) / 100) * usable
}

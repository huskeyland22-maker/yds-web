/**
 * Task 210 / 228 / 229 — Credit Cycle Analytics terminal.
 * Observed CORE series only. Full-bleed plot width via measured container.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react"
import {
  buildCreditCyclePositionModel,
  buildObservedPolyline,
  CREDIT_WAVE_CHART,
} from "../../credit-cycle/creditCyclePositionModel.js"
import "../../styles/yds-cycle-wave.css"

const DESKTOP_CHART_H = 280
const MOBILE_CHART_H = 220

export default function YdsCreditCycleWave({ overviewView = null }) {
  const model = useMemo(
    () => buildCreditCyclePositionModel(overviewView),
    [overviewView],
  )

  const canvasRef = useRef(null)
  const [plotWidth, setPlotWidth] = useState(CREDIT_WAVE_CHART.width)
  const [chartHeight, setChartHeight] = useState(DESKTOP_CHART_H)

  useLayoutEffect(() => {
    const el = canvasRef.current
    if (!el) return undefined

    const measure = () => {
      const w = Math.floor(el.getBoundingClientRect().width)
      if (w >= 240) setPlotWidth(w)
      setChartHeight(window.matchMedia("(max-width: 720px)").matches
        ? MOBILE_CHART_H
        : DESKTOP_CHART_H)
    }

    measure()
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null
    ro?.observe(el)
    window.addEventListener("resize", measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [])

  const poly = useMemo(
    () =>
      buildObservedPolyline(model.points || [], {
        width: plotWidth,
        height: chartHeight,
        padLeft: CREDIT_WAVE_CHART.padLeft,
        padRight: CREDIT_WAVE_CHART.padRight,
        padTop: CREDIT_WAVE_CHART.padTop,
        padBottom: CREDIT_WAVE_CHART.padBottom,
      }),
    [model.points, plotWidth, chartHeight],
  )

  const {
    width,
    height,
    padLeft = CREDIT_WAVE_CHART.padLeft,
    padRight = CREDIT_WAVE_CHART.padRight,
    padBottom,
  } = poly.plot || CREDIT_WAVE_CHART
  const baselineY = height - padBottom
  const plotRight = width - padRight

  return (
    <section
      className="yds-cycle-wave yds-cycle-wave--credit yds-cc-analytics"
      data-section="credit-cycle-position"
      aria-label="신용 사이클 분석"
    >
      <header className="yds-cc-analytics__head">
        <div className="yds-cc-analytics__titles">
          <p className="yds-cycle-wave__kicker">{model.title}</p>
          <h2 className="yds-cycle-wave__title">{model.subtitle}</h2>
        </div>
        <div className="yds-cc-analytics__badges" aria-label="상태">
          <span className="yds-cc-analytics__badge">
            관측 {model.asOf || "—"}
          </span>
          <span className="yds-cc-analytics__badge">
            수집 {model.retrievalAsOf || "—"}
          </span>
          <span className="yds-cc-analytics__badge yds-cc-analytics__badge--muted">
            {model.researchStatusLabel}
          </span>
          <span
            className="yds-cc-analytics__badge yds-cc-analytics__badge--warn"
            data-status={model.positionKnown ? "READY" : "UNAVAILABLE"}
          >
            {model.statusLabel}
          </span>
        </div>
      </header>

      <dl className="yds-cycle-wave__summary yds-cc-analytics__summary" aria-label="관측 요약">
        <div>
          <dt>CORE 참고</dt>
          <dd>{model.rCore != null ? model.rCore : "—"}</dd>
        </div>
        <div>
          <dt>관측 영역</dt>
          <dd>{formatCoverageShort(model.coverageLabel)}</dd>
        </div>
        <div>
          <dt>관측 기준일</dt>
          <dd>{model.asOf || "—"}</dd>
        </div>
        <div>
          <dt>관측 수</dt>
          <dd>{model.observationCount || "—"}</dd>
        </div>
        <div>
          <dt>연구 상태</dt>
          <dd>{model.researchStatusLabel || "—"}</dd>
        </div>
        <div>
          <dt>사이클 위치</dt>
          <dd>{model.positionKnown ? "관측 확정" : "미확정"}</dd>
        </div>
      </dl>

      <div className="yds-cc-analytics__body">
        <div className="yds-cc-analytics__chart-col">
          <div className="yds-cycle-wave__canvas yds-cc-analytics__canvas" ref={canvasRef}>
            {poly.empty ? (
              <div className="yds-cycle-wave__empty" role="status">
                <p>관측 시계열이 부족해 경로를 그리지 않습니다.</p>
                <p className="yds-cycle-wave__caption">임의 보간·미래 경로 없음</p>
              </div>
            ) : (
              <svg
                className="yds-cycle-wave__svg yds-cc-analytics__svg"
                viewBox={`0 0 ${width} ${height}`}
                width="100%"
                height={height}
                preserveAspectRatio="none"
                role="img"
                aria-label={`${model.subtitle} · ${model.yearSpanLabel || ""} · ${model.observationCount}개 관측`}
              >
                <defs>
                  <linearGradient id="ydsCreditWaveFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(167, 139, 250, 0.1)" />
                    <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
                  </linearGradient>
                </defs>

                {(poly.yTicks || []).map((t) => (
                  <g key={`y-${t.label}`}>
                    <line
                      className="yds-cycle-wave__grid"
                      x1={padLeft}
                      x2={plotRight}
                      y1={t.y}
                      y2={t.y}
                    />
                    <text
                      className="yds-cycle-wave__axis-label"
                      x={padLeft - 6}
                      y={t.y + 3}
                      textAnchor="end"
                    >
                      {t.label}
                    </text>
                  </g>
                ))}

                <line
                  className="yds-cycle-wave__axis-line"
                  x1={padLeft}
                  x2={plotRight}
                  y1={baselineY}
                  y2={baselineY}
                />

                <path
                  className="yds-cycle-wave__path-fill"
                  d={`${poly.path} L ${plotRight} ${baselineY} L ${padLeft} ${baselineY} Z`}
                  fill="url(#ydsCreditWaveFill)"
                />
                <path className="yds-cycle-wave__path" d={poly.path} fill="none" />

                {(poly.yearTicks || []).map((t) => (
                  <text
                    key={`x-${t.year}-${t.index}`}
                    className="yds-cycle-wave__axis-label yds-cycle-wave__axis-label--x"
                    x={t.x}
                    y={height - 8}
                    textAnchor="middle"
                  >
                    {t.year}
                  </text>
                ))}
              </svg>
            )}

            <div className="yds-cycle-wave__axis-meta">
              <span>
                {model.yearSpanLabel ? `기간 ${model.yearSpanLabel}` : "기간 —"}
                {model.observationCount ? ` · ${model.observationCount}개 관측` : ""}
              </span>
              <span>{model.valueUnitLabel}</span>
            </div>
          </div>

          <div className="yds-cc-analytics__legend" aria-label="개념 구간 범례">
            <p className="yds-cycle-wave__legend-note">
              개념 참고 · 공식 국면·현재 위치 아님
            </p>
            <ul className="yds-cc-analytics__legend-list">
              {(model.stages || []).map((stage) => (
                <li key={stage.id}>
                  <strong>{stage.label}</strong>
                  <span>{stage.en}</span>
                  {stage.blurb ? <em>{stage.blurb}</em> : null}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="yds-cc-analytics__side" aria-label="데이터 해석">
          <h3 className="yds-cc-analytics__side-title">해석 · 한계</h3>

          <div className="yds-cc-analytics__side-block">
            <h4>위치 판정</h4>
            <p>
              {model.positionKnown
                ? `관측 위치 표시 가능 · CORE 참고 ${model.rCore}`
                : "현재 사이클 위치 미확정"}
            </p>
            <p className="yds-cc-analytics__side-muted">
              미보정 상태에서는 공식 국면·현재 위치 마커를 표시하지 않습니다.
            </p>
          </div>

          <div className="yds-cc-analytics__side-block">
            <h4>데이터 품질</h4>
            <ul>
              <li>{model.pitLabel}</li>
              <li>{model.calibrationLabel}</li>
              <li>{model.qualityHint}</li>
              <li>
                영역 {formatCoverageShort(model.coverageLabel)} · 출처{" "}
                {model.sourceLabel || "CORE"}
              </li>
            </ul>
          </div>

          <div className="yds-cc-analytics__side-block">
            <h4>연구상 한계</h4>
            <ul>
              {(model.limits || []).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      <p className="yds-cycle-wave__detail yds-cc-analytics__footnote">{model.detail}</p>
    </section>
  )
}

function formatCoverageShort(label) {
  if (!label) return "—"
  const m = String(label).match(/(\d+)\s*\/\s*(\d+)/)
  return m ? `${m[1]}/${m[2]}` : label.replace(/^영역 확보:\s*/, "")
}

/**
 * Task 210 — Conceptual market-cycle wave (Home).
 * When position is unknown, shows zones without inventing a current marker.
 */
import { buildMarketCyclePositionModel } from "../../home/marketCyclePositionModel.js"
import "../../styles/yds-cycle-wave.css"

export default function YdsMarketCycleWave({ model: modelProp = null }) {
  const model = modelProp || buildMarketCyclePositionModel()
  const showMarker = Boolean(model.positionKnown && model.activeZoneId)

  return (
    <section
      className="yds-cycle-wave yds-cycle-wave--market"
      data-section="market-cycle-position"
      aria-label="시장 사이클 위치"
    >
      <header className="yds-cycle-wave__head">
        <p className="yds-cycle-wave__kicker">{model.title}</p>
        <h2 className="yds-cycle-wave__title">{model.subtitle}</h2>
        <p className="yds-cycle-wave__status" data-status={model.status}>
          {model.statusLabel}
        </p>
      </header>

      <div className="yds-cycle-wave__canvas" aria-hidden={!showMarker}>
        <svg className="yds-cycle-wave__svg" viewBox="0 0 640 180" role="img">
          <defs>
            <linearGradient id="ydsMarketWaveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(139, 92, 246, 0.35)" />
              <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
            </linearGradient>
          </defs>
          {/* Conceptual sine — not a fitted series */}
          <path
            className="yds-cycle-wave__path-fill"
            d="M20 110 C 100 40, 180 40, 260 110 S 420 180, 500 110 S 600 40, 620 70 L 620 180 L 20 180 Z"
            fill="url(#ydsMarketWaveFill)"
          />
          <path
            className="yds-cycle-wave__path"
            d="M20 110 C 100 40, 180 40, 260 110 S 420 180, 500 110 S 600 40, 620 70"
            fill="none"
          />
          {showMarker ? (
            <circle
              className="yds-cycle-wave__marker"
              cx="320"
              cy="110"
              r="8"
            />
          ) : null}
        </svg>
        <p className="yds-cycle-wave__caption">
          {model.positionKnown
            ? "관측 데이터 기반 현재 위치"
            : "개념 구간만 표시 · 현재 위치 미확정 (실데이터 아님)"}
        </p>
      </div>

      <ol className="yds-cycle-wave__zones">
        {model.zones.map((zone) => (
          <li
            key={zone.id}
            className={
              showMarker && model.activeZoneId === zone.id ? "is-active" : ""
            }
          >
            <span className="yds-cycle-wave__zone-label">{zone.label}</span>
            <span className="yds-cycle-wave__zone-en">{zone.en}</span>
          </li>
        ))}
      </ol>

      <p className="yds-cycle-wave__detail">{model.detail}</p>
    </section>
  )
}

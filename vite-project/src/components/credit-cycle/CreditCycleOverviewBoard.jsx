/**
 * Credit Cycle Overview Board — reference 4-zone layout.
 * Independent of CreditCycleDashboard.jsx / yds-credit-cycle.css (protected).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { loadIntegratedCreditAnalysis } from "../../credit-cycle/integratedCreditAnalysisAdapter.js"
import { buildCreditCycleOverviewFromIntegrated } from "../../credit-cycle/creditCycleOverviewAdapter.js"
import { HISTORY_COMPARE_COPY, STRATEGY_FRAMES } from "../../credit-cycle/creditCycleContent.js"
import {
  CORE_ROLE_LINE,
  coreDataTrustChip,
} from "../../credit-cycle/creditCycleInvestorCopy.js"
import YdsPositionGauge from "../home/YdsPositionGauge.jsx"
import YdsCreditCycleWave from "./YdsCreditCycleWave.jsx"
import "../../styles/yds-credit-cycle-overview.css"

export default function CreditCycleOverviewBoard() {
  const [tab, setTab] = useState("overview")
  const [integrated, setIntegrated] = useState(null)
  const [error, setError] = useState(null)
  const [selectedId, setSelectedId] = useState("CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM")

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const dto = await loadIntegratedCreditAnalysis()
        if (!cancelled) setIntegrated(dto)
      } catch (e) {
        if (!cancelled) {
          setError(e?.message || "load_failed")
          setIntegrated(null)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const view = useMemo(
    () => buildCreditCycleOverviewFromIntegrated(integrated),
    [integrated],
  )

  if (!view.ready) {
    return (
      <div className="yds-cco" role="status">
        <p className="yds-cco__loading">
          {error ? `불러오기 실패: ${error}` : "신용 사이클 데이터 로드 중…"}
        </p>
      </div>
    )
  }

  return (
    <div className="yds-cco yds-cco--analytics-v229" data-section="credit-cycle-overview-board">
      <header className="yds-cco__header">
        <div className="yds-cco__header-main">
          <span className="yds-cco__shield" aria-hidden>
            ◈
          </span>
          <div>
            <h1 className="yds-cco__title">
              신용 사이클 <span className="yds-cco__title-en">Credit Cycle</span>
            </h1>
            <p className="yds-cco__sub">{CORE_ROLE_LINE}</p>
            <p className="yds-cco__role-note">
              단기 시장 공포(Panic)와 합산하지 않습니다 · 중장기 구조적 신용 위험
            </p>
          </div>
        </div>
        <div className="yds-cco__meta">
          <CoreTrustStamp view={view} compact />
          <span className="yds-cco__badge">{view.feedBadge || "CORE"}</span>
        </div>
      </header>

      <YdsCreditCycleWave overviewView={view} />

      <nav className="yds-cco__tabs yds-cco__tabs--after-analytics" aria-label="신용 사이클 섹션">
        {view.tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`yds-cco__tab${tab === t.id ? " is-active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <OverviewZones
          view={view}
          onSelectIndicator={(id) => {
            setSelectedId(id)
            setTab("indicators")
          }}
        />
      )}
      {tab === "indicators" && (
        <IndicatorsTab
          view={view}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      )}
      {tab === "history" && <HistoryTab view={view} />}
      {tab === "strategy" && <RiskReportTab view={view} />}
    </div>
  )
}

function CoreTrustStamp({ view, compact = false }) {
  const trust = coreDataTrustChip(view.asOfIntegrity)
  return (
    <div className="yds-cco__trust-block">
      {!compact ? (
        <p className="yds-cco__stamp">
          관측{" "}
          <strong>{view.dateSplit?.core_observation || view.asOf || "—"}</strong>
          {view.dateSplit?.core_retrieval ? (
            <>
              {" "}
              · 수집 <strong>{view.dateSplit.core_retrieval}</strong>
            </>
          ) : (
            <> · 수집 <strong>—</strong></>
          )}
          {view.statusLabel ? (
            <>
              {" "}
              · <em>{view.statusLabel}</em>
            </>
          ) : null}
        </p>
      ) : null}
      <p
        className={`yds-cco__trust-chip is-${trust.tone}`}
        title={trust.hint}
        data-freshness={trust.code}
      >
        {compact ? trust.label : `데이터 상태 · ${trust.label}`}
      </p>
    </div>
  )
}

function OverviewZones({ view, onSelectIndicator }) {
  const trust = coreDataTrustChip(view.asOfIntegrity)
  return (
    <>
      <section className="yds-cco__hero" aria-label="핵심 대시보드">
        <article className="yds-cco__card">
          <h2>CORE 신용위험 지수</h2>
          <div className="yds-cco__gauge-wrap">
            <YdsPositionGauge model={view.gauge} title="" size="panel" />
          </div>
          <p className="yds-cco__note">
            {view.gauge?.score == null
              ? "CORE 점수 대기 · 임의 대체 없음 · 매매 신호 아님"
              : `CORE 점수 ${view.gauge.score}/100 · ${view.statusLabel || "참고 지표"}`}
          </p>
          <p className="yds-cco__note yds-cco__note--warn">{view.scoreDisclaimer}</p>
          <p className={`yds-cco__trust-chip is-${trust.tone}`} title={trust.hint}>
            {trust.label}
          </p>
        </article>

        <article className="yds-cco__card">
          <h2>현재 신용 사이클 상황</h2>
          <p className={`yds-cco__regime-line is-${view.regime.tone}`}>
            <span className="yds-cco__dot" aria-hidden />
            <strong>{view.regime.labelKo}</strong>
          </p>
          <p className="yds-cco__regime-body">{view.regime.meaning}</p>
          {view.regime.investorCheck ? (
            <p className="yds-cco__hint">{view.regime.investorCheck}</p>
          ) : null}
          <dl className="yds-cco__kv">
            <div>
              <dt>관측 기준일</dt>
              <dd>{view.dateSplit?.core_observation || view.asOf || "—"}</dd>
            </div>
            <div>
              <dt>수집일</dt>
              <dd>{view.dateSplit?.core_retrieval || "—"}</dd>
            </div>
            <div>
              <dt>데이터 상태</dt>
              <dd>
                {[
                  trust.label,
                  view.statusLabel,
                  view.asOfIntegrity?.flags?.non_strict_pit ? "NON_STRICT_PIT" : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </dd>
            </div>
            <div>
              <dt>영역 확보</dt>
              <dd>{view.coverageLabel || fmtPct(view.coveragePct)}</dd>
            </div>
          </dl>
          <p className="yds-cco__hint">{trust.hint}</p>
          <p className="yds-cco__hint">{view.coverageNote}</p>
        </article>

        <article className="yds-cco__card">
          <h2>
            핵심 요약 <em>(직전 대비)</em>
          </h2>
          <ul className="yds-cco__summary">
            {view.summary.map((m) => (
              <li key={m.id} className={`is-${m.tone}`}>
                <button
                  type="button"
                  className="yds-cco__summary-btn"
                  onClick={() => m.available && onSelectIndicator(m.id)}
                  disabled={!m.available}
                >
                  <span className="mark" aria-hidden>
                    {m.mark}
                  </span>
                  <span className="label">{m.label}</span>
                  <span className="status">{m.status}</span>
                  <span className="detail">{m.detail}</span>
                </button>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="yds-cco__mid yds-cco__mid--series" aria-label="추세와 지표">
        <div className="yds-cco__series-stack">
          <article className="yds-cco__card yds-cco__series-card">
            <header className="yds-cco__series-head">
              <div>
                <p className="yds-cco__series-kicker">Funding · Liquidity</p>
                <h2>SOFR 단기 자금시장</h2>
              </div>
              <ul className="yds-cco__legend yds-cco__legend--inline" aria-label="SOFR 범례">
                <li className="is-sofr">SOFR (%)</li>
              </ul>
            </header>
            <p className="yds-cco__series-desc">
              단기 무위험 금리 관측 · 신용위험 점수와 합산하지 않음 · into_r_core=false
            </p>
            <CciChart
              points={view.chartPoints}
              yDomain={view.engine === "CORE_PRIMARY" ? ["auto", "auto"] : [0, 100]}
              seriesName="SOFR %"
              unitLabel="%"
              accent="sofr"
              height={210}
              periodHint={seriesPeriodHint(view.chartPoints)}
              asOfHint={view.dateSplit?.sofr_observation || null}
            />
          </article>

          {view.coreHistoryPoints?.length >= 2 ? (
            <article className="yds-cco__card yds-cco__series-card">
              <header className="yds-cco__series-head">
                <div>
                  <p className="yds-cco__series-kicker">CORE · Research series</p>
                  <h2>CORE 신용위험 점수 이력</h2>
                </div>
                <ul className="yds-cco__legend yds-cco__legend--inline" aria-label="CORE 범례">
                  <li className="is-core_hist">R_core (참고)</li>
                </ul>
              </header>
              <p className="yds-cco__series-desc">
                연구 패널 기반 과거 관측 · 미보정 참고 · 검증된 역사 점수로 해석하지 않음
                {view.historyMeta?.tip_as_of
                  ? ` · 최신 ${view.historyMeta.tip_as_of}=${view.historyMeta.tip_r_core}`
                  : ""}
              </p>
              <CciChart
                points={view.coreHistoryPoints}
                yDomain={[0, 100]}
                seriesName="R_core"
                unitLabel="0–100"
                accent="core"
                height={210}
                periodHint={seriesPeriodHint(view.coreHistoryPoints)}
                asOfHint={view.historyMeta?.tip_as_of || view.asOf || null}
              />
            </article>
          ) : null}
        </div>

        <article className="yds-cco__card yds-cco__table-card">
          <header className="yds-cco__series-head">
            <div>
              <p className="yds-cco__series-kicker">Snapshot</p>
              <h2>핵심 지표 현황</h2>
            </div>
          </header>
          <div className="yds-cco__table-wrap">
            <table className="yds-cco__table yds-cco__table--dense">
              <thead>
                <tr>
                  <th>지표</th>
                  <th>현재값</th>
                  <th>직전대비</th>
                  <th>위험도</th>
                </tr>
              </thead>
              <tbody>
                {view.tableRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.label}</td>
                    <td className="yds-cco__num">{row.value}</td>
                    <td className={row.deltaTone ? `is-${row.deltaTone}` : undefined}>
                      {row.delta}
                    </td>
                    <td>
                      <span className={`yds-cco__pill yds-cco__pill--${row.riskTone || "muted"}`}>
                        {row.risk}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="yds-cco__table-meta" aria-label="표 메타">
            <div>
              <dt>CORE 관측</dt>
              <dd>{view.dateSplit?.core_observation || view.asOf || "—"}</dd>
            </div>
            <div>
              <dt>수집</dt>
              <dd>{view.dateSplit?.core_retrieval || "—"}</dd>
            </div>
            <div>
              <dt>SOFR 관측</dt>
              <dd>{view.dateSplit?.sofr_observation || "—"}</dd>
            </div>
            <div>
              <dt>품질</dt>
              <dd>
                {[
                  view.asOfIntegrity?.flags?.non_strict_pit ? "NON_STRICT_PIT" : null,
                  view.statusLabel || null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </dd>
            </div>
          </dl>
          <p className="yds-cco__hint">
            DS/DQ/DR은 CORE 참고 점수 · SOFR/ON RRP는 유동성 참고(합산 없음)
          </p>
        </article>
      </section>

      <section className="yds-cco__bottom" aria-label="국면 가이드와 체크리스트">
        <article className="yds-cco__card">
          <h2>신용 사이클 단계 가이드</h2>
          <p className="yds-cco__hint">
            개념 안내용 단계입니다. 현재 단계가 확정된 것으로 해석하지 마세요.
          </p>
          <ol className="yds-cco__chevrons">
            {view.diagramSteps.map((step) => (
              <li
                key={step.id}
                className={`is-${step.tone}${step.active ? " is-active" : ""}`}
              >
                <strong>
                  {step.label} <em>({step.en})</em>
                </strong>
                <span>{step.blurb}</span>
              </li>
            ))}
          </ol>
        </article>

        <article className="yds-cco__card">
          <h2>
            체크리스트 <em>| 신용 경색 사전 감지 TOP 6</em>
          </h2>
          <p className="yds-cco__hint">보조 관찰 · 저장/자동 경고 없음 · 확정 신호 아님</p>
          <p className="yds-cco__hint">{view.checklistGuide}</p>
          <ul className="yds-cco__checks">
            {view.checklist.map((item) => (
              <li
                key={item.id}
                className={`yds-cco__check yds-cco__check--${String(item.state || "").toLowerCase()}`}
              >
                <span className="yds-cco__check-box" aria-hidden />
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.uiGroupLabel}</small>
                  <em>{item.stateLabel}</em>
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <IntegrationReadinessSection readiness={view.integrationReadiness} />

      <GovReferenceSection gov={view.govReference} />

      <footer className="yds-cco__foot">
        <p className="yds-cco__hint">
          실제 엔진 데이터만 표시 · 이미지 예시 수치 복사 없음 · HY/BBB는 사이클 영역만 · Panic 제외 · 미보정 연구 점수를 공식 투자 신호로 사용하지 않음 · FDIC/Treasury/SEC는 R_core 미합산 참고 레이어
        </p>
      </footer>
    </>
  )
}


function IntegrationReadinessSection({ readiness }) {
  const r = readiness || { ready: false }
  const tip = r.tip || {}
  const readyFlags = r.readiness || {}
  const gates = Array.isArray(r.gates) ? r.gates : []
  const catalog = r.catalog?.domain_role_summary || null
  return (
    <section className="yds-cco__integ" aria-label="CORE 데이터 통합 및 보정 준비도">
      <article className="yds-cco__card">
        <h2>CORE 데이터 통합 · 보정 준비도</h2>
        <p className="yds-cco__hint">
          Board만 Equal Domain 입력 · FDIC/Treasury/SEC/유동성은 참고 · 산식·점수는 이 패널에서
          변경하지 않습니다.
        </p>
        {!r.ready ? (
          <p className="yds-cco__note yds-cco__note--warn">준비도 미산출</p>
        ) : (
          <>
            <p className={`yds-cco__regime-line is-${readyFlags.product_score_promotion ? "green" : readyFlags.calibration_research ? "yellow" : "muted"}`}>
              <strong>{r.verdict}</strong> · {r.verdict_ko}
            </p>
            <dl className="yds-cco__kv">
              <div>
                <dt>CORE tip (고정)</dt>
                <dd>
                  DS {tip.DS ?? "—"} · DQ {tip.DQ ?? "—"} · DR {tip.DR ?? "—"} · R_core{" "}
                  {tip.R_core ?? "—"} · {tip.calibration_status || "NOT_CALIBRATED"}
                </dd>
              </div>
              <div>
                <dt>계산 입력</dt>
                <dd>{readyFlags.core_calc_inputs ? "READY (Board CORE 8)" : "미충족"}</dd>
              </div>
              <div>
                <dt>보정 연구 시작</dt>
                <dd>{readyFlags.calibration_research ? "READY" : "미충족"}</dd>
              </div>
              <div>
                <dt>공식 제품 승격</dt>
                <dd>{readyFlags.product_score_promotion ? "READY" : "NOT READY"}</dd>
              </div>
              <div>
                <dt>역사 시계열</dt>
                <dd>
                  R_core {r.history?.r_core_n ?? "—"}점 · {r.history?.first || "—"} →{" "}
                  {r.history?.tip || "—"}
                </dd>
              </div>
              <div>
                <dt>참고 레이어</dt>
                <dd>
                  FDIC {r.reference_layers?.fdic ? "OK" : "—"} · Treasury{" "}
                  {r.reference_layers?.treasury ? "OK" : "—"} · SEC{" "}
                  {r.reference_layers?.sec ? "OK" : "—"} · into_r_core=
                  {String(r.reference_layers?.into_r_core ?? false)}
                </dd>
              </div>
            </dl>
            {catalog ? (
              <div className="yds-cco__table-wrap">
                <table className="yds-cco__table">
                  <thead>
                    <tr>
                      <th>영역</th>
                      <th>CORE 계산</th>
                      <th>참고</th>
                      <th>보류</th>
                    </tr>
                  </thead>
                  <tbody>
                    {["DS", "DQ", "DR"].map((dom) => (
                      <tr key={dom}>
                        <td>{dom}</td>
                        <td>{(catalog[dom]?.core_calc || []).join(", ") || "—"}</td>
                        <td>{(catalog[dom]?.reference || []).join(", ") || "—"}</td>
                        <td>{(catalog[dom]?.deferred || []).join(", ") || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <ul className="yds-cco__checks">
              {gates.map((g) => (
                <li
                  key={g.id}
                  className={`yds-cco__check yds-cco__check--${g.ok ? "clear" : "watch"}`}
                >
                  <span className="yds-cco__check-box" aria-hidden />
                  <span>
                    <strong>
                      {g.ok ? "OK" : "GATE"} · {g.id}
                    </strong>
                    <em>{g.detail}</em>
                  </span>
                </li>
              ))}
            </ul>
            {(r.missing_for_product_promotion || []).length ? (
              <p className="yds-cco__hint">
                제품 승격 미충족:{" "}
                {(r.missing_for_product_promotion || []).map((m) => m.id).join(", ")}
              </p>
            ) : null}
          </>
        )}
      </article>
    </section>
  )
}

function GovReferenceSection({ gov }) {
  const g = gov || { ready: false, rows: [], connected: {} }
  const rows = Array.isArray(g.rows) ? g.rows : []
  const conn = g.connected || {}
  return (
    <section className="yds-cco__govref" aria-label="정부 공개 참고 데이터">
      <article className="yds-cco__card">
        <h2>정부 공개 참고 데이터 · FDIC / Treasury / SEC</h2>
        <p className="yds-cco__hint">
          Board CORE(DS/DQ/DR)와 별도 참고 레이어입니다. R_core·Equal Domain 점수에 합산하지 않습니다.
          실제 관측값만 표시하며 새 위험 점수를 만들지 않습니다.
        </p>
        <p className="yds-cco__hint">
          연결: FDIC {conn.fdic ? "OK" : "미확정"} · Treasury {conn.treasury ? "OK" : "미확정"} · SEC{" "}
          {conn.sec ? "OK" : "미확정"} · into_r_core=false · NON_STRICT_PIT · NOT_CALIBRATED
        </p>
        {!g.ready || !rows.length ? (
          <p className="yds-cco__note yds-cco__note--warn">참고 데이터 미연결 또는 미확정</p>
        ) : (
          <div className="yds-cco__table-wrap">
            <table className="yds-cco__table">
              <thead>
                <tr>
                  <th>지표</th>
                  <th>실제 관측값</th>
                  <th>위험 점수</th>
                  <th>관측일</th>
                  <th>발표일</th>
                  <th>출처·품질·권리</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.label}</strong>
                      <div className="yds-cco__hint">
                        {row.provider}
                        {row.domainRole ? ` · ${row.domainRole}` : ""}
                      </div>
                    </td>
                    <td>{row.valueDisplay ?? "미확정"}</td>
                    <td>—</td>
                    <td>{row.observationDate || "—"}</td>
                    <td>{row.publicationDate || "—"}</td>
                    <td>
                      {[row.qualityStatus, row.calibrationStatus, row.rightsStatus]
                        .filter(Boolean)
                        .join(" · ")}
                      <div className="yds-cco__hint">{row.source || ""}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(g.notes || []).slice(0, 3).map((n) => (
          <p key={n} className="yds-cco__hint">
            {n}
          </p>
        ))}
      </article>
    </section>
  )
}

function IndicatorsTab({ view, selectedId, onSelect }) {
  const row =
    view.indicators.find((i) => i.id === selectedId) ||
    view.indicators.find((i) => !i.licenseRestricted) ||
    view.indicators[0]
  const insight = view.insight

  return (
    <section className="yds-cco__secondary" aria-label="지표 상세">
      <article className="yds-cco__card">
        <h2>지표 상세 · CORE 8 + 유동성 2</h2>
        <p className="yds-cco__hint">
          신용 공급·대출 규모·실제 부실·SOFR·ON RRP. 개요는 4영역 요약만 유지합니다.
        </p>
        {insight ? (
          <p className="yds-cco__hint">
            {insight.core_level} · {insight.liquidity} · 다음:{" "}
            {(insight.next_watch || []).join(" / ")}
          </p>
        ) : null}
        <div className="yds-cco__chip-row">
          {view.indicators.map((i) => (
            <button
              key={i.id}
              type="button"
              className={`yds-cco__chip${row?.id === i.id ? " is-active" : ""}`}
              onClick={() => onSelect(i.id)}
            >
              {i.domain ? `${i.domain}·` : ""}
              {i.label}
            </button>
          ))}
        </div>
        {row ? (
          <>
            <dl className="yds-cco__kv">
              <div>
                <dt>지표</dt>
                <dd>{row.label}</dd>
              </div>
              <div>
                <dt>영역</dt>
                <dd>
                  {row.domain === "DS"
                    ? "신용 공급"
                    : row.domain === "DQ"
                      ? "대출 규모"
                      : row.domain === "DR"
                        ? "실제 부실"
                        : row.domain === "LIQ"
                          ? "유동성"
                          : row.domain || "—"}
                </dd>
              </div>
              <div>
                <dt>실제 관측값</dt>
                <dd>
                  {row.licenseRestricted
                    ? "비공개"
                    : row.valueKind === "BOARD_OBSERVATION" || row.observationValue != null
                      ? row.valueDisplay ?? "—"
                      : row.domain === "LIQ"
                        ? row.valueDisplay ?? "—"
                        : "미확보"}
                </dd>
              </div>
              <div>
                <dt>위험 점수(참고)</dt>
                <dd>
                  {row.licenseRestricted
                    ? "—"
                    : row.riskScore != null
                      ? `${row.riskScore} · NOT_CALIBRATED`
                      : "—"}
                </dd>
              </div>
              <div>
                <dt>이전 위험점수</dt>
                <dd>
                  {row.licenseRestricted
                    ? "—"
                    : row.previousValue != null
                      ? `${row.previousValue}${row.previousAsOf ? ` (${row.previousAsOf})` : ""}`
                      : "비교 보류"}
                </dd>
              </div>
              <div>
                <dt>변화 방향</dt>
                <dd>{row.changeLabel || "—"}</dd>
              </div>
              <div>
                <dt>관측 기준일</dt>
                <dd>{row.licenseRestricted ? "—" : row.observationDate || row.asOf || "—"}</dd>
              </div>
              <div>
                <dt>수집일</dt>
                <dd>{row.licenseRestricted ? "—" : row.retrievalDate || "—"}</dd>
              </div>
              <div>
                <dt>출처</dt>
                <dd>{row.source || "—"}</dd>
              </div>
              <div>
                <dt>품질·권리</dt>
                <dd>
                  {row.licenseRestricted
                    ? "제한"
                    : [
                        row.qualityStatus || row.quality,
                        row.calibrationStatus,
                        row.freshnessStatus,
                        row.rightsStatus,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                </dd>
              </div>
              <div>
                <dt>상태</dt>
                <dd>{row.statusLabel || "—"}</dd>
              </div>
            </dl>
            {row.easyExplain ? (
              <p className="yds-cco__hint">쉬운 설명: {row.easyExplain}</p>
            ) : null}
            {row.interpretation ? (
              <p className="yds-cco__hint">투자 관점: {row.interpretation}</p>
            ) : null}
            {row.changeDetail ? (
              <p className="yds-cco__hint">변화: {row.changeDetail}</p>
            ) : null}
            {Array.isArray(row.limits) && row.limits.length ? (
              <p className="yds-cco__hint">한계: {row.limits.join(" · ")}</p>
            ) : null}
          </>
        ) : (
          <p className="yds-cco__hint">표시할 지표가 없습니다.</p>
        )}
      </article>
    </section>
  )
}

function HistoryTab({ view }) {
  const episodes = Object.keys(view.history || {})
  const [episode, setEpisode] = useState(episodes[0] || "")
  const active = episode || episodes[0] || ""
  const path = view.history?.[active]?.path || []
  const points = path
    .filter((p) => p?.cci != null)
    .map((p) => ({ asOf: String(p.asOf || "").slice(0, 10), cci: Number(p.cci) }))

  return (
    <section className="yds-cco__secondary" aria-label="과거 사이클 비교">
      <article className="yds-cco__card">
        <h2>과거 사이클 비교</h2>
        <p className="yds-cco__hint">
          {HISTORY_COMPARE_COPY?.intro ||
            "확보된 이력 구간만 표시합니다. 데이터가 없으면 임의 에피소드를 만들지 않습니다."}
        </p>
        <p className="yds-cco__hint">
          연구 패널 기반 과거 관측 시계열입니다. 검증된 역사적 신용위험 점수로 해석하지 마세요.
        </p>
        <p className="yds-cco__hint">
          과거 점수는 현재와 산출 조건이 다를 수 있어 직접 비교에 주의가 필요합니다. WINDOW/GRADE는
          미보정 참고값입니다.
        </p>
        {view.historyMeta ? (
          <p className="yds-cco__hint">
            이력 구간 {view.historyMeta.series_n}점 · 점수 산출 {view.historyMeta.r_core_n}점
            {view.historyMeta.tip_as_of
              ? ` · 최신 ${view.historyMeta.tip_as_of}=${view.historyMeta.tip_r_core}`
              : ""}
          </p>
        ) : null}
        {episodes.length ? (
          <div className="yds-cco__chip-row">
            {episodes.map((id) => (
              <button
                key={id}
                type="button"
                className={`yds-cco__chip${active === id ? " is-active" : ""}`}
                onClick={() => setEpisode(id)}
              >
                {view.history?.[id]?.label || id}
              </button>
            ))}
          </div>
        ) : (
          <p className="yds-cco__hint">과거 에피소드 데이터가 아직 없습니다.</p>
        )}
        <CciChart
          points={points.length ? points : []}
          yDomain={points.length ? [0, 100] : ["auto", "auto"]}
          seriesName={points.length ? "R_core" : "—"}
        />
        {!points.length ? (
          <p className="yds-cco__hint">이력 포인트 부족 — 가짜 데이터를 표시하지 않습니다.</p>
        ) : null}
      </article>
    </section>
  )
}

function RiskReportTab({ view }) {
  const insight = view.insight
  return (
    <section className="yds-cco__secondary" aria-label="리스크 리포트">
      <article className="yds-cco__card">
        <h2>리스크 리포트</h2>
        <p className="yds-cco__hint">
          규칙 기반 요약 · 매수·매도 신호 아님 · 확정 국면 단정 없음
        </p>
        {insight ? (
          <ul className="yds-cco__summary">
            <li className="is-neutral">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">•</span>
                <span className="label">현재 위험</span>
                <span className="status">참고</span>
                <span className="detail">{insight.core_level}</span>
              </div>
            </li>
            <li className="is-warn">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">!</span>
                <span className="label">취약 영역</span>
                <span className="status">주의</span>
                <span className="detail">{insight.weakest_domain || "—"}</span>
              </div>
            </li>
            <li className="is-good">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">✓</span>
                <span className="label">완화 영역</span>
                <span className="status">참고</span>
                <span className="detail">{insight.easing_domain || "—"}</span>
              </div>
            </li>
            <li className="is-neutral">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">•</span>
                <span className="label">공급·규모·부실</span>
                <span className="status">관계</span>
                <span className="detail">
                  {[insight.supply_quantity, insight.realized, insight.conflict_plain]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </span>
              </div>
            </li>
            <li className="is-neutral">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">•</span>
                <span className="label">유동성</span>
                <span className="status">별도</span>
                <span className="detail">{insight.liquidity}</span>
              </div>
            </li>
            <li className="is-neutral">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">•</span>
                <span className="label">다음 확인</span>
                <span className="status">주시</span>
                <span className="detail">{(insight.next_watch || []).join(" · ") || "—"}</span>
              </div>
            </li>
            <li className="is-good">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">✓</span>
                <span className="label">한계</span>
                <span className="status">고지</span>
                <span className="detail">{(insight.limits || []).join(" · ")}</span>
              </div>
            </li>
          </ul>
        ) : (
          <ul className="yds-cco__summary">
            {(STRATEGY_FRAMES || []).slice(0, 4).map((frame) => (
              <li key={frame.id} className="is-neutral">
                <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                  <span className="mark">•</span>
                  <span className="label">{frame.title}</span>
                  <span className="status">참고</span>
                  <span className="detail">{(frame.points || [])[0] || ""}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>
      {view.liquidityGuide ? (
        <article className="yds-cco__card" style={{ marginTop: "0.9rem" }}>
          <h2>유동성 환경</h2>
          <p className="yds-cco__hint">
            단기 자금시장 참고 영역입니다. 신용위험 점수와 합산하지 않습니다.
          </p>
          <ul className="yds-cco__summary">
            <li className="is-neutral">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">•</span>
                <span className="label">SOFR</span>
                <span className="status">관찰</span>
                <span className="detail">{view.liquidityGuide.sofr?.observed}</span>
              </div>
            </li>
            <li className="is-neutral">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">•</span>
                <span className="label">ON RRP</span>
                <span className="status">관찰</span>
                <span className="detail">{view.liquidityGuide.on_rrp?.observed}</span>
              </div>
            </li>
            <li className="is-good">
              <div className="yds-cco__summary-btn" style={{ cursor: "default" }}>
                <span className="mark">✓</span>
                <span className="label">해석 한계</span>
                <span className="status">주의</span>
                <span className="detail">
                  {[
                    view.liquidityGuide.sofr?.cannot_alone,
                    view.liquidityGuide.on_rrp?.cannot_alone,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            </li>
          </ul>
          {view.technicalNote ? (
            <p className="yds-cco__hint">기술 상세: {view.technicalNote}</p>
          ) : null}
        </article>
      ) : null}

      <article className="yds-cco__card" style={{ marginTop: "0.9rem" }}>
        <h2>사전 감지 체크리스트</h2>
        <p className="yds-cco__hint">{view.checklistGuide}</p>
        <ul className="yds-cco__checks">
          {view.checklist.map((item) => (
            <li
              key={item.id}
              className={`yds-cco__check yds-cco__check--${String(item.state || "").toLowerCase()}`}
            >
              <span className="yds-cco__check-box" aria-hidden />
              <span>
                <strong>{item.label}</strong>
                <small>{item.uiGroupLabel}</small>
                <em>{item.stateLabel}</em>
              </span>
            </li>
          ))}
        </ul>
      </article>
    </section>
  )
}

function useElementWidth(minWidth = 1) {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const update = () => {
      const next = Math.floor(el.getBoundingClientRect().width)
      setWidth(next >= minWidth ? next : 0)
    }
    update()
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null
    ro?.observe(el)
    window.addEventListener("resize", update)
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [minWidth])
  return [ref, width]
}

const SERIES_ACCENT = {
  sofr: { stroke: "#9f8fdb", fill: "#9f8fdb" },
  core: { stroke: "#60a5fa", fill: "#60a5fa" },
  default: { stroke: "#9f8fdb", fill: "#9f8fdb" },
}

function seriesPeriodHint(points) {
  if (!Array.isArray(points) || points.length < 1) return null
  const first = String(points[0]?.asOf || "").slice(0, 10)
  const last = String(points[points.length - 1]?.asOf || "").slice(0, 10)
  if (!first || !last) return null
  return first === last ? first : `${first} → ${last}`
}

/** Sparse X ticks from real asOf values — dedupe by YYYY-MM to avoid repeated labels. */
function buildSparseAsOfTicks(points, maxTicks = 7) {
  if (!Array.isArray(points) || !points.length) return undefined
  const byMonth = new Map()
  for (const p of points) {
    const asOf = String(p?.asOf || "")
    if (!asOf) continue
    const month = asOf.slice(0, 7)
    if (!byMonth.has(month)) byMonth.set(month, asOf)
  }
  const months = [...byMonth.values()]
  if (!months.length) return undefined
  if (months.length <= maxTicks) return months
  const picked = []
  for (let i = 0; i < maxTicks; i += 1) {
    const idx = Math.round((i / (maxTicks - 1)) * (months.length - 1))
    picked.push(months[idx])
  }
  return [...new Set(picked)]
}

function formatAxisAsOf(v) {
  const s = String(v || "")
  if (s.length >= 7) return s.slice(0, 7)
  return s
}

function CciChart({
  points,
  yDomain = [0, 100],
  seriesName = "CCI",
  unitLabel = null,
  accent = "default",
  height = 210,
  periodHint = null,
  asOfHint = null,
}) {
  const [wrapRef, width] = useElementWidth(40)
  const data = Array.isArray(points) ? points : []
  const palette = SERIES_ACCENT[accent] || SERIES_ACCENT.default
  const fillId = `ydsCcoFill-${accent}`
  const ticks = useMemo(
    () => buildSparseAsOfTicks(data, width > 0 && width < 420 ? 4 : 7),
    [data, width],
  )

  if (!data.length) {
    return (
      <div className="yds-cco__chart-empty" role="status">
        <p>시계열 데이터 미연결</p>
        <span>확보된 시계열만 표시합니다. 단위가 다른 지표는 같은 축에 억지로 올리지 않습니다.</span>
      </div>
    )
  }

  const chartH = Math.max(160, Number(height) || 210)

  return (
    <div className="yds-cco__chart" ref={wrapRef}>
      {width > 0 ? (
        <AreaChart
          width={width}
          height={chartH}
          data={data}
          margin={{ top: 8, right: 10, left: 0, bottom: 4 }}
        >
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.fill} stopOpacity={0.14} />
              <stop offset="100%" stopColor={palette.fill} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(148,163,184,0.1)" vertical={false} />
          <XAxis
            dataKey="asOf"
            ticks={ticks}
            tick={{ fill: "#94a3b8", fontSize: 10 }}
            minTickGap={24}
            interval={0}
            tickFormatter={formatAxisAsOf}
          />
          <YAxis domain={yDomain} tick={{ fill: "#94a3b8", fontSize: 10 }} width={34} />
          <Tooltip
            contentStyle={{
              background: "#12162a",
              border: "1px solid rgba(148,163,184,0.25)",
              borderRadius: 8,
            }}
            formatter={(value) => [`${value}`, seriesName]}
            labelFormatter={(label) => `관측일 ${label}`}
          />
          <Area
            type="monotone"
            dataKey="cci"
            name={seriesName}
            stroke={palette.stroke}
            strokeWidth={2}
            fill={`url(#${fillId})`}
            dot={false}
            isAnimationActive={false}
            connectNulls={false}
          />
        </AreaChart>
      ) : (
        <div className="yds-cco__chart-empty">차트 영역 준비 중…</div>
      )}
      <div className="yds-cco__chart-meta">
        <span>단위: {unitLabel || seriesName}</span>
        {periodHint ? <span>기간 {periodHint}</span> : null}
        {asOfHint ? <span>기준 {asOfHint}</span> : null}
        <span>{data.length}점</span>
      </div>
    </div>
  )
}

function fmtPct(v) {
  if (v == null || !Number.isFinite(Number(v))) return "—"
  return `${v}%`
}

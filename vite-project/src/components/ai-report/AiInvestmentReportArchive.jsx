import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { useAppDataStore } from "../../store/appDataStore.js"
import { panicDataFromCycleRow, mergeCycleRows } from "../../utils/cycleHistoryUtils.js"
import { resolveCycleHistoryRows } from "../../utils/panicHistoryRows.js"
import { YDS_VALIDATION_EVENT_DATASET } from "../../trading-zone/ydsHistoricalValidationEvents.js"
import { buildAiDailyReport } from "../../trading-zone/ydsAiDailyReportEngine.js"
import { loadCreditCycleUiModel } from "../../credit-cycle/creditCycleBridge.js"
import { fetchDailyBottomBuySnapshot } from "../../utils/dailyBottomBuyApi.js"
import { useAiReportSavedIds } from "../../hooks/useAiReportSavedIds.js"
import { currentPublicAppUrl } from "../../utils/ydsPublicOrigin.js"
import {
  AI_REPORT_ARCHIVE_CATEGORY_LABEL,
  AI_REPORT_ARCHIVE_TABS,
  buildAiInvestmentReportArchive,
  buildRelatedArchiveEntries,
  collectArchiveTags,
  downloadArchiveReportPdf,
  filterAiReportArchiveEntries,
  shareArchiveReport,
} from "../../content/ydsAiInvestmentReportArchiveModel.js"

const PERIOD_OPTIONS = [
  { id: "all", label: "전체 기간" },
  { id: "30d", label: "최근 30일" },
  { id: "90d", label: "최근 90일" },
  { id: "365d", label: "최근 1년" },
  { id: "3y", label: "최근 3년" },
]

const SORT_OPTIONS = [
  { id: "newest", label: "최신순" },
  { id: "oldest", label: "오래된순" },
  { id: "title", label: "제목순" },
]

const HERO_POINTS = [
  "시장 위험의 원인과 전개",
  "주요 자산과 섹터의 투자 근거",
  "전략의 성과와 개선 방향",
]

function Thumb({ kind }) {
  const map = {
    credit: "◎",
    fear: "◇",
    etf: "▣",
    strategy: "✦",
    daily: "☰",
  }
  return (
    <div className={`yds-air__thumb yds-air__thumb--${kind || "daily"}`} aria-hidden="true">
      <span>{map[kind] || "☰"}</span>
    </div>
  )
}

function MiniChart({ chart }) {
  if (!chart?.points?.length) {
    return <div className="yds-air__chart-empty">{chart?.emptyText || "차트 데이터 없음"}</div>
  }
  return (
    <div className="yds-air__chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chart.points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`air-${chart.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a855f7" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#a855f7" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "#94a3b8", fontSize: 10 }}
            minTickGap={28}
            tickFormatter={(v) => String(v).slice(5)}
          />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} width={36} />
          <Tooltip
            contentStyle={{
              background: "#12162a",
              border: "1px solid rgba(148,163,184,0.2)",
              borderRadius: 8,
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#a855f7"
            fill={`url(#air-${chart.id})`}
            strokeWidth={2}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      {chart.asOf ? <p className="yds-air__chart-asof">기준일 {chart.asOf}</p> : null}
    </div>
  )
}

export default function AiInvestmentReportArchive() {
  const [searchParams, setSearchParams] = useSearchParams()
  const storeRows = useAppDataStore((s) => s.cycleMetricHistory)
  const deskMarketReport = useAppDataStore((s) => s.deskMarketReport)
  const deskMarketReportKey = useAppDataStore((s) => s.deskMarketReportKey)
  const { savedIds, isSaved, toggleSaved } = useAiReportSavedIds()

  const [creditModel, setCreditModel] = useState(null)
  const [etfPayload, setEtfPayload] = useState(null)
  const [shareNote, setShareNote] = useState("")
  const [mobilePane, setMobilePane] = useState("list")

  const category = searchParams.get("cat") || "all"
  const query = searchParams.get("q") || ""
  const period = searchParams.get("period") || "all"
  const tag = searchParams.get("tag") || "all"
  const sort = searchParams.get("sort") || "newest"
  const view = searchParams.get("view") === "card" ? "card" : "list"
  const savedOnly = searchParams.get("saved") === "1"
  const selectedId = searchParams.get("id") || ""
  const detailTab = searchParams.get("tab") || "overview"

  const history = useMemo(
    () => resolveCycleHistoryRows(mergeCycleRows(storeRows ?? [], [])),
    [storeRows],
  )
  const latestCycleRow = history[history.length - 1] ?? null
  const latestSnapshot = useMemo(() => {
    if (!latestCycleRow) return null
    const panic = panicDataFromCycleRow(latestCycleRow)
    if (panic) return { ...latestCycleRow, ...panic, date: latestCycleRow.date ?? panic.updatedAt }
    return latestCycleRow
  }, [latestCycleRow])

  const dailyReport = useMemo(
    () =>
      buildAiDailyReport(YDS_VALIDATION_EVENT_DATASET, {
        latestSnapshot,
        extraRows: history,
      }),
    [latestSnapshot, history],
  )

  useEffect(() => {
    let cancelled = false
    loadCreditCycleUiModel()
      .then((dto) => {
        if (!cancelled) setCreditModel(dto)
      })
      .catch(() => {
        if (!cancelled) setCreditModel(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const ac = new AbortController()
    fetchDailyBottomBuySnapshot({ signal: ac.signal })
      .then((payload) => {
        if (!cancelled) setEtfPayload(payload)
      })
      .catch(() => {
        if (!cancelled) setEtfPayload(null)
      })
    return () => {
      cancelled = true
      ac.abort()
    }
  }, [])

  const archive = useMemo(
    () =>
      buildAiInvestmentReportArchive({
        dailyReport,
        deskReport: deskMarketReport,
        deskReportKey: deskMarketReportKey,
        creditModel,
        etfPayload,
        events: YDS_VALIDATION_EVENT_DATASET,
      }),
    [dailyReport, deskMarketReport, deskMarketReportKey, creditModel, etfPayload],
  )

  const allTags = useMemo(() => collectArchiveTags(archive.entries), [archive.entries])

  const filtered = useMemo(
    () =>
      filterAiReportArchiveEntries(archive.entries, {
        category,
        query,
        period,
        tag,
        savedOnly,
        savedIds,
        sort,
      }),
    [archive.entries, category, query, period, tag, savedOnly, savedIds, sort],
  )

  const selected =
    filtered.find((e) => e.id === selectedId) ||
    archive.entries.find((e) => e.id === selectedId) ||
    filtered[0] ||
    null

  const related = useMemo(
    () => buildRelatedArchiveEntries(selected, archive.entries, 4),
    [selected, archive.entries],
  )

  useEffect(() => {
    if (!selected?.id) return
    if (selectedId === selected.id) return
    const next = new URLSearchParams(searchParams)
    next.set("id", selected.id)
    setSearchParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only sync when selection identity drifts
  }, [selected?.id, selectedId])

  function patchParams(patch) {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      const clearDefault =
        (k === "cat" && (v === "all" || !v)) ||
        (k === "tag" && (v === "all" || !v)) ||
        (k === "period" && (v === "all" || !v)) ||
        (k === "q" && !v) ||
        (k === "saved" && !v) ||
        (k === "view" && (!v || v === "list")) ||
        (k === "sort" && (!v || v === "newest")) ||
        (k === "tab" && (!v || v === "overview")) ||
        (k === "id" && !v) ||
        v == null ||
        v === false

      if (clearDefault) next.delete(k)
      else next.set(k, String(v))
    }
    setSearchParams(next, { replace: true })
  }

  function selectReport(id) {
    patchParams({ id, tab: "overview" })
    setMobilePane("detail")
  }

  async function onShare() {
    if (!selected) return
    const url = currentPublicAppUrl(`/ai-daily-report?id=${encodeURIComponent(selected.id)}`)
    const result = await shareArchiveReport(selected, url)
    if (result.aborted) return
    if (result.ok && result.method === "clipboard") setShareNote("링크를 복사했습니다")
    else if (result.ok) setShareNote("공유되었습니다")
    else setShareNote("공유를 지원하지 않는 환경입니다")
    setTimeout(() => setShareNote(""), 2200)
  }

  function scrollToSection(sectionId) {
    patchParams({ tab: "overview" })
    requestAnimationFrame(() => {
      const el = document.getElementById(`air-sec-${sectionId}`)
      el?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  return (
    <div className="yds-air">
      <header className="yds-air__header">
        <div className="yds-air__header-main">
          <div className="yds-air__icon" aria-hidden="true">
            📄
          </div>
          <div>
            <h1 className="yds-air__title">AI 투자 리포트</h1>
            <p className="yds-air__sub">심층 분석과 전문 보고서 아카이브</p>
          </div>
        </div>
        <p className="yds-air__stamp">
          최종 업데이트 : <strong>{archive.updatedAt}</strong>
        </p>
      </header>

      <section className="yds-air__hero" aria-label="소개">
        <div className="yds-air__hero-copy">
          <p className="yds-air__hero-kicker">데이터 기반 · AI 심층 분석</p>
          <p className="yds-air__hero-title">시장의 위험, 기회, 전략을 하나의 리포트로</p>
        </div>
        <div className="yds-air__hero-visual" aria-hidden="true">
          <div className="yds-air__hero-orb" />
          <div className="yds-air__hero-grid" />
        </div>
        <ul className="yds-air__hero-points">
          {HERO_POINTS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <div className="yds-air__tabs" role="tablist" aria-label="리포트 카테고리">
        {AI_REPORT_ARCHIVE_TABS.map((tab) => {
          const count = archive.categoryCounts[tab.id] ?? 0
          const active = category === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`yds-air__tab${active ? " is-active" : ""}`}
              onClick={() => patchParams({ cat: tab.id === "all" ? "all" : tab.id, id: "" })}
            >
              {tab.label}
              <span className="yds-air__tab-count">{count}</span>
            </button>
          )
        })}
      </div>

      <div className="yds-air__filters">
        <label className="yds-air__search">
          <span className="sr-only">검색</span>
          <input
            type="search"
            value={query}
            placeholder="리포트 제목, 내용, 키워드 검색"
            onChange={(e) => patchParams({ q: e.target.value })}
          />
        </label>
        <select
          className="yds-air__select"
          value={period}
          aria-label="분석 기간"
          onChange={(e) => patchParams({ period: e.target.value })}
        >
          {PERIOD_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          className="yds-air__select"
          value={tag}
          aria-label="태그"
          onChange={(e) => patchParams({ tag: e.target.value })}
        >
          <option value="all">전체 태그</option>
          {allTags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          className="yds-air__select"
          value={sort}
          aria-label="정렬"
          onChange={(e) => patchParams({ sort: e.target.value })}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`yds-air__chip${savedOnly ? " is-active" : ""}`}
          onClick={() => patchParams({ saved: savedOnly ? false : "1" })}
        >
          내 저장 리포트
        </button>
        <div className="yds-air__view-toggle" role="group" aria-label="보기 방식">
          <button
            type="button"
            className={view === "list" ? "is-active" : ""}
            onClick={() => patchParams({ view: "list" })}
          >
            목록
          </button>
          <button
            type="button"
            className={view === "card" ? "is-active" : ""}
            onClick={() => patchParams({ view: "card" })}
          >
            카드
          </button>
        </div>
      </div>

      <div className={`yds-air__workspace${mobilePane === "detail" ? " is-detail" : ""}`}>
        <section
          className={`yds-air__list yds-air__list--${view}`}
          aria-label="리포트 목록"
        >
          {filtered.length === 0 ? (
            <div className="yds-air__empty">조건에 맞는 실제 리포트가 없습니다.</div>
          ) : (
            filtered.map((item) => {
              const active = selected?.id === item.id
              return (
                <article
                  key={item.id}
                  className={`yds-air__item${active ? " is-selected" : ""}`}
                >
                  <button
                    type="button"
                    className="yds-air__item-main"
                    onClick={() => selectReport(item.id)}
                  >
                    <Thumb kind={item.thumbnailKind} />
                    <div className="yds-air__item-body">
                      <div className="yds-air__item-top">
                        <h2 className="yds-air__item-title">{item.title}</h2>
                        <span className="yds-air__badge">{item.badge}</span>
                      </div>
                      <p className="yds-air__item-sub">{item.subtitle}</p>
                      <div className="yds-air__item-meta">
                        <span>분석 기준일: {item.asOf || "—"}</span>
                        <span>{item.readMinutes}분 읽기</span>
                      </div>
                      {item.tags?.length ? (
                        <div className="yds-air__tags">
                          {item.tags.map((t) => (
                            <span key={t}>{t}</span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`yds-air__save-icon${isSaved(item.id) ? " is-on" : ""}`}
                    aria-label={isSaved(item.id) ? "저장 해제" : "저장"}
                    onClick={() => toggleSaved(item.id)}
                  >
                    {isSaved(item.id) ? "★" : "☆"}
                  </button>
                </article>
              )
            })
          )}
        </section>

        <aside className="yds-air__detail" aria-label="선택 리포트 상세">
          <button
            type="button"
            className="yds-air__back"
            onClick={() => setMobilePane("list")}
          >
            ← 목록
          </button>

          {!selected ? (
            <div className="yds-air__empty">리포트를 선택하세요.</div>
          ) : (
            <>
              <div className="yds-air__detail-head">
                <div>
                  <div className="yds-air__detail-badges">
                    <span className="yds-air__badge">
                      {selected.archiveCategory
                        ? AI_REPORT_ARCHIVE_CATEGORY_LABEL[selected.archiveCategory]
                        : selected.badge}
                    </span>
                    <span className="yds-air__meta-pill">분석 기준일 {selected.asOf || "—"}</span>
                    <span className="yds-air__meta-pill">{selected.readMinutes}분 읽기</span>
                  </div>
                  <h2 className="yds-air__detail-title">{selected.title}</h2>
                </div>
                <div className="yds-air__detail-actions">
                  <button
                    type="button"
                    className={isSaved(selected.id) ? "is-on" : ""}
                    onClick={() => toggleSaved(selected.id)}
                  >
                    {isSaved(selected.id) ? "저장됨" : "저장"}
                  </button>
                  <button type="button" onClick={onShare}>
                    공유
                  </button>
                  <button type="button" onClick={() => downloadArchiveReportPdf(selected)}>
                    PDF 다운로드
                  </button>
                </div>
              </div>
              {shareNote ? <p className="yds-air__share-note">{shareNote}</p> : null}

              <div className="yds-air__detail-tabs" role="tablist">
                {[
                  { id: "overview", label: "개요" },
                  { id: "toc", label: "목차" },
                  { id: "charts", label: "주요 차트" },
                  { id: "related", label: "관련 리포트" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={detailTab === t.id}
                    className={detailTab === t.id ? "is-active" : ""}
                    onClick={() => patchParams({ tab: t.id })}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="yds-air__detail-body">
                {detailTab === "overview" ? (
                  <div className="yds-air__overview">
                    <section className="yds-air__concl">
                      <h3>핵심 결론</h3>
                      <p className="yds-air__concl-main">{selected.overview.keyConclusion}</p>
                    </section>
                    <section>
                      <h3>주요 분석 내용</h3>
                      <ul>
                        {(selected.overview.analysisPoints || []).map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </section>
                    <section>
                      <h3>투자 시사점</h3>
                      <ul>
                        {(selected.overview.implications || []).length ? (
                          selected.overview.implications.map((p) => <li key={p}>{p}</li>)
                        ) : (
                          <li>표시할 시사점이 없습니다.</li>
                        )}
                      </ul>
                    </section>
                    <section>
                      <h3>주의사항</h3>
                      <ul>
                        {(selected.overview.caveats || []).map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </section>
                    <div className="yds-air__full-sections">
                      {selected.sections.map((s) => (
                        <section key={s.id} id={`air-sec-${s.id}`}>
                          <h3>{s.title}</h3>
                          <ul>
                            {(s.paragraphs || []).map((p) => (
                              <li key={p}>{p}</li>
                            ))}
                          </ul>
                        </section>
                      ))}
                    </div>
                  </div>
                ) : null}

                {detailTab === "toc" ? (
                  <ol className="yds-air__toc">
                    {selected.toc.map((t, i) => (
                      <li key={t.id}>
                        <button type="button" onClick={() => scrollToSection(t.id)}>
                          {i + 1}. {t.title}
                        </button>
                      </li>
                    ))}
                  </ol>
                ) : null}

                {detailTab === "charts" ? (
                  <div className="yds-air__charts">
                    {(selected.charts || []).length === 0 ? (
                      <div className="yds-air__chart-empty">이 리포트에 포함된 차트가 없습니다.</div>
                    ) : (
                      selected.charts.map((c) => (
                        <article key={c.id} className="yds-air__chart-card">
                          <h3>{c.title}</h3>
                          <MiniChart chart={c} />
                        </article>
                      ))
                    )}
                  </div>
                ) : null}

                {detailTab === "related" ? (
                  <div className="yds-air__related">
                    {related.length === 0 ? (
                      <div className="yds-air__empty">유사한 관련 리포트가 없습니다.</div>
                    ) : (
                      related.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          className="yds-air__related-item"
                          onClick={() => selectReport(r.id)}
                        >
                          <strong>{r.title}</strong>
                          <span>
                            {r.badge} · {r.asOf || "—"}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
              </div>

              <section className="yds-air__preview" aria-label="핵심 결론 미리보기">
                <h3>핵심 결론 미리보기</h3>
                <p className="yds-air__preview-judg">
                  <span aria-hidden="true">✓</span> {selected.conclusionPreview.judgment}
                </p>
                <div className="yds-air__preview-grid">
                  <div>
                    <h4>주요 근거</h4>
                    <ul>
                      {(selected.conclusionPreview.reasons || []).length ? (
                        selected.conclusionPreview.reasons.map((p) => <li key={p}>{p}</li>)
                      ) : (
                        <li>데이터 없음</li>
                      )}
                    </ul>
                  </div>
                  <div>
                    <h4>위험 요인</h4>
                    <ul>
                      {(selected.conclusionPreview.risks || []).length ? (
                        selected.conclusionPreview.risks.map((p) => <li key={p}>{p}</li>)
                      ) : (
                        <li>데이터 없음</li>
                      )}
                    </ul>
                  </div>
                  <div>
                    <h4>투자 시사점</h4>
                    <ul>
                      {(selected.conclusionPreview.implications || []).length ? (
                        selected.conclusionPreview.implications.map((p) => <li key={p}>{p}</li>)
                      ) : (
                        <li>데이터 없음</li>
                      )}
                    </ul>
                  </div>
                </div>
                {selected.fullPath ? (
                  <Link className="yds-air__read-full" to={selected.fullPath}>
                    전체 리포트 읽기 →
                  </Link>
                ) : (
                  <button type="button" className="yds-air__read-full" disabled>
                    전체 리포트 경로 없음
                  </button>
                )}
              </section>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}

/**
 * AI 투자 인사이트 표시 모델.
 * 축별 엔진 결과를 나란히 보여줄 뿐, 합산 점수를 만들지 않는다.
 */
import {
  buildInsightHeroCopy,
  buildInsightStatusPills,
} from "./ydsInsightDashboardModel.js"
import { resolveHomeRegimeLabel } from "./ydsHomeSummaryEngine.js"
import { REGIME_GUIDE, REGIME_SHORT_KO } from "../credit-cycle/creditCycleContent.js"

/**
 * @param {{
 *   credit: object
 *   fear: object
 *   panicGauge: object
 *   etf: object
 *   equity?: object
 *   judgment: object
 *   coreRisk?: object | null
 * }} input
 */
export function buildAiInsightDashboardView(input) {
  const credit = input?.credit || {}
  const fear = input?.fear || {}
  const panicGauge = input?.panicGauge || {}
  const etf = input?.etf || {}
  const equity = input?.equity || {}
  const judgment = input?.judgment || {}
  const coreRisk = input?.coreRisk || null
  const rCore =
    coreRisk?.R_core != null && Number.isFinite(Number(coreRisk.R_core))
      ? Number(coreRisk.R_core)
      : null

  const hero = buildInsightHeroCopy(credit, panicGauge, etf, coreRisk)
  const pills = buildInsightStatusPills(credit, panicGauge, etf, coreRisk)
  const creditPill = pills.find((p) => p.id === "credit")
  const fearPill = pills.find((p) => p.id === "fear")
  const dbbPill = pills.find((p) => p.id === "dbb")

  const regimeId = resolveHomeRegimeLabel(credit?.regime)
  const regimeGuide = REGIME_GUIDE.find((g) => g.id === regimeId)
  const uncal =
    coreRisk?.calibration_status === "NOT_CALIBRATED" || !coreRisk?.risk_grade

  const creditCard = {
    title: "신용 위험",
    status: creditPill?.value || "대기",
    tone: creditPill?.tone || "muted",
    direction: credit?.staleNames?.length
      ? "STALE 확인"
      : credit?.hold
        ? "판단 유보"
        : rCore != null
          ? uncal
            ? "CORE 미보정 참고"
            : "CORE 관측"
          : credit?.cci != null
            ? "CCI 보조"
            : "데이터 확인",
    body:
      rCore != null
        ? hero.lead ||
          "중장기 신용위험(CORE)을 우선 확인합니다. CCI는 보조 참고입니다."
        : regimeGuide?.meaning ||
          (credit?.loading
            ? "신용 사이클 데이터를 불러오는 중입니다."
            : "HY·BBB 원시 수치는 라이선스 제한으로 비공개입니다. CCI·국면만 표시합니다."),
    meta:
      rCore != null
        ? `CORE ${rCore}/100 · CCI ${credit?.cciDisplay || "—"} (보조)`
        : `CCI ${credit?.cciDisplay || "—"} · ${REGIME_SHORT_KO[regimeId] || credit?.regimeDisplay || "—"}`,
  }

  const vixText = fear?.vix?.missing ? "—" : fear?.vix?.display || "—"
  const cnnText = fear?.cnn?.missing ? "—" : fear?.cnn?.display || "—"
  const pcText = fear?.putCall?.display || "데이터 없음"

  const fearCard = {
    title: "시장 공포",
    status: fearPill?.value || "유보",
    tone: fearPill?.tone || "muted",
    direction: panicGauge?.ready ? "패닉지수 기준" : "판단 유보",
    body: panicGauge?.ready
      ? `VIX ${vixText} / CNN ${cnnText} / Put·Call ${pcText}`
      : "VIX · CNN · Put/Call이 모두 있어야 패닉지수를 표시합니다. HY·BBB·BofA는 포함하지 않습니다.",
    meta: panicGauge?.ready
      ? `패닉지수 ${panicGauge.scoreDisplay}${panicGauge.unit || "/100"}`
      : "패닉지수 —",
  }

  const dbbCard = {
    title: "매수 기회",
    status: dbbPill?.value || "없음",
    tone: dbbPill?.tone || "muted",
    direction: etf?.loading ? "로딩" : etf?.ready ? "DBB 스냅샷" : "데이터 없음",
    body: etf?.message || "ETF·개별 종목 DBB 신호를 확인합니다. Panic·CCI와 합산하지 않습니다.",
    meta: equity?.message
      ? `ETF 후보 ${etf?.candidateCount ?? "—"} · ${equity.message}`
      : `ETF 후보 ${etf?.candidateCount ?? "—"}종`,
  }

  /** @type {Array<{ id: string, text: string }>} */
  const points = []
  if (creditCard.status && creditCard.status !== "로딩") {
    points.push({
      id: "credit",
      text: `신용: ${creditCard.status} · ${creditCard.meta}`,
    })
  }
  if (fearCard.status) {
    points.push({
      id: "fear",
      text: panicGauge?.ready
        ? `시장 공포: ${fearCard.status} · ${fearCard.meta}`
        : `시장 공포: ${fearCard.status} (지표 확인 필요)`,
    })
  }
  if (etf?.ready || etf?.loading) {
    points.push({
      id: "dbb",
      text: `매수 기회(DBB): ${dbbCard.status} · ${etf.message || dbbCard.meta}`,
    })
  }
  if (judgment?.lines?.[0]) {
    points.push({ id: "note", text: judgment.lines[0] })
  }
  while (points.length < 4 && judgment?.lines?.[points.length]) {
    const line = judgment.lines[points.length]
    if (!points.some((p) => p.text === line)) {
      points.push({ id: `j-${points.length}`, text: line })
    } else break
  }

  const composite = judgment?.deferred
    ? {
        ready: false,
        title: "YDS 종합 판단",
        status: "데이터 연결 전 · 종합 유보",
        tone: "muted",
        body: judgment.headline || "축별 결과가 충분할 때 종합 문구를 표시합니다. 임의 위험 등급을 만들지 않습니다.",
      }
    : {
        ready: true,
        title: "YDS 종합 판단",
        status: hero.phaseLabel,
        tone: hero.phaseTone || "neutral",
        body: `${judgment.headline || hero.lead} ${hero.detail || ""}`.trim(),
      }

  const metricBar = [
    {
      id: "vix",
      label: "VIX",
      value: fear?.vix?.missing ? "데이터 없음" : fear?.vix?.display || "데이터 없음",
      hint: fear?.asOf ? `기준 ${fear.asOf}` : "패닉 축",
      tone: fear?.vix?.missing ? "muted" : "neutral",
    },
    {
      id: "cnn",
      label: "CNN F&G",
      value: fear?.cnn?.missing ? "데이터 없음" : fear?.cnn?.display || "데이터 없음",
      hint: fear?.asOf ? `기준 ${fear.asOf}` : "패닉 축",
      tone: fear?.cnn?.missing ? "muted" : "neutral",
    },
    {
      id: "pc",
      label: "Put/Call",
      value: fear?.putCall?.ok ? fear.putCall.display : fear?.putCall?.display || "데이터 없음",
      hint: fear?.putCall?.ok ? "패닉 축" : fear?.putCall?.reason || "패닉 축",
      tone: fear?.putCall?.ok ? "good" : "muted",
    },
    {
      id: "hy",
      label: "HY Spread",
      value: "비공개",
      hint: "신용 축 · 라이선스 제한",
      tone: "muted",
    },
    {
      id: "bbb",
      label: "BBB Spread",
      value: "비공개",
      hint: "신용 축 · 라이선스 제한",
      tone: "muted",
    },
    {
      id: "dbb",
      label: "DBB 후보",
      value: etf?.ready ? String(etf.candidateCount ?? 0) : etf?.loading ? "로딩" : "데이터 없음",
      hint: etf?.asOf ? `기준 ${etf.asOf}` : "DBB 축 · ≥3/4 건수",
      tone: etf?.ready && etf.candidateCount > 0 ? "good" : "muted",
    },
  ]

  return {
    hero,
    composite,
    creditCard,
    fearCard,
    dbbCard,
    points: points.slice(0, 4),
    metricBar,
    judgment,
  }
}

/**
 * @param {Array<{ asOf?: string, cci?: number | null }> | null | undefined} cciPath
 */
export function buildAiInsightCciChartPoints(cciPath) {
  const rows = Array.isArray(cciPath) ? cciPath : []
  return rows
    .filter((p) => p && p.cci != null && Number.isFinite(Number(p.cci)))
    .map((p) => ({
      date: String(p.asOf || "").slice(0, 10),
      value: Number(p.cci),
    }))
    .filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.date))
}

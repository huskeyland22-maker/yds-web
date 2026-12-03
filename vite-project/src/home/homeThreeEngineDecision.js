/**
 * Task 175 — Home three-engine decision narrative.
 * CORE (structural) · Panic (short-term fear) · DBB (execution opportunity).
 * Never averages scores. Never lets DBB offset risk. combined_score stays null.
 */

/**
 * @param {{
 *   coreRisk?: object|null
 *   panicScore?: number|null
 *   panicQualityStatus?: string|null
 *   fear?: object|null
 *   etf?: object|null
 *   equity?: object|null
 * }} input
 */
export function buildHomeThreeEngineDecision(input = {}) {
  const core = assessCoreAxis(input.coreRisk)
  const panic = assessPanicAxis(input.panicScore, input.fear, input.panicQualityStatus)
  const dbb = assessDbbAxis(input.etf, input.equity)

  const trust = {
    combined_score: null,
    market_regime_computed: null,
    score_averaging: false,
    dbb_offsets_risk: false,
    hy_bbb_in_panic: false,
    data_trust_label: trustLabel(core, panic, dbb),
  }

  return {
    schema_version: "yds_home_three_engine_decision-175-0.1.0",
    axes: { core, panic, dbb },
    trust,
    headline: buildHeadline(core, panic, dbb),
    guidance: buildGuidance(core, panic, dbb),
    lines: [core.summary, panic.summary, dbb.summary].filter(Boolean).slice(0, 3),
  }
}

function assessCoreAxis(coreRisk) {
  const r =
    coreRisk?.R_core != null && Number.isFinite(Number(coreRisk.R_core))
      ? Number(coreRisk.R_core)
      : null
  const uncal =
    coreRisk?.calibration_status === "NOT_CALIBRATED" || !coreRisk?.risk_grade
  const freshness = coreRisk?.as_of_integrity?.freshness || null
  const asOf = coreRisk?.as_of || null
  const retrieval = coreRisk?.retrieval_date || null

  if (r == null) {
    return {
      id: "core",
      role: "중장기 구조적 신용 위험",
      status: "INSUFFICIENT",
      score: null,
      summary: "중장기 신용위험(CORE)을 아직 확정할 수 없습니다.",
      as_of: asOf,
      retrieval_date: retrieval,
      freshness,
    }
  }

  let band = "moderate"
  if (r >= 60) band = "elevated"
  else if (r < 40) band = "calm"

  return {
    id: "core",
    role: "중장기 구조적 신용 위험",
    status: uncal ? "REFERENCE_UNCALIBRATED" : "OK",
    score: r,
    band,
    summary:
      band === "elevated"
        ? uncal
          ? `CORE 연구용 참고 점수 ${r}은 중장기 신용위험이 높은 편으로 관찰됩니다. 공식 투자 위험 점수는 아닙니다.`
          : `중장기 신용위험(CORE ${r})이 높은 편입니다.`
        : band === "calm"
          ? uncal
            ? `CORE 연구용 참고 점수 ${r}은 상대적으로 낮은 편으로 관찰됩니다. 공식 투자 위험 점수는 아닙니다.`
            : `중장기 신용위험(CORE ${r})은 상대적으로 낮은·안정 구간에 가깝습니다.`
          : uncal
            ? `CORE 연구용 참고 점수 ${r}은 중간 구간의 참고값입니다. 공식 투자 위험 점수는 아닙니다.`
            : `중장기 신용위험(CORE ${r})은 중간 구간의 참고값입니다.`,
    as_of: asOf,
    retrieval_date: retrieval,
    freshness,
  }
}

function assessPanicAxis(panicScore, fear, qualityStatus = null) {
  const score =
    panicScore != null && Number.isFinite(Number(panicScore)) ? Number(panicScore) : null
  const triadMissing = Boolean(
    fear?.vix?.missing || fear?.cnn?.missing || fear?.putCall?.missing || fear?.putCall?.ok === false,
  )

  if (score == null) {
    const status =
      qualityStatus === "DEGRADED"
        ? "DEGRADED"
        : triadMissing || !fear
          ? "BLOCKED_MISSING_INPUT"
          : qualityStatus === "BLOCKED"
            ? "BLOCKED_MISSING_INPUT"
            : "UNTRUSTED_OR_INCOMPLETE"
    return {
      id: "panic",
      role: "단기 시장 공포·충격",
      status,
      score: null,
      summary:
        status === "DEGRADED"
          ? "단기 시장 공포는 제한적 참고만 가능합니다. 공식 Panic V2 점수는 제공하지 않습니다."
          : "단기 시장 공포(Panic) 점수가 확정되지 않았습니다. VIX·CNN·Put/Call만 사용합니다.",
      metrics: {
        vix: fear?.vix?.display ?? "—",
        cnn: fear?.cnn?.display ?? "—",
        putCall: fear?.putCall?.display ?? "—",
      },
      qualityStatus: qualityStatus || null,
    }
  }

  let band = "watch"
  if (score >= 60) band = "high_fear"
  else if (score < 40) band = "low_fear"

  return {
    id: "panic",
    role: "단기 시장 공포·충격",
    status: "OK",
    score,
    band,
    summary:
      band === "high_fear"
        ? `단기 시장 공포(Panic ${score})가 높은 구간입니다.`
        : band === "low_fear"
          ? `단기 시장 공포(Panic ${score})는 상대적으로 낮은·중립에 가깝습니다.`
          : `단기 시장 공포(Panic ${score})는 경계 구간입니다.`,
    metrics: {
      vix: fear?.vix?.display ?? "—",
      cnn: fear?.cnn?.display ?? "—",
      putCall: fear?.putCall?.display ?? "—",
    },
  }
}

function assessDbbAxis(etf, equity) {
  const candidates = Number(etf?.candidateCount) || 0
  const watch = Number(etf?.watchCount) || 0
  const equityMsg = equity?.message || null

  if (!etf?.ready && !equity?.ready) {
    return {
      id: "dbb",
      role: "저점 매수 기회·실행",
      status: "INSUFFICIENT",
      candidateCount: 0,
      watchCount: 0,
      summary: "저점 매수(DBB) 기회를 아직 확인할 수 없습니다.",
    }
  }

  return {
    id: "dbb",
    role: "저점 매수 기회·실행",
    status: candidates > 0 ? "OPPORTUNITY" : watch > 0 ? "WATCH" : "QUIET",
    candidateCount: candidates,
    watchCount: watch,
    summary:
      candidates > 0
        ? `저점 매수 후보(ETF N/4≥3) ${candidates}건이 있습니다. 위험 점수를 상쇄하지 않습니다.`
        : watch > 0
          ? `매수 후보는 없고 관심(2/4) ${watch}건입니다. 관망·관찰을 유지하세요.`
          : `현재 DBB 매수 후보는 제한적입니다${equityMsg ? ` · ${equityMsg}` : ""}.`,
  }
}

function trustLabel(core, panic, dbb) {
  const gaps = []
  if (core.status === "INSUFFICIENT") gaps.push("CORE")
  if (
    panic.status === "BLOCKED_MISSING_INPUT" ||
    panic.status === "UNTRUSTED_OR_INCOMPLETE" ||
    panic.status === "DEGRADED"
  ) {
    gaps.push("Panic")
  }
  if (dbb.status === "INSUFFICIENT") gaps.push("DBB")
  if (gaps.length === 3) return "데이터 부족 · 종합 판단 유보"
  if (gaps.length) return `일부 축 미확정 (${gaps.join("·")}) · 합산 점수 없음`
  return "축별 독립 확인 · 합산 점수 없음"
}

function buildHeadline(core, panic, dbb) {
  if (core.status === "INSUFFICIENT" && panic.score == null) {
    return "시장 위험 데이터가 부족해 종합 판단을 보류합니다."
  }
  if (core.band === "elevated" && (panic.band === "low_fear" || panic.score == null)) {
    return core.status === "REFERENCE_UNCALIBRATED"
      ? "CORE 연구용 참고 점수는 높은 편이지만, Panic·DBB와 합산하지 말고 보수적으로 해석하세요."
      : "중장기 신용위험이 높아 단기 저점 매수 신호에도 보수적인 접근이 필요합니다."
  }
  if (
    (core.band === "calm" || core.band === "moderate") &&
    panic.band === "high_fear"
  ) {
    return "구조적 신용 위험은 상대적으로 안정적이나 단기 공포가 확대되고 있습니다."
  }
  if (dbb.status === "OPPORTUNITY" && core.band === "elevated") {
    return "저점 매수 후보는 있으나 중장기 위험이 높아 분할·보수 접근을 우선합니다."
  }
  if (dbb.status === "OPPORTUNITY") {
    return "축별 위험을 확인한 뒤 저점 매수 기회를 점검하세요."
  }
  return "CORE·Panic·DBB를 각각 확인해 투자 방향을 잡으세요. 점수를 합산하지 않습니다."
}

function buildGuidance(core, panic, dbb) {
  if (core.status === "INSUFFICIENT" && panic.score == null) return "데이터 부족에 따른 판단 보류"
  if (core.band === "elevated") {
    return core.status === "REFERENCE_UNCALIBRATED"
      ? "CORE는 참고 축으로만 보고 Panic·DBB와 분리해 분할·보수 접근"
      : "위험 증가에 따른 분할·보수 접근"
  }
  if (panic.band === "high_fear" && dbb.status === "OPPORTUNITY") {
    return "단기 충격에 따른 기회 검토 · 구조 위험과 분리"
  }
  if (dbb.status === "OPPORTUNITY") return "단기 충격/조정 구간에서 기회 검토"
  if (core.band === "calm" && panic.band === "low_fear") return "정상적인 투자 환경에 가깝습니다"
  return "축별 확인 후 방어·관망을 포함한 대응"
}

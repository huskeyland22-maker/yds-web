/**
 * Task 210 / 228 — Credit-cycle position from observed CORE history only.
 * No future path. No invented smooth curve beyond observed points.
 * Task 228: chart layout helpers for year axis (real asOf years only).
 */

import { CREDIT_CYCLE_DIAGRAM_STEPS } from "./creditCycleContent.js"

/**
 * Chart geometry — Task 228/229.
 * Width is measured from the container at render time so the plot fills
 * available horizontal space (avoid meet-letterboxing on wide desktops).
 */
export const CREDIT_WAVE_CHART = Object.freeze({
  width: 720,
  height: 280,
  padLeft: 36,
  padRight: 10,
  padTop: 14,
  padBottom: 30,
  /** @deprecated use padLeft/padRight */
  padX: 36,
})

/**
 * Map R_core to conceptual stage (display only; does not change CORE formula).
 * @param {number | null} rCore
 */
export function mapRCoreToCreditStageId(rCore) {
  const n = Number(rCore)
  if (!Number.isFinite(n)) return null
  if (n >= 80) return "stress"
  if (n >= 60) return "warning"
  if (n >= 40) return "normal"
  return "expansion"
}

/**
 * Year labels from actual observation dates only (no invented years).
 * @param {Array<{ asOf: string }>} points
 * @param {number} [maxTicks]
 */
export function buildYearAxisTicks(points, maxTicks = 6) {
  if (!Array.isArray(points) || points.length < 1) return []
  const years = []
  for (const p of points) {
    const y = String(p?.asOf || "").slice(0, 4)
    if (/^\d{4}$/.test(y)) years.push(y)
  }
  if (!years.length) return []
  const unique = [...new Set(years)]
  if (unique.length <= maxTicks) {
    return unique.map((year) => {
      const idx = years.findIndex((y) => y === year)
      return { year, index: Math.max(0, idx) }
    })
  }
  const picked = new Set([unique[0], unique[unique.length - 1]])
  const inner = maxTicks - 2
  for (let i = 1; i <= inner; i += 1) {
    const at = Math.round((i / (inner + 1)) * (unique.length - 1))
    picked.add(unique[at])
  }
  const ordered = unique.filter((y) => picked.has(y))
  return ordered.map((year) => {
    const idx = years.findIndex((y) => y === year)
    return { year, index: Math.max(0, idx) }
  })
}

/**
 * @param {object | null | undefined} overviewView — from buildCreditCycleOverviewFromIntegrated
 */
export function buildCreditCyclePositionModel(overviewView) {
  const steps = (CREDIT_CYCLE_DIAGRAM_STEPS || []).map((s) => ({
    id: s.id,
    label: s.label,
    en: s.en,
    blurb: s.blurb,
  }))

  if (!overviewView?.ready) {
    return {
      ready: false,
      positionKnown: false,
      title: "CREDIT CYCLE POSITION",
      subtitle: "중장기 신용 · 유동성 사이클",
      statusLabel: "데이터 로드 중",
      detail:
        "실제 관측 기반 연구 시계열입니다. 충분한 보정·검증 전에는 공식 신용 사이클 위치 판정에 사용하지 않으며, 임의 국면을 확정하지 않습니다.",
      seriesLabel: null,
      seriesWarning: null,
      stages: steps,
      activeStageId: null,
      points: [],
      asOf: null,
      rCore: null,
      sourceLabel: null,
      coverageLabel: null,
      observationCount: 0,
      yearSpanLabel: null,
      valueUnitLabel: "관측 R_core (참고)",
      researchStatusLabel: "—",
      pitLabel: "NON_STRICT_PIT",
      calibrationLabel: "NOT_CALIBRATED",
      qualityHint: "데이터 로드 중",
      limits: [],
    }
  }

  const rCore =
    overviewView.gauge?.score != null && Number.isFinite(Number(overviewView.gauge.score))
      ? Number(overviewView.gauge.score)
      : null
  const uncalibrated =
    Boolean(overviewView.stagingNote?.includes?.("미보정")) ||
    overviewView.statusLabel?.includes("미보정")
  const pointsRaw = Array.isArray(overviewView.coreHistoryPoints)
    ? overviewView.coreHistoryPoints
    : []
  const points = pointsRaw
    .map((p) => ({
      asOf: p.asOf || p.as_of || null,
      value: Number(p.cci ?? p.R_core ?? p.value),
    }))
    .filter((p) => p.asOf && Number.isFinite(p.value))

  const positionKnown = rCore != null && !uncalibrated && points.length >= 1
  const activeStageId = positionKnown ? mapRCoreToCreditStageId(rCore) : null

  const firstYear = points.length ? String(points[0].asOf).slice(0, 4) : null
  const lastYear = points.length
    ? String(points[points.length - 1].asOf).slice(0, 4)
    : null
  const yearSpanLabel =
    firstYear && lastYear
      ? firstYear === lastYear
        ? firstYear
        : `${firstYear}–${lastYear}`
      : null

  const integrity = overviewView.asOfIntegrity || null

  return {
    ready: true,
    positionKnown,
    title: "CREDIT CYCLE ANALYTICS",
    subtitle: "중장기 신용 · 유동성 사이클",
    statusLabel: positionKnown
      ? `관측 위치 · CORE 참고 ${rCore}`
      : uncalibrated
        ? "사이클 위치 미확정"
        : points.length < 1
          ? "관측 데이터 부족 · 위치 미확정"
          : "사이클 위치 미확정",
    detail:
      "실제 관측 기반 연구 시계열입니다. 충분한 보정·검증 전에는 공식 신용 사이클 위치 판정에 사용하지 않으며, 임의 국면을 확정하지 않습니다.",
    seriesLabel: points.length
      ? `연구 시계열 · 관측 ${points.length}개`
      : "연구 시계열",
    seriesWarning: null,
    stages: steps.map((s) => ({
      ...s,
      active: activeStageId === s.id,
    })),
    activeStageId,
    points,
    asOf: overviewView.asOf || overviewView.dateSplit?.core_observation || null,
    retrievalAsOf: overviewView.dateSplit?.core_retrieval || null,
    rCore,
    sourceLabel: overviewView.feedBadge || "CORE",
    uncalibrated,
    coverageLabel: overviewView.coverageLabel || null,
    observationCount: points.length,
    yearSpanLabel,
    valueUnitLabel: "관측 R_core (참고)",
    researchStatusLabel: uncalibrated ? "미보정 · 참고" : "참고",
    pitLabel: "NON_STRICT_PIT",
    calibrationLabel: "NOT_CALIBRATED",
    qualityHint:
      integrity?.flags?.observation_before_retrieval
        ? "관측일이 수집일보다 이전 · 최신 실시간 아님"
        : "관측·수집 메타 확인",
    limits: [
      "연구용 관측 시계열 · 공식 국면 판정 아님",
      "임의 임계값·현재 위치 마커 없음",
      "Panic·DBB와 합산하지 않음",
    ],
  }
}

/**
 * Build polyline points for observed series only (no interpolation fill).
 * @param {Array<{ asOf: string, value: number }>} points
 * @param {{ width?: number, height?: number, pad?: number, padX?: number, padLeft?: number, padRight?: number, padTop?: number, padBottom?: number }} [opts]
 */
export function buildObservedPolyline(points, opts = {}) {
  const width = opts.width ?? CREDIT_WAVE_CHART.width
  const height = opts.height ?? CREDIT_WAVE_CHART.height
  const padLeft =
    opts.padLeft ?? opts.padX ?? opts.pad ?? CREDIT_WAVE_CHART.padLeft
  const padRight =
    opts.padRight ?? opts.padX ?? opts.pad ?? CREDIT_WAVE_CHART.padRight
  const padTop = opts.padTop ?? opts.pad ?? CREDIT_WAVE_CHART.padTop
  const padBottom = opts.padBottom ?? opts.pad ?? CREDIT_WAVE_CHART.padBottom
  const plotMeta = {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    padX: padLeft,
  }
  if (!Array.isArray(points) || points.length < 2) {
    return {
      path: "",
      markers: [],
      empty: true,
      yearTicks: [],
      yTicks: [],
      plot: plotMeta,
    }
  }
  const values = points.map((p) => p.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const innerW = Math.max(1, width - padLeft - padRight)
  const innerH = Math.max(1, height - padTop - padBottom)
  const markers = points.map((p, i) => {
    const x = padLeft + (i / (points.length - 1)) * innerW
    const y = padTop + (1 - (p.value - min) / span) * innerH
    return { x, y, asOf: p.asOf, value: p.value, index: i }
  })
  const path = markers
    .map((m, i) => `${i === 0 ? "M" : "L"} ${m.x.toFixed(1)} ${m.y.toFixed(1)}`)
    .join(" ")

  const yearTicksRaw = buildYearAxisTicks(points, 6)
  const yearTicks = yearTicksRaw.map((t) => {
    const m = markers[Math.min(t.index, markers.length - 1)]
    return { year: t.year, x: m?.x ?? padLeft, index: t.index }
  })

  const mid = (min + max) / 2
  const yTicks = [
    { value: max, y: padTop },
    { value: mid, y: padTop + innerH / 2 },
    { value: min, y: padTop + innerH },
  ].map((t) => ({
    ...t,
    label: Number.isInteger(t.value) ? String(t.value) : t.value.toFixed(1),
  }))

  return {
    path,
    markers,
    empty: false,
    min,
    max,
    yearTicks,
    yTicks,
    plot: { ...plotMeta, innerW, innerH },
  }
}

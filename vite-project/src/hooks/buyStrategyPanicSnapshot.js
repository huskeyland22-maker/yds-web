import { panicDataFromHubMetrics } from "../utils/resolveLatestPanicMetrics.js"
import { resolveLivePanicData } from "../utils/panicDataFreshness.js"

/** latest_panic_metrics 가 비어 ERROR/NO_DATA 인 응답. 이력 행을 지우면 안 된다. */
export function isExplicitPanicAbsence(item) {
  return Boolean(
    item &&
      (item.latestStatus === "NO_DATA" ||
        item.latestStatus === "ERROR" ||
        item.observationClass === "none"),
  )
}

/**
 * 시장 위험 분석과 같은 우선순위.
 * 허브 3지표가 있으면 그 값을 쓰고, latest 테이블이 비어 있으면 panic_index_history 최신 행을 쓴다.
 */
export function resolveBuyStrategyPanicSnapshot({
  historyPanic = null,
  deskPanic = null,
  hubPanic = null,
  storePanic = null,
} = {}) {
  const source = isExplicitPanicAbsence(hubPanic) ? null : hubPanic
  const hubTriad = panicDataFromHubMetrics(source)
  if (hubTriad) {
    const date = String(source?.updatedAt ?? source?.date ?? "").slice(0, 10)
    return {
      ...source,
      ...hubTriad,
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : hubTriad.date ?? null,
    }
  }
  const desk = isExplicitPanicAbsence(deskPanic) ? null : deskPanic
  const store = isExplicitPanicAbsence(storePanic) ? null : storePanic
  return resolveLivePanicData(historyPanic, desk, store)
}

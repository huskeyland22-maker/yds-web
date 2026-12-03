import { useEffect, useMemo, useState } from "react"
import { fetchPanicHubLatestOptional } from "../config/api.js"
import { useAppDataStore } from "../store/appDataStore.js"
import { usePanicStore } from "../store/panicStore.js"
import { panicDataFromCycleRow } from "../utils/cycleHistoryUtils.js"
import { resolveCycleHistoryRows } from "../utils/panicHistoryRows.js"
import {
  hasCollectedMarketValue,
  latestCollectedHistoryRow,
  omitSeedCarry,
  panicAsOfDate,
  readFiniteMetric,
  resolveLivePanicData,
} from "../utils/panicDataFreshness.js"
import { buildHomeFearSummary, homeDayKey } from "../content/ydsHomeSummaryEngine.js"
import { buildPanicPositionGaugeModel } from "../content/ydsPositionGaugeModel.js"
import { getPanicScoreV2 } from "../utils/tradingScores.js"
import { resolvePanicBottomDcaSignal } from "../utils/panicBottomDcaSignal.js"

/**
 * DBB 패닉 매수 — 시장분석과 동일한 해석 경로 + /api/panic?mode=latest 직접 조회.
 * 새 산식·엔진 없음. 스토어가 비어 있어도 API 실데이터를 붙인다.
 */
export function useBuyStrategyPanicData() {
  const storeRows = useAppDataStore((s) => s.cycleMetricHistory)
  const deskPanic = useAppDataStore((s) => s.deskResolvedPanicData)
  const hubPanic = useAppDataStore((s) => s.hubPanicMetrics)
  const storePanic = usePanicStore((s) => s.panicData)

  const [apiPanic, setApiPanic] = useState(null)
  const [apiState, setApiState] = useState("loading")

  useEffect(() => {
    let cancelled = false
    setApiState("loading")
    fetchPanicHubLatestOptional({ debugLog: false })
      .then((data) => {
        if (cancelled) return
        if (data?.__emergency) {
          setApiPanic(null)
          setApiState("empty")
          return
        }
        const cleaned = omitSeedCarry(data)
        if (cleaned && hasCollectedMarketValue(cleaned)) {
          setApiPanic(cleaned)
          setApiState("ready")
        } else {
          setApiPanic(null)
          setApiState("empty")
        }
      })
      .catch(() => {
        if (cancelled) return
        setApiPanic(null)
        setApiState("error")
      })
    return () => {
      cancelled = true
    }
  }, [])

  const history = useMemo(() => resolveCycleHistoryRows(storeRows ?? []), [storeRows])
  const latestCycleRow = useMemo(() => latestCollectedHistoryRow(history), [history])

  const historyPanic = useMemo(() => {
    if (!latestCycleRow) return null
    const panic = panicDataFromCycleRow(latestCycleRow)
    const rowDate = String(latestCycleRow.date ?? "").slice(0, 10)
    if (panic) {
      return {
        ...latestCycleRow,
        ...panic,
        date: /^\d{4}-\d{2}-\d{2}$/.test(rowDate) ? rowDate : latestCycleRow.date,
      }
    }
    return latestCycleRow
  }, [latestCycleRow])

  const panicData = useMemo(
    () => resolveLivePanicData(historyPanic, deskPanic ?? hubPanic ?? apiPanic, storePanic ?? apiPanic),
    [historyPanic, deskPanic, hubPanic, storePanic, apiPanic],
  )

  /** Task 154 — hub triad for display even when score path rejects stale/untrusted snapshots. */
  const displayPanic = useMemo(() => {
    if (panicData) return panicData
    if (!apiPanic) return null
    const cleaned = omitSeedCarry(apiPanic)
    return cleaned && hasCollectedMarketValue(cleaned) ? cleaned : null
  }, [panicData, apiPanic])

  const fear = useMemo(() => buildHomeFearSummary(panicData || displayPanic), [panicData, displayPanic])
  const asOf = homeDayKey(panicAsOfDate(panicData || displayPanic) || fear.asOf)
  const score = useMemo(() => getPanicScoreV2(panicData), [panicData])
  const gauge = useMemo(
    () => buildPanicPositionGaugeModel(panicData || displayPanic, asOf),
    [panicData, displayPanic, asOf],
  )
  const dca = useMemo(() => resolvePanicBottomDcaSignal(score), [score])

  /** Display metrics always come from the same object used for score when score exists. */
  const metricSource = panicData || displayPanic
  const vix = readFiniteMetric(metricSource?.vix)
  const cnn = readFiniteMetric(metricSource?.fearGreed ?? metricSource?.cnn)
  const putCall = readFiniteMetric(metricSource?.putCall)

  const metricsReady = vix != null && cnn != null && putCall != null
  const loading = apiState === "loading" && !panicData && !displayPanic
  const scoreTrusted = panicData != null && score != null
  const scoreAsOf = homeDayKey(panicAsOfDate(panicData) || null)
  const collectedAt = homeDayKey(
    displayPanic?.updatedAt || displayPanic?.updated_at || apiPanic?.updatedAt || null,
  )

  return {
    loading,
    apiState,
    panicData,
    displayPanic,
    fear,
    asOf,
    score,
    gauge,
    dca,
    vix,
    cnn,
    putCall,
    metricsReady,
    scoreTrusted,
    scoreAsOf,
    collectedAt,
    scoreInputs:
      scoreTrusted
        ? { vix, cnn, putCall, asOf: scoreAsOf }
        : null,
  }
}

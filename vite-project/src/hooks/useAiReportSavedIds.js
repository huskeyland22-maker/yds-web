import { useCallback, useEffect, useState } from "react"

const STORAGE_KEY = "yds-ai-report-saved-ids"

/** @returns {Set<string>} */
function readSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return new Set()
    const list = JSON.parse(raw)
    if (!Array.isArray(list)) return new Set()
    return new Set(list.map(String))
  } catch {
    return new Set()
  }
}

/** @param {Set<string>} set */
function writeSaved(set) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]))
  } catch {
    /* ignore quota */
  }
}

/** 별도 DB 없이 localStorage 기반 리포트 저장(북마크) */
export function useAiReportSavedIds() {
  const [savedIds, setSavedIds] = useState(() => readSaved())

  useEffect(() => {
    writeSaved(savedIds)
  }, [savedIds])

  const isSaved = useCallback((id) => savedIds.has(String(id)), [savedIds])

  const toggleSaved = useCallback((id) => {
    const key = String(id)
    setSavedIds((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  return {
    savedIds,
    isSaved,
    toggleSaved,
    savedCount: savedIds.size,
  }
}

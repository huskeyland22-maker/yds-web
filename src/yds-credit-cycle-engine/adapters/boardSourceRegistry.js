/**
 * Board-official source registry for Research_10 CORE adapters.
 * FRED / Yahoo / third-party providers are explicitly rejected.
 */

export const BOARD_HOST_SUFFIX = "federalreserve.gov"

export const BOARD_SOURCES = Object.freeze({
  SLOOS: Object.freeze({
    rel: "SLOOS",
    releasePage: "https://www.federalreserve.gov/data/sloos.htm",
    ddpZipUrl:
      "https://www.federalreserve.gov/datadownload/Output.aspx?rel=SLOOS&filetype=zip",
    xmlEntryName: "SLOOS_data.xml",
    owner: "Board",
    notes:
      "Board DDP SDMX/ZIP. Current revised series (NON_STRICT_PIT). DDP preformatted packages retire 2027-03-31; release-page XML remains planned.",
  }),
  H8: Object.freeze({
    rel: "H8",
    releasePage: "https://www.federalreserve.gov/releases/h8/",
    ddpZipUrl:
      "https://www.federalreserve.gov/datadownload/Output.aspx?rel=H8&filetype=zip",
    xmlEntryName: "H8_data.xml",
    owner: "Board",
    notes:
      "Board DDP SDMX/ZIP for H.8 Assets and Liabilities of Commercial Banks. Weekly. Current revised (NON_STRICT_PIT).",
  }),
})

/** Board series_id → CORE featureId (RAW only). */
export const BOARD_SERIES_TO_FEATURE = Object.freeze({
  "SUBLPDCILS_N.Q": "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_LARGE_MEDIUM",
  "SUBLPDCISS_N.Q": "CREDIT_SUPPLY_SLOOS_CI_STANDARDS_SMALL",
  "SUBLPDCILD_N.Q": "CREDIT_SUPPLY_SLOOS_CI_DEMAND_LARGE_MEDIUM",
  "SUBLPDCISD_N.Q": "CREDIT_SUPPLY_SLOOS_CI_DEMAND_SMALL",
  B1023NCBA: "CREDIT_QUANTITY_H8_CI_LOANS_SA",
})

export const SLOOS_SERIES_IDS = Object.freeze([
  "SUBLPDCILS_N.Q",
  "SUBLPDCISS_N.Q",
  "SUBLPDCILD_N.Q",
  "SUBLPDCISD_N.Q",
])

export const H8_CI_LOANS_SERIES_ID = "B1023NCBA"

export const DERIVED_H8_YOY_FEATURE_ID = "CREDIT_QUANTITY_H8_CI_YOY_52W"

const BLOCKED_HOST_MARKERS = Object.freeze([
  "stlouisfed.org",
  "fred.stlouisfed.org",
  "api.stlouisfed.org",
  "yahoo.com",
  "finance.yahoo.com",
  "yahoofinance",
])

/**
 * Allow only Board federalreserve.gov URLs. Reject FRED / Yahoo / unknown.
 * @param {string} url
 */
export function assertBoardOfficialUrl(url) {
  if (typeof url !== "string" || !url.trim()) {
    throw new Error("Board source URL required")
  }
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    throw new Error(`Invalid URL: ${url}`)
  }
  const host = parsed.hostname.toLowerCase()
  for (const marker of BLOCKED_HOST_MARKERS) {
    if (host.includes(marker) || url.toLowerCase().includes(marker)) {
      throw new Error(`Blocked non-Board provider: ${marker}`)
    }
  }
  if (!host.endsWith(BOARD_HOST_SUFFIX)) {
    throw new Error(`Only ${BOARD_HOST_SUFFIX} sources allowed; got ${host}`)
  }
  return parsed.href
}

export function isBoardSeriesId(seriesId) {
  return Object.prototype.hasOwnProperty.call(BOARD_SERIES_TO_FEATURE, seriesId)
}

export function featureIdForBoardSeries(seriesId) {
  if (!isBoardSeriesId(seriesId)) {
    throw new Error(`Unknown Board series ID: ${seriesId}`)
  }
  return BOARD_SERIES_TO_FEATURE[seriesId]
}

export function sourceMetaForSeries(seriesId) {
  if (SLOOS_SERIES_IDS.includes(seriesId)) return BOARD_SOURCES.SLOOS
  if (seriesId === H8_CI_LOANS_SERIES_ID) return BOARD_SOURCES.H8
  throw new Error(`No Board source registry entry for series: ${seriesId}`)
}

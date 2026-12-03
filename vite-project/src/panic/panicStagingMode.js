/**
 * Task 205 — Client Panic Staging wiring (no secrets logged).
 * Default OFF → existing Hub OFF / Production proxy behavior unchanged.
 */

export const STAGING_SUPABASE_REF = "qzunuksxwwzusyivaznx"
export const PRODUCTION_SUPABASE_REF = "oausvweyocgynjpeguka"
export const PRODUCTION_PANIC_API_HOST = "yds-web-kappa.vercel.app"

/** Relative hub paths — same origin / Vite proxy. */
export const PANIC_STAGING_SAVE_PATH = "/api/panic?mode=update"
export const PANIC_STAGING_LATEST_PATH = "/api/panic?mode=latest"

/**
 * @param {Record<string, string | undefined> | ImportMetaEnv | null | undefined} env
 */
export function isPanicStagingModeFlagOn(env) {
  const raw = String(env?.VITE_PANIC_STAGING_MODE ?? "")
    .trim()
    .toLowerCase()
  return raw === "1" || raw === "true" || raw === "yes" || raw === "on"
}

/**
 * @param {string | null | undefined} url
 * @returns {"staging"|"production"|"missing"|"other"}
 */
export function classifySupabaseUrlRef(url) {
  const raw = String(url ?? "")
    .trim()
    .toLowerCase()
  if (!raw) return "missing"
  if (raw.includes(PRODUCTION_SUPABASE_REF)) return "production"
  if (raw.includes(STAGING_SUPABASE_REF)) return "staging"
  return "other"
}

/**
 * @param {string | null | undefined} urlOrHost
 */
export function isProductionPanicApiHost(urlOrHost) {
  return String(urlOrHost ?? "")
    .trim()
    .toLowerCase()
    .includes(PRODUCTION_PANIC_API_HOST)
}

/**
 * Resolve whether Staging-only Panic wiring is active and valid.
 * Flag ON without Staging credentials → not active (fail-closed; no Production write path).
 *
 * @param {Record<string, string | undefined> | ImportMetaEnv | null | undefined} [env]
 */
export function resolvePanicStagingWiring(env) {
  const e = env ?? (typeof import.meta !== "undefined" ? import.meta.env : {})
  const flagOn = isPanicStagingModeFlagOn(e)
  const supabaseUrl = String(e?.VITE_SUPABASE_URL ?? "").trim()
  const project = classifySupabaseUrlRef(supabaseUrl)
  const hubFlag =
    String(e?.VITE_PANIC_HUB ?? "").trim() === "1" ||
    String(e?.VITE_PANIC_HUB ?? "").trim().toLowerCase() === "true"
  const anonPresent = Boolean(String(e?.VITE_SUPABASE_ANON_KEY ?? "").trim())
  const stagingApiBase = String(e?.VITE_PANIC_STAGING_API_BASE ?? "")
    .trim()
    .replace(/\/+$/, "")

  /** @type {string[]} */
  const blockers = []
  if (!flagOn) {
    return {
      flagOn: false,
      active: false,
      ok: true,
      reason: null,
      blockers,
      project,
      hubFlag,
      anonPresent,
      stagingApiBaseSet: Boolean(stagingApiBase),
      legacyFallbackAllowed: true,
      savePath: null,
      latestPath: null,
      saveAndLatestMatch: false,
      labels: { status_ko: "기본 경로 (Staging 모드 OFF)" },
    }
  }

  const localTokens = new Set(["local", "self", "same-origin"])
  const stagingApiIsLocal =
    localTokens.has(stagingApiBase.toLowerCase()) ||
    /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(stagingApiBase)

  if (!supabaseUrl) blockers.push("staging_url_missing")
  if (project === "production") blockers.push("production_url_refused")
  if (project === "other") blockers.push("staging_url_required")
  if (project === "missing") blockers.push("staging_url_missing")
  if (!hubFlag) blockers.push("panic_staging_requires_hub")
  if (!anonPresent) blockers.push("staging_anon_missing")
  if (!stagingApiBase) blockers.push("staging_api_base_missing")
  if (stagingApiBase && isProductionPanicApiHost(stagingApiBase)) {
    blockers.push("production_api_host_refused")
  }
  if (
    stagingApiBase &&
    !stagingApiIsLocal &&
    !isProductionPanicApiHost(stagingApiBase) &&
    !/^https?:\/\//i.test(stagingApiBase)
  ) {
    blockers.push("staging_api_base_invalid")
  }

  const ok = blockers.length === 0
  return {
    flagOn: true,
    active: ok,
    ok,
    reason: ok ? null : blockers[0],
    blockers,
    project,
    hubFlag,
    anonPresent,
    stagingApiBaseSet: Boolean(stagingApiBase),
    legacyFallbackAllowed: false,
    savePath: PANIC_STAGING_SAVE_PATH,
    latestPath: PANIC_STAGING_LATEST_PATH,
    saveAndLatestMatch: true,
    labels: {
      status_ko: ok
        ? "Staging 전용 Panic 경로"
        : `Staging 모드 차단 · ${blockers[0] || "invalid"}`,
    },
  }
}

/**
 * @param {ReturnType<typeof resolvePanicStagingWiring>} wiring
 */
export function createPanicStagingBlockedError(wiring) {
  const err = new Error(
    wiring?.labels?.status_ko ||
      `panic_staging_blocked:${wiring?.reason || "invalid"}`,
  )
  err.code = wiring?.reason || "panic_staging_blocked"
  err.blockers = wiring?.blockers || []
  err.stage = "panic_staging"
  return err
}

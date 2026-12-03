/**
 * Task 205 — Panic Staging write / proxy guard (server + Vite).
 * Never logs secret values. Production path unchanged when staging mode is OFF.
 */

export const STAGING_SUPABASE_REF = "qzunuksxwwzusyivaznx"
export const PRODUCTION_SUPABASE_REF = "oausvweyocgynjpeguka"
export const PRODUCTION_PANIC_API_HOST = "yds-web-kappa.vercel.app"

/**
 * @param {NodeJS.ProcessEnv | Record<string, string | undefined>} [env]
 */
export function isPanicStagingModeFlagOn(env = process.env) {
  const raw = String(env.VITE_PANIC_STAGING_MODE ?? env.PANIC_STAGING_MODE ?? "")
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
  const raw = String(urlOrHost ?? "")
    .trim()
    .toLowerCase()
  return raw.includes(PRODUCTION_PANIC_API_HOST)
}

/**
 * Safe summary for reports (no secrets).
 * @param {NodeJS.ProcessEnv | Record<string, string | undefined>} [env]
 */
export function summarizePanicStagingEnv(env = process.env) {
  const flagOn = isPanicStagingModeFlagOn(env)
  const supabaseUrl = String(env.SUPABASE_URL || env.VITE_SUPABASE_URL || "").trim()
  const stagingApi = String(env.VITE_PANIC_STAGING_API_BASE || env.PANIC_STAGING_API_BASE || "")
    .trim()
    .replace(/\/+$/, "")
  const keyPresent = Boolean(String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim())
  const project = classifySupabaseUrlRef(supabaseUrl)
  return {
    flagOn,
    project,
    stagingApiHostSet: Boolean(stagingApi),
    stagingApiIsProductionHost: stagingApi ? isProductionPanicApiHost(stagingApi) : false,
    serviceRolePresent: keyPresent,
    hubFlag:
      String(env.VITE_PANIC_HUB || "").trim() === "1" ||
      String(env.VITE_PANIC_HUB || "").trim().toLowerCase() === "true",
  }
}

/**
 * When staging mode is ON, panic writes must target Staging Supabase only.
 * When staging mode is OFF, returns { ok: true, enforced: false } (Production path unchanged).
 *
 * @param {NodeJS.ProcessEnv | Record<string, string | undefined>} [env]
 * @returns {{ ok: boolean, enforced: boolean, reason: string|null, project: string }}
 */
export function assertPanicStagingWriteAllowed(env = process.env) {
  if (!isPanicStagingModeFlagOn(env)) {
    return { ok: true, enforced: false, reason: null, project: classifySupabaseUrlRef(env.SUPABASE_URL || env.VITE_SUPABASE_URL) }
  }

  const url = String(env.SUPABASE_URL || env.VITE_SUPABASE_URL || "").trim()
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
  const project = classifySupabaseUrlRef(url)

  if (!url) {
    return { ok: false, enforced: true, reason: "staging_url_missing", project }
  }
  if (project === "production") {
    return { ok: false, enforced: true, reason: "production_url_refused", project }
  }
  if (project !== "staging") {
    return { ok: false, enforced: true, reason: "staging_url_required", project }
  }
  if (!key) {
    return { ok: false, enforced: true, reason: "staging_service_role_missing", project }
  }

  const stagingApi = String(env.VITE_PANIC_STAGING_API_BASE || env.PANIC_STAGING_API_BASE || "").trim()
  if (stagingApi && isProductionPanicApiHost(stagingApi)) {
    return { ok: false, enforced: true, reason: "production_api_host_refused", project }
  }

  return { ok: true, enforced: true, reason: null, project: "staging" }
}

/**
 * Vite `/api/panic` proxy plan. Staging mode never falls back to Production host.
 *
 * @param {NodeJS.ProcessEnv | Record<string, string | undefined>} [env]
 * @returns {{
 *   mode: "default" | "staging" | "staging_local" | "staging_fail_closed"
 *   target: string | null
 *   reason: string | null
 *   summary: object
 * }}
 */
export function resolvePanicProxyPlan(env = process.env) {
  const summary = summarizePanicStagingEnv(env)
  const productionDefault = `https://${PRODUCTION_PANIC_API_HOST}`

  if (!summary.flagOn) {
    return {
      mode: "default",
      target: productionDefault,
      reason: null,
      summary,
    }
  }

  const stagingApiRaw = String(env.VITE_PANIC_STAGING_API_BASE || env.PANIC_STAGING_API_BASE || "")
    .trim()
    .replace(/\/+$/, "")
  const writeGate = assertPanicStagingWriteAllowed(env)

  /** Task 206-A: explicit `local` | `self` | `same-origin` → Vite local Staging middleware. */
  const localTokens = new Set(["local", "self", "same-origin"])
  const isLocalStagingApi =
    localTokens.has(stagingApiRaw.toLowerCase()) ||
    /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(stagingApiRaw)

  if (!writeGate.ok) {
    return {
      mode: "staging_fail_closed",
      target: null,
      reason: writeGate.reason,
      summary: { ...summary, writeGate },
    }
  }

  if (!stagingApiRaw) {
    return {
      mode: "staging_fail_closed",
      target: null,
      reason: "staging_api_base_missing",
      summary: { ...summary, writeGate },
    }
  }

  if (isProductionPanicApiHost(stagingApiRaw)) {
    return {
      mode: "staging_fail_closed",
      target: null,
      reason: "production_api_host_refused",
      summary: { ...summary, writeGate },
    }
  }

  if (isLocalStagingApi) {
    return {
      mode: "staging_local",
      target: null,
      reason: null,
      summary: { ...summary, writeGate, localMiddleware: true },
    }
  }

  return {
    mode: "staging",
    target: stagingApiRaw,
    reason: null,
    summary: { ...summary, writeGate },
  }
}

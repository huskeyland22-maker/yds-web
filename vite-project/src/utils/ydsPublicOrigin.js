/** Public site address. Preview and localhost keep their own origin. */

export const CANONICAL_APP_ORIGIN = "https://yds-web-kappa.vercel.app"
export const CANONICAL_APP_HOST = "yds-web-kappa.vercel.app"

const PRODUCTION_ALIAS_HOSTS = new Set([
  CANONICAL_APP_HOST,
  "yds-web-so-sung-yangs-projects.vercel.app",
])

function cleanOrigin(value) {
  return String(value ?? "").trim().replace(/\/+$/, "")
}

/**
 * @param {{ hostname?: string, origin?: string, vercelEnv?: string }} [input]
 */
export function resolvePublicAppOrigin(input = {}) {
  const host = String(input.hostname ?? "").trim().toLowerCase()
  const origin = cleanOrigin(input.origin)
  const vercelEnv = String(input.vercelEnv ?? "").trim().toLowerCase()

  if (!host || host === "localhost" || host === "127.0.0.1" || host === "::1") {
    return origin || "http://127.0.0.1"
  }
  if (vercelEnv === "preview" || vercelEnv === "development") {
    return origin || `https://${host}`
  }
  if (vercelEnv === "production") return CANONICAL_APP_ORIGIN
  if (PRODUCTION_ALIAS_HOSTS.has(host) || host.startsWith("yds-web-git-main-")) {
    return CANONICAL_APP_ORIGIN
  }
  return origin || `https://${host}`
}

/**
 * @param {string} pathAndQuery
 * @param {{ hostname?: string, origin?: string, vercelEnv?: string }} [input]
 */
export function resolvePublicAppUrl(pathAndQuery, input = {}) {
  const origin = resolvePublicAppOrigin(input)
  const path = String(pathAndQuery ?? "/")
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`
}

export function currentPublicAppUrl(pathAndQuery) {
  const loc = typeof window !== "undefined" ? window.location : null
  return resolvePublicAppUrl(pathAndQuery, {
    hostname: loc?.hostname,
    origin: loc?.origin,
    vercelEnv: import.meta.env?.VITE_VERCEL_ENV,
  })
}

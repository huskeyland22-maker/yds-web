import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"
import { VitePWA } from "vite-plugin-pwa"

function resolveBuildId() {
  // 우선순위:
  // 1) generate-build-meta.mjs 가 미리 기록한 public/build-version.json
  // 2) 환경변수 VITE_APP_BUILD_ID
  // 3) 현재 시각 (개발 모드 fallback)
  try {
    const metaPath = path.resolve(process.cwd(), "public", "build-version.json")
    if (fs.existsSync(metaPath)) {
      const raw = fs.readFileSync(metaPath, "utf8")
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed.buildId === "string" && parsed.buildId) {
        return parsed.buildId
      }
    }
  } catch {
    // ignore and fall through
  }
  if (typeof process.env.VITE_APP_BUILD_ID === "string" && process.env.VITE_APP_BUILD_ID) {
    return process.env.VITE_APP_BUILD_ID
  }
  return String(Date.now())
}

const BUILD_ID = resolveBuildId()

function resolveAppVersionLabel() {
  try {
    const metaPath = path.resolve(process.cwd(), "public", "build-version.json")
    if (fs.existsSync(metaPath)) {
      const parsed = JSON.parse(fs.readFileSync(metaPath, "utf8"))
      if (parsed && typeof parsed.version === "string" && parsed.version.trim()) {
        return parsed.version.trim()
      }
    }
  } catch {
    // ignore
  }
  return "dev"
}

const APP_VERSION_LABEL = resolveAppVersionLabel()

function resolveReleaseChannel(mode) {
  const fromEnv = String(process.env.VITE_APP_RELEASE_CHANNEL ?? "").trim().toLowerCase()
  if (fromEnv === "rc" || fromEnv === "release-candidate") return "rc"
  if (fromEnv === "dev") return "dev"
  return mode === "development" ? "dev" : "prod"
}

const APP_RELEASE_CHANNEL = resolveReleaseChannel(process.env.NODE_ENV)

function htmlBuildIdPlugin() {
  return {
    name: "html-build-id",
    transformIndexHtml() {
      return [
        { tag: "meta", attrs: { name: "app-build-id", content: BUILD_ID }, injectTo: "head" },
        {
          tag: "meta",
          attrs: { name: "app-release-channel", content: APP_RELEASE_CHANNEL },
          injectTo: "head",
        },
      ]
    },
  }
}

const STAGING_SUPABASE_REF = "qzunuksxwwzusyivaznx"
const PRODUCTION_SUPABASE_REF = "oausvweyocgynjpeguka"

/**
 * Task 205/206-A — sync proxy plan (mirrors api/_lib/panicStagingWriteGuard.resolvePanicProxyPlan).
 * Staging mode never falls back to Production host.
 * `local` | `self` | `same-origin` → staging_local (Vite middleware; no remote proxy).
 */
function resolvePanicProxyPlanSync(env) {
  const flagRaw = String(env.VITE_PANIC_STAGING_MODE ?? env.PANIC_STAGING_MODE ?? "")
    .trim()
    .toLowerCase()
  const flagOn = flagRaw === "1" || flagRaw === "true" || flagRaw === "yes" || flagRaw === "on"
  const productionDefault = "https://yds-web-kappa.vercel.app"
  const supabaseUrl = String(env.SUPABASE_URL || env.VITE_SUPABASE_URL || "").trim()
  const stagingApi = String(env.VITE_PANIC_STAGING_API_BASE || env.PANIC_STAGING_API_BASE || "")
    .trim()
    .replace(/\/+$/, "")
  const keyPresent = Boolean(String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim())
  const project = !supabaseUrl
    ? "missing"
    : supabaseUrl.includes(PRODUCTION_SUPABASE_REF)
      ? "production"
      : supabaseUrl.includes(STAGING_SUPABASE_REF)
        ? "staging"
        : "other"
  const localTokens = new Set(["local", "self", "same-origin"])
  const isLocalStagingApi =
    localTokens.has(stagingApi.toLowerCase()) ||
    /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(stagingApi)
  const summary = {
    flagOn,
    project,
    stagingApiHostSet: Boolean(stagingApi),
    stagingApiIsProductionHost: stagingApi
      ? stagingApi.includes("yds-web-kappa.vercel.app")
      : false,
    stagingApiIsLocal: isLocalStagingApi,
    serviceRolePresent: keyPresent,
  }
  if (!flagOn) {
    return { mode: "default", target: productionDefault, reason: null, summary }
  }
  if (!supabaseUrl) {
    return { mode: "staging_fail_closed", target: null, reason: "staging_url_missing", summary }
  }
  if (project === "production") {
    return { mode: "staging_fail_closed", target: null, reason: "production_url_refused", summary }
  }
  if (project !== "staging") {
    return { mode: "staging_fail_closed", target: null, reason: "staging_url_required", summary }
  }
  if (!keyPresent) {
    return {
      mode: "staging_fail_closed",
      target: null,
      reason: "staging_service_role_missing",
      summary,
    }
  }
  if (!stagingApi) {
    return { mode: "staging_fail_closed", target: null, reason: "staging_api_base_missing", summary }
  }
  if (stagingApi.includes("yds-web-kappa.vercel.app")) {
    return {
      mode: "staging_fail_closed",
      target: null,
      reason: "production_api_host_refused",
      summary,
    }
  }
  if (isLocalStagingApi) {
    return { mode: "staging_local", target: null, reason: null, summary }
  }
  return { mode: "staging", target: stagingApi, reason: null, summary }
}

/** Resolve Vite --mode from argv so panic-staging env files load at config time. */
function resolveViteModeFromArgv() {
  const argv = process.argv
  const idx = argv.indexOf("--mode")
  if (idx >= 0 && argv[idx + 1]) return String(argv[idx + 1]).trim()
  const eq = argv.find((a) => String(a).startsWith("--mode="))
  if (eq) return String(eq).slice("--mode=".length).trim()
  return process.env.NODE_ENV === "production" ? "production" : "development"
}

/**
 * Map CREDIT_CYCLE_* Staging keys into SUPABASE_* for panic proxy plan / local middleware.
 * Does not overwrite existing process.env; never logs values.
 */
function applyPanicStagingServerKeysFromCreditCycle() {
  const staged = loadStagingEnvForMeMembership()
  return staged
}

const __panicViteMode = resolveViteModeFromArgv()
const __panicLoadedEnv = loadEnv(__panicViteMode, process.cwd(), "")
// Ensure Staging service role is available for plan evaluation when mode=panic-staging.
if (
  String(__panicLoadedEnv.VITE_PANIC_STAGING_MODE || __panicLoadedEnv.PANIC_STAGING_MODE || "")
    .trim()
    .match(/^(1|true|yes|on)$/i)
) {
  applyPanicStagingServerKeysFromCreditCycle()
}
const PANIC_PROXY_PLAN = resolvePanicProxyPlanSync({
  ...__panicLoadedEnv,
  ...process.env,
})
if (PANIC_PROXY_PLAN.mode === "staging") {
  console.info("[panic-staging] /api/panic proxy → Staging API host (ref ok; secrets not logged)")
} else if (PANIC_PROXY_PLAN.mode === "staging_local") {
  console.info(
    "[panic-staging] /api/panic → local Staging middleware (mode=",
    __panicViteMode,
    "; Production proxy refused)",
  )
} else if (PANIC_PROXY_PLAN.mode === "staging_fail_closed") {
  console.error(
    "[panic-staging] fail-closed:",
    PANIC_PROXY_PLAN.reason,
    "— Production proxy refused",
  )
}

function panicStagingProxyGuardPlugin() {
  return {
    name: "panic-staging-proxy-guard",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const raw = req.url || ""
        if (!raw.startsWith("/api/panic")) return next()
        if (PANIC_PROXY_PLAN.mode !== "staging_fail_closed") return next()
        res.statusCode = 503
        res.setHeader("Content-Type", "application/json; charset=utf-8")
        res.setHeader("Cache-Control", "no-store")
        res.end(
          JSON.stringify({
            ok: false,
            error: "panic_staging_proxy_blocked",
            code: PANIC_PROXY_PLAN.reason || "staging_fail_closed",
            stage: "panic_staging_proxy",
            note: "Staging mode ON but Staging API/Supabase wiring invalid — Production fallback refused",
          }),
        )
      })
    },
  }
}

/**
 * Task 206-A — Local Staging /api/panic (read+write handlers) against Staging Supabase only.
 * Active only when PANIC_PROXY_PLAN.mode === "staging_local". No Production proxy.
 */
function panicStagingLocalApiPlugin() {
  const handlerPath = path.resolve(process.cwd(), "../api/panic.js")
  return {
    name: "panic-staging-local-api",
    configureServer(server) {
      if (PANIC_PROXY_PLAN.mode !== "staging_local") return
      server.middlewares.use(async (req, res, next) => {
        const raw = req.url || ""
        if (!raw.startsWith("/api/panic")) return next()

        const staged = loadStagingEnvForMeMembership()
        if (!staged.ok) {
          res.statusCode = 503
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.setHeader("Cache-Control", "no-store")
          res.end(
            JSON.stringify({
              ok: false,
              error: "panic_staging_local_blocked",
              code: staged.reason || "staging_env_invalid",
              stage: "panic_staging_local",
              note: "Staging local middleware refused — Production fallback blocked",
            }),
          )
          return
        }

        // Force Staging flags for handler guards (no secret logging).
        process.env.PANIC_STAGING_MODE = "1"
        process.env.VITE_PANIC_STAGING_MODE = "1"
        process.env.VITE_PANIC_STAGING_API_BASE =
          process.env.VITE_PANIC_STAGING_API_BASE || "local"

        const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "")
        if (url.includes(PRODUCTION_SUPABASE_REF) || !url.includes(STAGING_SUPABASE_REF)) {
          res.statusCode = 503
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.setHeader("Cache-Control", "no-store")
          res.end(
            JSON.stringify({
              ok: false,
              error: "panic_staging_local_blocked",
              code: "staging_url_required",
              stage: "panic_staging_local",
            }),
          )
          return
        }

        try {
          let body = undefined
          if (req.method === "POST" || req.method === "PUT" || req.method === "PATCH") {
            body = await new Promise((resolve, reject) => {
              const chunks = []
              req.on("data", (c) => chunks.push(c))
              req.on("end", () => {
                const rawBody = Buffer.concat(chunks).toString("utf8")
                if (!rawBody) return resolve(undefined)
                try {
                  resolve(JSON.parse(rawBody))
                } catch {
                  resolve(rawBody)
                }
              })
              req.on("error", reject)
            })
          }

          const handlerMtime = fs.statSync(handlerPath).mtimeMs
          const mod = await import(`${pathToFileURL(handlerPath).href}?t=${handlerMtime}`)
          const handler = mod.default
          const authHeader = req.headers.authorization || req.headers.Authorization || ""
          await handler(
            {
              method: req.method,
              url: raw,
              headers: { authorization: authHeader, ...req.headers },
              body,
              query: Object.fromEntries(new URL(raw, "http://localhost").searchParams),
            },
            {
              setHeader(name, value) {
                res.setHeader(name, value)
              },
              status(code) {
                res.statusCode = code
                return this
              },
              get statusCode() {
                return res.statusCode
              },
              set statusCode(code) {
                res.statusCode = code
              },
              json(payload) {
                if (!res.getHeader("Content-Type")) {
                  res.setHeader("Content-Type", "application/json; charset=utf-8")
                }
                res.end(JSON.stringify(payload))
              },
              end(payload) {
                res.end(payload)
              },
            },
          )
        } catch (err) {
          res.statusCode = 500
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.end(
            JSON.stringify({
              ok: false,
              error: "panic_staging_local_error",
              code: err?.code || "handler_error",
              stage: "panic_staging_local",
            }),
          )
        }
      })
    },
  }
}

/** Load repo-root `.env.staging.local` into process.env for local me-membership (Staging only). */
function loadStagingEnvForMeMembership() {
  const envPath = path.resolve(process.cwd(), "../.env.staging.local")
  if (!fs.existsSync(envPath)) return { ok: false, reason: "missing_env_file" }
  const text = fs.readFileSync(envPath, "utf8")
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    const eq = line.indexOf("=")
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (key && process.env[key] == null) process.env[key] = val
  }
  // Credit-cycle staging file may only define CREDIT_CYCLE_SUPABASE_* — map for membership APIs.
  const creditUrl = String(process.env.CREDIT_CYCLE_SUPABASE_URL || "").trim()
  if (
    creditUrl &&
    creditUrl.includes(STAGING_SUPABASE_REF) &&
    !creditUrl.includes(PRODUCTION_SUPABASE_REF)
  ) {
    if (process.env.SUPABASE_URL == null) process.env.SUPABASE_URL = creditUrl
    if (process.env.VITE_SUPABASE_URL == null) process.env.VITE_SUPABASE_URL = creditUrl
    // membership/supabaseRest require SUPABASE_SERVICE_ROLE_KEY (server-only; never VITE_*).
    const serviceRole = String(process.env.CREDIT_CYCLE_SUPABASE_SERVICE_ROLE_KEY || "").trim()
    if (serviceRole && process.env.SUPABASE_SERVICE_ROLE_KEY == null) {
      process.env.SUPABASE_SERVICE_ROLE_KEY = serviceRole
    }
    const anon =
      process.env.CREDIT_CYCLE_SUPABASE_ANON_KEY ||
      process.env.CREDIT_CYCLE_SUPABASE_SERVICE_ROLE_KEY ||
      ""
    if (anon && process.env.SUPABASE_ANON_KEY == null) process.env.SUPABASE_ANON_KEY = anon
    if (anon && process.env.VITE_SUPABASE_ANON_KEY == null) {
      process.env.VITE_SUPABASE_ANON_KEY = process.env.CREDIT_CYCLE_SUPABASE_ANON_KEY || anon
    }
  }
  const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "")
  if (url.includes(PRODUCTION_SUPABASE_REF)) return { ok: false, reason: "production_url_refused" }
  if (!url.includes(STAGING_SUPABASE_REF)) return { ok: false, reason: "staging_url_required" }
  return { ok: true }
}

/**
 * Bridge Firebase API key from Vite env files into process.env for Node middleware.
 * getFirebaseApiKey() reads only FIREBASE_API_KEY | VITE_FIREBASE_API_KEY.
 * Does not overwrite existing process.env, does not log values, does not touch define{}.
 */
function bridgeFirebaseApiKeyForDevMiddleware(mode) {
  const env = loadEnv(mode || "development", process.cwd(), "")
  const keys = ["FIREBASE_API_KEY", "VITE_FIREBASE_API_KEY"]
  for (const key of keys) {
    if (process.env[key] != null) continue
    const val = String(env[key] || "").trim()
    if (val) process.env[key] = val
  }
}

function attachMeMembershipDevApi(server) {
  // Hosted on portfolio-sync in production (rewrite); local Vite keeps public URL.
  bridgeFirebaseApiKeyForDevMiddleware(server?.config?.mode || "development")
  const handlerPath = path.resolve(process.cwd(), "../api/_lib/meMembershipHandler.js")
  server.middlewares.use(async (req, res, next) => {
    const raw = req.url || ""
    const pathOnly = raw.split("?")[0]
    if (pathOnly !== "/api/me-membership") return next()
    try {
      const staged = loadStagingEnvForMeMembership()
      if (!staged.ok) {
        res.statusCode = 503
        res.setHeader("Content-Type", "application/json; charset=utf-8")
        res.end(JSON.stringify({ error: "supabase_not_configured", reason: staged.reason }))
        return
      }
      const authHeader = req.headers.authorization || req.headers.Authorization || ""
      // Task 197-B: mtime cache-bust so Node ESM reloads meMembershipHandler after disk edits.
      // Same mtime → same URL → reuse cache; changed file → new URL → fresh compose INTERNAL path.
      const handlerMtime = fs.statSync(handlerPath).mtimeMs
      const mod = await import(`${pathToFileURL(handlerPath).href}?t=${handlerMtime}`)
      const handler = mod.handleMeMembership
      await handler(
        { method: req.method, url: raw, headers: { authorization: authHeader } },
        {
          setHeader(name, value) {
            res.setHeader(name, value)
          },
          status(code) {
            res.statusCode = code
            return this
          },
          json(body) {
            if (!res.getHeader("Content-Type")) {
              res.setHeader("Content-Type", "application/json; charset=utf-8")
            }
            res.end(JSON.stringify(body))
          },
        },
      )
    } catch (err) {
      res.statusCode = 500
      res.setHeader("Content-Type", "application/json; charset=utf-8")
      res.end(JSON.stringify({ error: "me_membership_dev_failed" }))
      void err
    }
  })
}

function meMembershipDevApi() {
  return {
    name: "me-membership-dev-api",
    configureServer(server) {
      attachMeMembershipDevApi(server)
    },
    configurePreviewServer(server) {
      attachMeMembershipDevApi(server)
    },
  }
}

/** Load CREDIT_CYCLE_* from repo-root .env.staging.local (no secret logging). */
function loadCreditCycleStagingEnv() {
  const envPath = path.resolve(process.cwd(), "../.env.staging.local")
  if (!fs.existsSync(envPath)) return { ok: false, reason: "missing_env_file" }
  const text = fs.readFileSync(envPath, "utf8")
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    const eq = line.indexOf("=")
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (!key.startsWith("CREDIT_CYCLE_") && key !== "VITE_CREDIT_CYCLE_USE_STAGING_API") continue
    if (key && process.env[key] == null) process.env[key] = val
  }
  const ccUrl = String(process.env.CREDIT_CYCLE_SUPABASE_URL || "").trim()
  if (ccUrl.includes(PRODUCTION_SUPABASE_REF)) return { ok: false, reason: "production_url_refused" }
  if (!ccUrl.includes(STAGING_SUPABASE_REF)) return { ok: false, reason: "staging_url_required" }
  return { ok: true }
}

/** Local CORE Board snapshot API — no Staging PostgREST, no Production DB. */
function attachCreditCycleCoreDevApi(server) {
  const handlerPath = path.resolve(process.cwd(), "../api/_lib/creditCycleHttp.js")
  server.middlewares.use(async (req, res, next) => {
    const raw = req.url || ""
    const pathOnly = raw.split("?")[0]
    const q = raw.includes("?") ? new URL(raw, "http://localhost").searchParams.get("mode") : null
    const isCore =
      pathOnly === "/api/credit-cycle-core" ||
      pathOnly.startsWith("/api/credit-cycle-core/") ||
      (pathOnly === "/api/credit-cycle" &&
        String(q || "")
          .toLowerCase()
          .replace(/-/g, "") === "corelatest")
    if (!isCore) return next()
    try {
      const mod = await import(pathToFileURL(handlerPath).href)
      const handler = mod.default
      const url =
        pathOnly === "/api/credit-cycle-core" || pathOnly.startsWith("/api/credit-cycle-core/")
          ? `/api/credit-cycle?mode=core-latest`
          : raw
      await handler(
        { method: req.method, url, headers: req.headers, query: { mode: "core-latest" } },
        {
          setHeader(name, value) {
            res.setHeader(name, value)
          },
          status(code) {
            res.statusCode = code
            return this
          },
          get statusCode() {
            return res.statusCode
          },
          set statusCode(v) {
            res.statusCode = v
          },
          end(body) {
            res.end(body)
          },
        },
      )
    } catch {
      res.statusCode = 503
      res.setHeader("Content-Type", "application/json; charset=utf-8")
      res.end(JSON.stringify({ ok: false, reason: "credit_cycle_core_dev_failed" }))
    }
  })
}

/** Local Credit Cycle Staging API — CREDIT_CYCLE_* only; Production refused. */
function attachCreditCycleDevApi(server) {
  // Hobby serverless entry cap: keep CC HTTP handler under api/_lib (local Vite only).
  const handlerPath = path.resolve(process.cwd(), "../api/_lib/creditCycleHttp.js")
  // CORE Board feed first (no Staging env required).
  attachCreditCycleCoreDevApi(server)
  server.middlewares.use(async (req, res, next) => {
    const raw = req.url || ""
    const pathOnly = raw.split("?")[0]
    if (pathOnly !== "/api/credit-cycle" && !pathOnly.startsWith("/api/credit-cycle/")) {
      return next()
    }
    // core-latest already handled by attachCreditCycleCoreDevApi
    const q = raw.includes("?") ? new URL(raw, "http://localhost").searchParams.get("mode") : null
    if (
      String(q || "")
        .toLowerCase()
        .replace(/-/g, "") === "corelatest"
    ) {
      return next()
    }
    try {
      const staged = loadCreditCycleStagingEnv()
      if (!staged.ok) {
        res.statusCode = 503
        res.setHeader("Content-Type", "application/json; charset=utf-8")
        res.end(JSON.stringify({ ok: false, reason: staged.reason, feedStatus: "API_DISABLED" }))
        return
      }
      // Arm read path for local Vite only (never logged).
      process.env.CREDIT_CYCLE_API_ENABLED = "1"
      process.env.CREDIT_CYCLE_DATA_MODE = "staging"
      process.env.CREDIT_CYCLE_ALLOW_REMOTE = "1"

      const mod = await import(pathToFileURL(handlerPath).href)
      const handler = mod.default
      await handler(
        { method: req.method, url: raw, headers: req.headers, query: {} },
        {
          setHeader(name, value) {
            res.setHeader(name, value)
          },
          status(code) {
            res.statusCode = code
            return this
          },
          get statusCode() {
            return res.statusCode
          },
          set statusCode(v) {
            res.statusCode = v
          },
          end(body) {
            res.end(body)
          },
        },
      )
    } catch {
      res.statusCode = 503
      res.setHeader("Content-Type", "application/json; charset=utf-8")
      res.end(JSON.stringify({ ok: false, reason: "credit_cycle_dev_failed" }))
    }
  })
}

function creditCycleDevApi() {
  return {
    name: "credit-cycle-dev-api",
    configureServer(server) {
      attachCreditCycleDevApi(server)
    },
    configurePreviewServer(server) {
      attachCreditCycleDevApi(server)
    },
  }
}

function dailyBottomBuyDevApi() {
  const handlerPath = path.resolve(process.cwd(), "../api/_lib/dailyBottomBuyHandler.js")
  return {
    name: "daily-bottom-buy-dev-api",
    configureServer(server) {
      attachDailyBottomBuyDevApi(server, handlerPath)
    },
    configurePreviewServer(server) {
      attachDailyBottomBuyDevApi(server, handlerPath)
    },
  }
}

function attachDailyBottomBuyDevApi(server, handlerPath) {
  server.middlewares.use(async (req, res, next) => {
        const raw = req.url || ""
        const pathOnly = raw.split("?")[0]
        if (pathOnly !== "/api/daily-bottom-buy") return next()
        // Membership env is optional here: Yahoo OHLCV must still run; missing token → FREE redact.
        loadStagingEnvForMeMembership()
        try {
          const mod = await import(pathToFileURL(handlerPath).href)
          // Same pattern as equity/me-membership: forward Bearer so requireProMembership can unlock full views.
          const authHeader = req.headers.authorization || req.headers.Authorization || ""
          await mod.handleDailyBottomBuy(
            {
              method: req.method,
              url: raw,
              query: {},
              headers: { authorization: authHeader },
            },
            {
              setHeader(name, value) {
                res.setHeader(name, value)
              },
              status(code) {
                res.statusCode = code
                return this
              },
              json(body) {
                if (!res.getHeader("Content-Type")) res.setHeader("Content-Type", "application/json; charset=utf-8")
                res.end(JSON.stringify(body))
              },
              end() {
                res.end()
              },
            },
          )
        } catch (err) {
          res.statusCode = 500
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.end(JSON.stringify({ ok: false, error: err?.message || "daily_bottom_buy_failed" }))
        }
      })
}

function equityDailyBottomBuyDevApi() {
  const handlerPath = path.resolve(process.cwd(), "../api/_lib/equityDailyBottomBuyHandler.js")
  return {
    name: "equity-daily-bottom-buy-dev-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const raw = req.url || ""
        if (!raw.startsWith("/api/equity-daily-bottom-buy")) return next()
        // Do not hard-fail market data when membership env keys are incomplete.
        loadStagingEnvForMeMembership()
        try {
          const mod = await import(pathToFileURL(handlerPath).href)
          const url = new URL(raw, "http://localhost")
          // Same pattern as me-membership: forward Bearer so requireProMembership can unlock full views.
          const authHeader = req.headers.authorization || req.headers.Authorization || ""
          await mod.handleEquityDailyBottomBuy(
            {
              method: req.method,
              url: raw,
              query: { symbol: url.searchParams.get("symbol") || "" },
              headers: { authorization: authHeader },
            },
            {
              setHeader(name, value) {
                res.setHeader(name, value)
              },
              status(code) {
                res.statusCode = code
                return this
              },
              json(body) {
                if (!res.getHeader("Content-Type")) res.setHeader("Content-Type", "application/json; charset=utf-8")
                res.end(JSON.stringify(body))
              },
              end() {
                res.end()
              },
            },
          )
        } catch {
          res.statusCode = 200
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.end(JSON.stringify({ ok: false, message: "데이터 준비 중", view: null }))
        }
      })
    },
  }
}

// https://vite.dev/config/
// Network-first shell: index.html always from network; hashed /assets/* never precached (404 after deploy).
export default defineConfig({
  define: {
    "import.meta.env.VITE_APP_BUILD_ID": JSON.stringify(BUILD_ID),
    "import.meta.env.VITE_APP_VERSION_LABEL": JSON.stringify(APP_VERSION_LABEL),
    "import.meta.env.VITE_APP_RELEASE_CHANNEL": JSON.stringify(APP_RELEASE_CHANNEL),
    "import.meta.env.VITE_VERCEL_ENV": JSON.stringify(process.env.VERCEL_ENV || ""),
  },
  resolve: {
    alias: {
      "@yds-credit-cycle": path.resolve(__dirname, "../src/credit-cycle"),
    },
  },
  build: {
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: `assets/[name]-[hash].js`,
        chunkFileNames: `assets/[name]-[hash].js`,
        assetFileNames: `assets/[name]-[hash][extname]`,
      },
    },
  },
  plugins: [
    react(),
    meMembershipDevApi(),
    creditCycleDevApi(),
    dailyBottomBuyDevApi(),
    equityDailyBottomBuyDevApi(),
    panicStagingProxyGuardPlugin(),
    panicStagingLocalApiPlugin(),
    htmlBuildIdPlugin(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      filename: "sw.js",
      manifest: false,
      devOptions: {
        enabled: false,
      },
      workbox: {
        /** 배포마다 변경 → 이전 Workbox precache·runtime 그룹 무효화 */
        cacheId: `yds-pwa-${BUILD_ID}`,
        /** 해시 JS/CSS는 precache 금지 — 삭제된 chunk 404·화이트 스크린 방지 */
        globPatterns: [
          "favicon.svg",
          "icon.svg",
          "icon-maskable.svg",
          "icons.svg",
          "icon-192.png",
          "icon-512.png",
        ],
        globIgnores: [
          "**/assets/**",
          "**/index.html",
          "**/build-version.json",
          "**/manifest.webmanifest",
          "**/manifest.json",
          "**/client-env-manifest.json",
          "**/panic-data.json",
          "**/value-chain-data.js",
          "**/stats.html",
          "**/report.html",
          "**/sw.js",
          "**/workbox-*.js",
        ],
        // navigateFallback 제거: index.html은 precache 제외 → non-precached-url 경고·불필요한 SW navigate 지연
        // SPA 라우팅은 BrowserRouter + navigate 요청은 아래 NetworkOnly로 처리
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === "navigate",
            handler: "NetworkOnly",
          },
          {
            urlPattern: ({ url }) =>
              url.origin === self.location.origin && url.pathname.startsWith("/assets/"),
            handler: "NetworkOnly",
          },
          {
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith("/api/"),
            handler: "NetworkOnly",
          },
          {
            urlPattern: ({ url }) =>
              /\/api\/panic/i.test(url.pathname) ||
              /\/panic-data/i.test(url.pathname) ||
              /panic-data\.json$/i.test(url.pathname),
            handler: "NetworkOnly",
          },
          {
            urlPattern: /\/build-version\.json(\?.*)?$/i,
            handler: "NetworkOnly",
          },
        ],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  server: {
    host: "127.0.0.1",
    port: 5288,
    strictPort: true,
    open: true,
    fs: {
      allow: [path.resolve(__dirname, "..")],
    },
    proxy: {
      "/panic-data": {
        target: "http://127.0.0.1:5000",
        changeOrigin: true,
      },
      "/api/stock-indicators": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
      "/api/stock": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
      "/api/market-data": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
      "/api/macro-briefing-ai": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
      ...(PANIC_PROXY_PLAN.mode === "staging" && PANIC_PROXY_PLAN.target
        ? {
            "/api/panic": {
              target: PANIC_PROXY_PLAN.target,
              changeOrigin: true,
            },
          }
        : PANIC_PROXY_PLAN.mode === "staging_fail_closed" ||
            PANIC_PROXY_PLAN.mode === "staging_local"
          ? {}
          : {
              "/api/panic": {
                target: "https://yds-web-kappa.vercel.app",
                changeOrigin: true,
              },
            }),
      "/api/portfolio-quote": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
    },
  },
  preview: {
    proxy: {
      "/panic-data": {
        target: "http://127.0.0.1:5000",
        changeOrigin: true,
      },
      "/api/stock-indicators": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
      "/api/stock": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
      "/api/market-data": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
      "/api/macro-briefing-ai": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
      ...(PANIC_PROXY_PLAN.mode === "staging" && PANIC_PROXY_PLAN.target
        ? {
            "/api/panic": {
              target: PANIC_PROXY_PLAN.target,
              changeOrigin: true,
            },
          }
        : PANIC_PROXY_PLAN.mode === "staging_fail_closed" ||
            PANIC_PROXY_PLAN.mode === "staging_local"
          ? {}
          : {
              "/api/panic": {
                target: "https://yds-web-kappa.vercel.app",
                changeOrigin: true,
              },
            }),
      "/api/portfolio-quote": {
        target: "https://yds-web-kappa.vercel.app",
        changeOrigin: true,
      },
    },
  },
})

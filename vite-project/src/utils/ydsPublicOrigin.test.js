import assert from "node:assert/strict"
import test from "node:test"
import { localStagingPanicReadEnabled } from "../../../api/panic.js"
import {
  CANONICAL_APP_ORIGIN,
  resolvePublicAppOrigin,
  resolvePublicAppUrl,
} from "./ydsPublicOrigin.js"

test("production aliases share one public origin", () => {
  assert.equal(
    resolvePublicAppOrigin({
      hostname: "yds-web-so-sung-yangs-projects.vercel.app",
      origin: "https://yds-web-so-sung-yangs-projects.vercel.app",
    }),
    CANONICAL_APP_ORIGIN,
  )
  assert.equal(
    resolvePublicAppOrigin({
      hostname: "yds-web-git-main-so-sung-yangs-projects.vercel.app",
      origin: "https://yds-web-git-main-so-sung-yangs-projects.vercel.app",
      vercelEnv: "production",
    }),
    CANONICAL_APP_ORIGIN,
  )
  assert.equal(
    resolvePublicAppUrl("/market-analysis", {
      hostname: "yds-web-kappa.vercel.app",
      origin: CANONICAL_APP_ORIGIN,
      vercelEnv: "production",
    }),
    "https://yds-web-kappa.vercel.app/market-analysis",
  )
})

test("preview and localhost keep their own origin", () => {
  const preview = "https://yds-web-git-feature-example.vercel.app"
  assert.equal(
    resolvePublicAppOrigin({
      hostname: "yds-web-git-feature-example.vercel.app",
      origin: preview,
      vercelEnv: "preview",
    }),
    preview,
  )
  assert.equal(
    resolvePublicAppOrigin({
      hostname: "127.0.0.1",
      origin: "http://127.0.0.1:5199",
      vercelEnv: "development",
    }),
    "http://127.0.0.1:5199",
  )
})

test("preview and production do not proxy panic reads to the production site", () => {
  const previous = process.env.VERCEL_ENV
  const flag = process.env.PANIC_STAGING_MODE
  process.env.PANIC_STAGING_MODE = "1"
  process.env.VERCEL_ENV = "preview"
  assert.equal(localStagingPanicReadEnabled({ headers: { host: "preview.vercel.app" } }), false)
  process.env.VERCEL_ENV = "production"
  assert.equal(localStagingPanicReadEnabled({ headers: { host: "yds-web-kappa.vercel.app" } }), false)
  delete process.env.VERCEL_ENV
  assert.equal(localStagingPanicReadEnabled({ headers: { host: "127.0.0.1:5199" } }), true)
  assert.equal(localStagingPanicReadEnabled({ headers: { host: "preview.vercel.app" } }), false)
  if (previous == null) delete process.env.VERCEL_ENV
  else process.env.VERCEL_ENV = previous
  if (flag == null) delete process.env.PANIC_STAGING_MODE
  else process.env.PANIC_STAGING_MODE = flag
})

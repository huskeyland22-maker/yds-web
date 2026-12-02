/**
 * 80 / 151 — CORE latest read handler (additive; does not touch CCI Staging PostgREST).
 * Serves verified Board CORE snapshot from local public path.
 * Task 151: PUBLIC read — no login / Pro required.
 * No Production DB writes. No auth elevation. Read-only.
 */

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { creditCycleNoStore } from "./creditCycleApiHandlers.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function resolveSnapshotPath() {
  const candidates = [
    path.resolve(__dirname, "../../vite-project/public/credit-cycle/core-r-core-snapshot.json"),
    path.resolve(process.cwd(), "vite-project/public/credit-cycle/core-r-core-snapshot.json"),
    path.resolve(process.cwd(), "public/credit-cycle/core-r-core-snapshot.json"),
  ]
  for (const p of candidates) {
    if (fs.existsSync(p)) return p
  }
  return null
}

/**
 * GET mode=core-latest | corelatest
 */
export async function handleCreditCycleCoreLatest(req, res) {
  creditCycleNoStore(res)
  const snapPath = resolveSnapshotPath()
  if (!snapPath) {
    res.statusCode = 404
    res.setHeader("Content-Type", "application/json; charset=utf-8")
    res.end(
      JSON.stringify({
        ok: false,
        mode: "core-latest",
        access_tier: "PUBLIC",
        auth_required: false,
        reason: "core_snapshot_missing",
        feed_status: "NO_VERIFIED_PRODUCT_FEED",
        R_core: null,
      }),
    )
    return
  }

  let json
  try {
    json = JSON.parse(fs.readFileSync(snapPath, "utf8"))
  } catch {
    res.statusCode = 500
    res.setHeader("Content-Type", "application/json; charset=utf-8")
    res.end(
      JSON.stringify({
        ok: false,
        mode: "core-latest",
        reason: "core_snapshot_corrupt",
        feed_status: "NO_VERIFIED_PRODUCT_FEED",
      }),
    )
    return
  }

  const verified = json.feed_status === "VERIFIED_PRODUCT_FEED"
  const cr = json.core_risk || null
  if (!verified || cr?.R_core == null) {
    res.statusCode = 200
    res.setHeader("Content-Type", "application/json; charset=utf-8")
    res.end(
      JSON.stringify({
        ok: true,
        mode: "core-latest",
        access_tier: "PUBLIC",
        auth_required: false,
        feed_status: json.feed_status || "NO_VERIFIED_PRODUCT_FEED",
        published: false,
        reason: "unverified_or_null_score",
        R_core: null,
        core_risk: {
          R_core: null,
          r_status: "INSUFFICIENT_DATA",
          pit_class: "NON_STRICT_PIT",
        },
        research_reference_only: json.research_reference_only || null,
      }),
    )
    return
  }

  res.statusCode = 200
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  res.end(
    JSON.stringify({
      ok: true,
      mode: "core-latest",
      access_tier: "PUBLIC",
      auth_required: false,
      published: true,
      feed_status: "VERIFIED_PRODUCT_FEED",
      as_of: cr.as_of,
      observation_period: cr.observation_period || cr.as_of,
      retrieval_date: cr.retrieval_date,
      pit_class: cr.pit_class || "NON_STRICT_PIT",
      R_core: cr.R_core,
      domain_scores: cr.domain_scores,
      r_status: cr.r_status,
      confirmation_flag: cr.confirmation_flag,
      conflict_flags: cr.conflict_flags || [],
      source_metadata: {
        asset: "credit-cycle/core-r-core-snapshot.json",
        board_official: true,
        fred: false,
        yahoo: false,
      },
      core_risk: cr,
      research_reference_only: json.research_reference_only || null,
      note: "PUBLIC CORE read — independent of CCI Staging; Soft State not included",
    }),
  )
}

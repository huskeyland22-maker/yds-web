/**
 * 60 — Soft State ↔ CORE parallel bridge (no score merge).
 */

export function buildSoftStateCoreParallelView({ softState = null, coreRisk = null } = {}) {
  return {
    schema_version: "soft_core_parallel-0.1.0",
    merge_forbidden: true,
    soft_state: softState
      ? {
          label: softState.label ?? softState.state ?? null,
          as_of: softState.as_of ?? null,
        }
      : { label: null, status: "NOT_WIRED_TO_PRODUCT_UI" },
    core_risk: coreRisk
      ? {
          R_core: coreRisk.R_core ?? null,
          r_status: coreRisk.r_status ?? null,
          as_of: coreRisk.as_of ?? null,
        }
      : { R_core: null, r_status: "MISSING" },
    rules: [
      "Soft State labels ≠ R_core grades",
      "Do not add Soft State into R_core",
      "Do not replace Soft State with R_core",
      "Present both axes side-by-side when UI ready",
    ],
  }
}

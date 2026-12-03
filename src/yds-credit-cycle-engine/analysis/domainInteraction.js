/**
 * 62 — Domain interaction analysis (descriptive; no score mutation).
 */

export function analyzeDomainInteraction(domainScores) {
  const D_S = domainScores?.supply ?? null
  const D_Q = domainScores?.quantity ?? null
  const D_R = domainScores?.realized ?? null
  const relations = []

  if (D_S != null && D_Q != null) {
    relations.push({
      pair: "supply_quantity",
      delta: D_S - D_Q,
      pattern:
        D_S >= 60 && D_Q <= 40
          ? "SUPPLY_HIGH_QUANTITY_LOW"
          : D_S <= 40 && D_Q >= 60
            ? "SUPPLY_LOW_QUANTITY_HIGH"
            : "ALIGNED_OR_MIXED",
    })
  }
  if (D_Q != null && D_R != null) {
    relations.push({
      pair: "quantity_realized",
      delta: D_Q - D_R,
      pattern:
        D_Q >= 60 && D_R >= 60
          ? "BOTH_ELEVATED"
          : D_Q <= 40 && D_R >= 60
            ? "REALIZED_AHEAD"
            : "ALIGNED_OR_MIXED",
    })
  }
  if (D_S != null && D_R != null) {
    relations.push({
      pair: "supply_realized",
      delta: D_S - D_R,
      pattern:
        D_S >= 60 && D_R <= 40
          ? "SUPPLY_HIGH_REALIZED_LOW"
          : D_S >= 60 && D_R >= 60
            ? "BOTH_ELEVATED"
            : "ALIGNED_OR_MIXED",
    })
  }

  const present = [D_S, D_Q, D_R].filter((v) => v != null)
  const simultaneous_stress =
    present.length === 3 && present.every((v) => v >= 60)

  return {
    schema_version: "domain_interaction-0.1.0",
    domains: { supply: D_S, quantity: D_Q, realized: D_R },
    relations,
    simultaneous_stress,
    score_mutation: false,
  }
}

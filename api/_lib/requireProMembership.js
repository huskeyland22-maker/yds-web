/**
 * Server-side PRO gate for selected APIs.
 * Uses Firebase ID token + user_membership ledger only.
 * Never trusts accessTier, client plan/uid, or UI isPro.
 */

import { verifyFirebaseAuthUser } from "./firebaseIdToken.js"
import {
  MembershipLookupError,
  resolveDetailAccess,
  resolveUserMembership,
} from "./userMembership.js"

/**
 * @param {unknown} req
 * @returns {string | null}
 */
export function readBearerToken(req) {
  const raw = String(req?.headers?.authorization ?? req?.headers?.Authorization ?? "")
  if (!raw.startsWith("Bearer ")) return null
  return raw.slice(7).trim() || null
}

/**
 * @typedef {{
 *   verifyFirebaseIdToken?: (token: string) => Promise<string | { uid?: string, claims?: unknown }>
 *   verifyFirebaseAuthUser?: typeof verifyFirebaseAuthUser
 *   resolveUserMembership?: typeof resolveUserMembership
 * }} RequireProDeps
 *
 * @typedef {{
 *   ok: true
 *   uid: string
 *   audience: "operator" | "member"
 *   composedPlan: "free" | "pro" | "internal"
 *   detailAccess: true
 *   membership: import("./userMembership.js").MembershipResolution
 * } | {
 *   ok: false
 *   status: number
 *   body: Record<string, unknown>
 * }} RequireProResult
 */

/**
 * @param {string | { uid?: string, claims?: unknown } | null | undefined} result
 * @returns {{ uid: string, email: string, claims: unknown }}
 */
function identityFromVerifyResult(result) {
  if (typeof result === "string") return { uid: result, email: "", claims: {} }
  if (result && typeof result === "object") {
    const uid = typeof result.uid === "string" ? result.uid : ""
    const email = typeof result.email === "string" ? result.email : ""
    return { uid, email, claims: result.claims ?? {} }
  }
  return { uid: "", email: "", claims: {} }
}

/**
 * @param {unknown} req
 * @param {RequireProDeps} [deps]
 * @returns {Promise<RequireProResult>}
 */
export async function requireProMembership(req, deps = {}) {
  const resolve = deps.resolveUserMembership ?? resolveUserMembership

  const token = readBearerToken(req)
  if (!token) {
    return { ok: false, status: 401, body: { error: "missing_token" } }
  }

  let identity
  try {
    if (deps.verifyFirebaseAuthUser) {
      identity = identityFromVerifyResult(await deps.verifyFirebaseAuthUser(token))
    } else if (deps.verifyFirebaseIdToken) {
      identity = identityFromVerifyResult(await deps.verifyFirebaseIdToken(token))
    } else {
      identity = identityFromVerifyResult(await verifyFirebaseAuthUser(token))
    }
  } catch {
    return { ok: false, status: 401, body: { error: "invalid_token" } }
  }

  if (!identity.uid) {
    return { ok: false, status: 401, body: { error: "invalid_token" } }
  }

  try {
    // Ledger PRO or Firebase role=operator → detailAccess. No temporaryOwnerPro bypass.
    const membership = await resolve(identity.uid)
    const access = resolveDetailAccess(membership, identity.claims)
    // detailAccess gates analysis APIs; audience distinguishes operator vs paid/free member.
    if (!access.detailAccess) {
      return {
        ok: false,
        status: 403,
        body: {
          error: "pro_required",
          plan: membership.plan,
          reason: membership.reason,
          audience: access.audience,
        },
      }
    }
    // Keep ledger membership intact; expose composedPlan so callers do not
    // mistake operator ledger plan=free for FREE product tier.
    const composedPlan =
      access.audience === "operator"
        ? "internal"
        : membership.plan === "pro"
          ? "pro"
          : "free"
    return {
      ok: true,
      uid: identity.uid,
      audience: access.audience,
      composedPlan,
      detailAccess: true,
      membership,
    }
  } catch (e) {
    if (e instanceof MembershipLookupError && e.code === "supabase_not_configured") {
      return { ok: false, status: 503, body: { error: "supabase_not_configured" } }
    }
    console.error(
      "[requireProMembership] lookup failed",
      e instanceof MembershipLookupError ? e.code : "error",
    )
    return { ok: false, status: 500, body: { error: "membership_lookup_failed" } }
  }
}

/**
 * @param {import("http").ServerResponse & { status: (n: number) => { json: (b: unknown) => void } }} res
 * @param {Extract<RequireProResult, { ok: false }>} denied
 */
export function sendProMembershipDenied(res, denied) {
  return res.status(denied.status).json(denied.body)
}

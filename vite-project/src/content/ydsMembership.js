/**
 * Membership UI status derived from GET /api/me-membership.
 * Server ledger + verified claims are the source of truth — clients never invent plan/uid.
 */

/** @typedef {"logged_out" | "loading" | "free" | "pro" | "internal" | "error"} MembershipStatus */

export const MEMBERSHIP_STATUS = Object.freeze({
  LOGGED_OUT: "logged_out",
  LOADING: "loading",
  FREE: "free",
  PRO: "pro",
  INTERNAL: "internal",
  ERROR: "error",
})

/**
 * Billing PRO chip only (`plan === "pro"`).
 * Detail features must use `detailAccess` — INTERNAL operators stay isPro false.
 * @param {MembershipStatus | string | null | undefined} status
 * @returns {boolean}
 */
export function isProUnlocked(status) {
  return status === MEMBERSHIP_STATUS.PRO
}

/**
 * Internal ops (owner/operator) — not a paid subscription.
 * @param {MembershipStatus | string | null | undefined} status
 * @returns {boolean}
 */
export function isInternalUnlocked(status) {
  return status === MEMBERSHIP_STATUS.INTERNAL
}

/**
 * Header plan badge label from server membership status.
 * Strict resolved plans only (no loading / logged out / error).
 * @param {MembershipStatus | string | null | undefined} status
 * @returns {"INTERNAL" | "PRO" | "FREE" | null}
 */
export function membershipPlanBadgeLabel(status) {
  if (status === MEMBERSHIP_STATUS.INTERNAL) return "INTERNAL"
  if (status === MEMBERSHIP_STATUS.PRO) return "PRO"
  if (status === MEMBERSHIP_STATUS.FREE) return "FREE"
  return null
}

/**
 * Mobile/desktop header badge presentation.
 * @param {MembershipStatus | string | null | undefined} status
 * @returns {{ kind: "hidden" | "pending" | "internal" | "pro" | "free", label: string | null }}
 */
export function membershipHeaderBadgeState(status) {
  if (status == null || status === MEMBERSHIP_STATUS.LOGGED_OUT) {
    return { kind: "hidden", label: null }
  }
  if (status === MEMBERSHIP_STATUS.LOADING) {
    return { kind: "pending", label: "···" }
  }
  if (status === MEMBERSHIP_STATUS.INTERNAL) {
    return { kind: "internal", label: "INTERNAL" }
  }
  if (status === MEMBERSHIP_STATUS.PRO) {
    return { kind: "pro", label: "PRO" }
  }
  // FREE + lookup error: show FREE for header continuity (APIs stay fail-closed).
  if (status === MEMBERSHIP_STATUS.FREE || status === MEMBERSHIP_STATUS.ERROR) {
    return { kind: "free", label: "FREE" }
  }
  return { kind: "hidden", label: null }
}

/**
 * Caption under the signed-in user name on the desktop account card.
 * @param {MembershipStatus | string | null | undefined} status
 * @returns {string | null}
 */
export function membershipAccountAccessCaption(status) {
  if (status == null || status === MEMBERSHIP_STATUS.LOGGED_OUT) return null
  if (status === MEMBERSHIP_STATUS.LOADING) return "확인 중…"
  if (status === MEMBERSHIP_STATUS.INTERNAL) return "운영자 계정"
  if (status === MEMBERSHIP_STATUS.PRO) return "유료 회원"
  if (status === MEMBERSHIP_STATUS.FREE || status === MEMBERSHIP_STATUS.ERROR) {
    return "무료 회원"
  }
  return null
}

/**
 * Map API JSON to UI status. Never trust client-invented plan outside the response body.
 * @param {{ plan?: unknown } | null | undefined} body
 * @returns {"free" | "pro" | "internal"}
 */
export function membershipStatusFromApiBody(body) {
  const plan = typeof body?.plan === "string" ? body.plan.trim().toLowerCase() : ""
  if (plan === "internal") return MEMBERSHIP_STATUS.INTERNAL
  if (plan === "pro") return MEMBERSHIP_STATUS.PRO
  return MEMBERSHIP_STATUS.FREE
}

/**
 * Server-declared detail access. A missing flag stays closed.
 * @param {{ detailAccess?: unknown } | null | undefined} body
 * @returns {boolean}
 */
export function detailAccessFromApiBody(body) {
  return body?.detailAccess === true
}

/** @typedef {"operator" | "member" | "pro" | "free" | null} MembershipAudience */

/**
 * Server `audience` from GET /api/me-membership only.
 * Accepts legacy "pro"/"free" for older responses; prefers "operator"/"member".
 * @param {{ audience?: unknown } | null | undefined} body
 * @returns {MembershipAudience}
 */
export function audienceFromApiBody(body) {
  const raw = typeof body?.audience === "string" ? body.audience.trim().toLowerCase() : ""
  if (raw === "operator" || raw === "member" || raw === "pro" || raw === "free") return raw
  return null
}

/**
 * OPERATOR badge is display-only. Never unlocks features by itself.
 * @param {MembershipAudience | string | null | undefined} audience
 * @returns {boolean}
 */
export function showOperatorMembershipBadge(audience) {
  return audience === "operator"
}

const PRODUCTION_APP_HOST = "yds-web-kappa.vercel.app"

/**
 * Preview / local verification chrome only — never on Production host.
 * @param {string} [hostname]
 * @param {{ dev?: boolean }} [opts]
 * @returns {boolean}
 */
export function isMembershipVerifyUiEnabled(hostname, opts = {}) {
  const dev = opts.dev ?? Boolean(import.meta.env?.DEV)
  if (dev) return true
  const host = typeof hostname === "string" ? hostname.trim().toLowerCase() : ""
  if (!host) return false
  if (host === PRODUCTION_APP_HOST) return false
  if (host === "localhost" || host === "127.0.0.1") return true
  return host.endsWith(".vercel.app")
}

/**
 * Safe display model for membership verify panel (no tokens / PII).
 * @param {{
 *   isLoggedOut?: boolean
 *   isLoading?: boolean
 *   isError?: boolean
 *   plan?: "free" | "pro" | "internal" | null
 *   ledgerStatus?: string | null
 *   source?: string | null
 *   reason?: string | null
 *   audience?: MembershipAudience | string | null
 * }} input
 */
export function membershipVerifyDisplayModel(input) {
  if (input?.isLoggedOut) {
    return {
      phase: "logged_out",
      planLabel: "—",
      statusLabel: "—",
      sourceLabel: "—",
      reasonLabel: "—",
      showOperatorBadge: false,
      showRefresh: false,
    }
  }
  if (input?.isLoading) {
    return {
      phase: "loading",
      planLabel: "…",
      statusLabel: "…",
      sourceLabel: "…",
      reasonLabel: "…",
      showOperatorBadge: false,
      showRefresh: true,
    }
  }
  if (input?.isError) {
    return {
      phase: "error",
      planLabel: "—",
      statusLabel: "—",
      sourceLabel: "—",
      reasonLabel: typeof input.reason === "string" && input.reason ? input.reason : "error",
      showOperatorBadge: false,
      showRefresh: true,
    }
  }
  const planLabel =
    input?.plan === "internal"
      ? "INTERNAL"
      : input?.plan === "pro"
        ? "PRO"
        : input?.plan === "free"
          ? "FREE"
          : "—"
  return {
    phase: "ready",
    planLabel,
    statusLabel: typeof input?.ledgerStatus === "string" && input.ledgerStatus ? input.ledgerStatus : "—",
    sourceLabel: typeof input?.source === "string" && input.source ? input.source : "—",
    reasonLabel: typeof input?.reason === "string" && input.reason ? input.reason : "—",
    showOperatorBadge: showOperatorMembershipBadge(input?.audience),
    showRefresh: true,
  }
}

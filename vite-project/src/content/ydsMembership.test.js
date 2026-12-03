import { describe, expect, it } from "vitest"
import {
  audienceFromApiBody,
  isInternalUnlocked,
  isMembershipVerifyUiEnabled,
  isProUnlocked,
  MEMBERSHIP_STATUS,
  membershipAccountAccessCaption,
  membershipHeaderBadgeState,
  membershipPlanBadgeLabel,
  membershipStatusFromApiBody,
  membershipVerifyDisplayModel,
  showOperatorMembershipBadge,
} from "./ydsMembership.js"

describe("ydsMembership", () => {
  it("unlocks PRO only for status pro (INTERNAL is not PRO)", () => {
    expect(isProUnlocked(MEMBERSHIP_STATUS.PRO)).toBe(true)
    expect(isProUnlocked(MEMBERSHIP_STATUS.INTERNAL)).toBe(false)
    expect(isInternalUnlocked(MEMBERSHIP_STATUS.INTERNAL)).toBe(true)
    expect(isInternalUnlocked(MEMBERSHIP_STATUS.PRO)).toBe(false)
    expect(isProUnlocked(MEMBERSHIP_STATUS.FREE)).toBe(false)
    expect(isProUnlocked(MEMBERSHIP_STATUS.LOADING)).toBe(false)
    expect(isProUnlocked(MEMBERSHIP_STATUS.ERROR)).toBe(false)
    expect(isProUnlocked(MEMBERSHIP_STATUS.LOGGED_OUT)).toBe(false)
    expect(isProUnlocked(null)).toBe(false)
  })

  it("maps API body without trusting missing/unknown plan as PRO", () => {
    expect(membershipStatusFromApiBody({ plan: "pro" })).toBe(MEMBERSHIP_STATUS.PRO)
    expect(membershipStatusFromApiBody({ plan: "internal" })).toBe(MEMBERSHIP_STATUS.INTERNAL)
    expect(membershipStatusFromApiBody({ plan: "free", reason: "missing_row" })).toBe(
      MEMBERSHIP_STATUS.FREE,
    )
    expect(membershipStatusFromApiBody({ plan: "PRO" })).toBe(MEMBERSHIP_STATUS.PRO)
    expect(membershipStatusFromApiBody({})).toBe(MEMBERSHIP_STATUS.FREE)
    expect(membershipStatusFromApiBody(null)).toBe(MEMBERSHIP_STATUS.FREE)
  })

  it("header badge shows INTERNAL/PRO/FREE after resolved membership", () => {
    expect(membershipPlanBadgeLabel(MEMBERSHIP_STATUS.INTERNAL)).toBe("INTERNAL")
    expect(membershipPlanBadgeLabel(MEMBERSHIP_STATUS.PRO)).toBe("PRO")
    expect(membershipPlanBadgeLabel(MEMBERSHIP_STATUS.FREE)).toBe("FREE")
    expect(membershipPlanBadgeLabel(MEMBERSHIP_STATUS.LOADING)).toBe(null)
    expect(membershipPlanBadgeLabel(MEMBERSHIP_STATUS.LOGGED_OUT)).toBe(null)
    expect(membershipPlanBadgeLabel(MEMBERSHIP_STATUS.ERROR)).toBe(null)
    expect(membershipPlanBadgeLabel(null)).toBe(null)
  })

  it("account card caption follows me-membership status", () => {
    expect(membershipAccountAccessCaption(MEMBERSHIP_STATUS.INTERNAL)).toBe("운영자 계정")
    expect(membershipAccountAccessCaption(MEMBERSHIP_STATUS.PRO)).toBe("유료 회원")
    expect(membershipAccountAccessCaption(MEMBERSHIP_STATUS.FREE)).toBe("무료 회원")
    expect(membershipAccountAccessCaption(MEMBERSHIP_STATUS.LOADING)).toBe("확인 중…")
    expect(membershipAccountAccessCaption(MEMBERSHIP_STATUS.ERROR)).toBe("무료 회원")
    expect(membershipAccountAccessCaption(MEMBERSHIP_STATUS.LOGGED_OUT)).toBe(null)
    expect(membershipAccountAccessCaption(null)).toBe(null)
  })

  it("header presentation keeps layout during loading and fail-closed FREE on error", () => {
    expect(membershipHeaderBadgeState(MEMBERSHIP_STATUS.INTERNAL)).toEqual({
      kind: "internal",
      label: "INTERNAL",
    })
    expect(membershipHeaderBadgeState(MEMBERSHIP_STATUS.PRO)).toEqual({ kind: "pro", label: "PRO" })
    expect(membershipHeaderBadgeState(MEMBERSHIP_STATUS.FREE)).toEqual({ kind: "free", label: "FREE" })
    expect(membershipHeaderBadgeState(MEMBERSHIP_STATUS.LOADING)).toEqual({
      kind: "pending",
      label: "···",
    })
    expect(membershipHeaderBadgeState(MEMBERSHIP_STATUS.ERROR)).toEqual({
      kind: "free",
      label: "FREE",
    })
    expect(membershipHeaderBadgeState(MEMBERSHIP_STATUS.LOGGED_OUT)).toEqual({
      kind: "hidden",
      label: null,
    })
  })

  it("enables membership verify UI on Preview/local hosts only", () => {
    expect(isMembershipVerifyUiEnabled("yds-web-kappa.vercel.app", { dev: false })).toBe(false)
    expect(
      isMembershipVerifyUiEnabled("yds-d7k3q1jzy-so-sung-yangs-projects.vercel.app", {
        dev: false,
      }),
    ).toBe(true)
    expect(
      isMembershipVerifyUiEnabled(
        "yds-web-git-rc1-membership-infra-so-sung-yangs-projects.vercel.app",
        { dev: false },
      ),
    ).toBe(true)
    expect(isMembershipVerifyUiEnabled("localhost", { dev: false })).toBe(true)
    expect(isMembershipVerifyUiEnabled("yds-web-kappa.vercel.app", { dev: true })).toBe(true)
  })

  it("builds a safe membership verify display model", () => {
    expect(
      membershipVerifyDisplayModel({
        isLoading: false,
        isError: false,
        isLoggedOut: false,
        plan: "free",
        ledgerStatus: "none",
        source: null,
        reason: "missing_row",
      }),
    ).toEqual({
      phase: "ready",
      planLabel: "FREE",
      statusLabel: "none",
      sourceLabel: "—",
      reasonLabel: "missing_row",
      showOperatorBadge: false,
      showRefresh: true,
    })
    expect(membershipVerifyDisplayModel({ isLoading: true }).phase).toBe("loading")
    expect(membershipVerifyDisplayModel({ isError: true, reason: "http_500" })).toMatchObject({
      phase: "error",
      reasonLabel: "http_500",
      showOperatorBadge: false,
      showRefresh: true,
    })
    expect(membershipVerifyDisplayModel({ isLoggedOut: true }).showRefresh).toBe(false)
  })

  it("preserves server audience without inventing operator from plan", () => {
    expect(audienceFromApiBody({ audience: "operator", plan: "internal" })).toBe("operator")
    expect(audienceFromApiBody({ audience: "member", plan: "pro" })).toBe("member")
    expect(audienceFromApiBody({ audience: "pro", plan: "pro" })).toBe("pro")
    expect(audienceFromApiBody({ audience: "free", plan: "free" })).toBe("free")
    expect(audienceFromApiBody({ audience: "OPERATOR" })).toBe("operator")
    expect(audienceFromApiBody({ plan: "free", detailAccess: true })).toBe(null)
    expect(audienceFromApiBody({})).toBe(null)
    expect(audienceFromApiBody(null)).toBe(null)
  })

  it("shows OPERATOR badge for operator audience; INTERNAL plan label for ops", () => {
    expect(showOperatorMembershipBadge("operator")).toBe(true)
    expect(showOperatorMembershipBadge("member")).toBe(false)
    expect(showOperatorMembershipBadge("pro")).toBe(false)
    expect(showOperatorMembershipBadge(null)).toBe(false)

    expect(
      membershipVerifyDisplayModel({
        plan: "internal",
        ledgerStatus: "active",
        source: "manual",
        reason: "operator_internal",
        audience: "operator",
      }),
    ).toMatchObject({
      planLabel: "INTERNAL",
      showOperatorBadge: true,
    })
    expect(
      membershipVerifyDisplayModel({
        plan: "free",
        ledgerStatus: "active",
        source: "manual",
        reason: "plan_free",
        audience: "member",
      }),
    ).toMatchObject({
      planLabel: "FREE",
      showOperatorBadge: false,
    })
    expect(
      membershipVerifyDisplayModel({
        plan: "pro",
        ledgerStatus: "active",
        source: "stripe",
        reason: "plan_pro",
        audience: "member",
      }),
    ).toMatchObject({
      planLabel: "PRO",
      showOperatorBadge: false,
    })
    expect(membershipAccountAccessCaption(MEMBERSHIP_STATUS.FREE)).toBe("무료 회원")
  })
})

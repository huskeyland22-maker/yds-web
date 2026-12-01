# Task 243 — Auth Conflict Integration

**Date:** 2026-12-01 (KST)  
**Verdict:** **COMPLETE** (audit + KEEP_PROBE; **no Auth code edits**)  
**Mode:** Conservative — Claims unchanged; no bypass activation; Ops claim scripts rejected

---

## 1. 작업 시작 HEAD / branch / dirty

| Item | Value |
|------|--------|
| Worktree | `yds-web-wt-credit-cycle-probe` |
| Branch | `feature/credit-cycle-probe` |
| HEAD | **`1a8b132c`** (match) |
| Dirty | **350** (unchanged end-of-task) |
| `:5199` | running (not restarted) · HTTP 200 |
| `:5173` | left running |
| Ops | `990e2f7f` · dirty 25 |
| PANIC / DBB prior work | Freshness strip + DBB quality fields **still present** |

Snapshots: `_yds-preservation/PRE-5e-auth-conflict-integration-20261201/*.SNAPSHOT`

---

## 2. 비교한 Auth 파일 목록

| Path | PH==OH | PW vs OW | Ops WT dirty? |
|------|--------|----------|---------------|
| `api/_lib/requireProMembership.js` | Yes | PW only (Ops = HEAD) | No |
| `api/_lib/userMembership.js` | Yes | PW only | No |
| `api/_lib/meMembershipHandler.js` | Yes | PW only | No |
| `api/_lib/temporaryOwnerPro.js` | Yes | Identical all four | No |
| `vite-project/src/content/ydsMembership.js` | Yes | PW only | No |
| `vite-project/src/context/MembershipContext.jsx` | Yes | PW only | No |
| `vite-project/src/hooks/useMembershipQuery.js` | Yes | PW only | No |
| Ops `scripts/set-owner-operator-claim.mjs` | — | Untracked on Ops | **Yes (script only)** |
| Ops `scripts/verify-preview-auth-domain.mjs` | — | Untracked on Ops | Yes |

Dirty-11 does **not** include Auth product files; Auth divergence is **Probe WT vs shared HEAD**, not a four-way content fight with Ops WT.

---

## 3. Probe / Ops 구현 차이

### Probe WT (vs shared HEAD) — already present before this Task

| Area | Probe WT behavior |
|------|-------------------|
| Audience | `operator` \| `member` (no `free`/`pro` audience for gate) |
| Detail gate | `detailAccess` from ledger PRO **or** verified `role=operator` claim |
| Operator vs Pro | Operator → `composedPlan/internal`; `isProUnlocked` false for INTERNAL |
| me-membership | `composeMeMembershipResponse` — claim-derived INTERNAL, **no ledger write** |
| Client | Reads `/api/me-membership` only; does not invent plan/uid |

### Ops

| Area | Finding |
|------|---------|
| Auth product files | **Clean at HEAD** (same as Probe HEAD) — older `audience: pro\|operator\|free` model |
| Untracked | `set-owner-operator-claim.mjs` (Admin Claims writer; dry-run/`--apply`) |

Ops WT does **not** offer a competing membership implementation to merge into Probe.

---

## 4. Firebase Custom Claims 검증 결과

| Scenario (tests / code) | Result |
|-------------------------|--------|
| Missing Bearer | 401 `missing_token` |
| Invalid verify | 401 `invalid_token` |
| Free ledger, no operator claim | 403 `pro_required` |
| Active PRO ledger | allow · audience `member` · composedPlan `pro` |
| Operator claim + free ledger | allow · audience `operator` · composedPlan `internal` · ledger plan unchanged |
| Lookup failure | 500 / 503 — **not** fail-open |
| Client-supplied plan | Not trusted (`requireProMembership` header comment + token path only) |

No Production/Staging Claims writes performed.

---

## 5. Pro / Operator 권한 분리 검증

| Check | Result |
|-------|--------|
| Operator classified as paid PRO | **No** (`isProUnlocked(INTERNAL) === false`) |
| Operator gets detailAccess via claim | **Yes** |
| Paid PRO is `member` audience | **Yes** |
| Free member without claim | detailAccess false |
| Client `isPro` vs `isInternal` | Separate flags in MembershipContext |

---

## 6. 임시 테스트 override 잔존 여부

| Item | Status |
|------|--------|
| File `api/_lib/temporaryOwnerPro.js` | **Still on disk** (UID+email hardcode) |
| Imported by `requireProMembership` / `meMembershipHandler` / `userMembership` | **No** (comments only) |
| Runtime production path | **Not wired** |
| Test coverage | Documents helpers; asserts free ledger **blocked** without operator claim (`reason !== temporary_owner_pro`) |
| Action this Task | **Do not delete** (PRE-4 / module own note: delete after Preview proof in a later approved step) |

**운영 경로 우회: 발생하지 않음** (handlers unused).

Ops claim script: **REJECT** auto-merge · **not executed**.

---

## 7. KEEP_PROBE / SELECTIVE_MERGE / REJECT

| Item | Verdict |
|------|---------|
| Probe membership WT (server + client) | **KEEP_PROBE** |
| Shared `temporaryOwnerPro.js` (dormant) | **KEEP_PROBE** (leave unused; no activation) |
| Ops HEAD older audience model | **REJECT** as replacement |
| Ops `set-owner-operator-claim.mjs` | **REJECT** (NEEDS_MORE_EVIDENCE + human approval; out of scope) |
| Auth wholesale overwrite | **REJECT** |
| SELECTIVE_MERGE from Ops Auth | **None** — no safe Ops WT Auth delta |

---

## 8. 실제 변경한 파일

**None.** Auth sources untouched this Task (audit-only).

Report only: `reports/worktree-consolidation/TASK-243-AUTH-CONFLICT-INTEGRATION.md`

---

## 9. 테스트 결과

| Suite | Result |
|-------|--------|
| `operator-detail-access` + `me-membership-dispatch` | **27 pass / 0 fail** |
| Vitest `ydsMembership` + `requireProMembership` | **16 pass** |
| `App.googleAuthSignIn.test.mjs` | **FAIL pre-existing** — expects `settleGoogleRedirectSignIn` wiring absent in current `App.jsx`; **not introduced by this Task** (no Auth source edits); **not relaxed** |
| PANIC freshness + score regression | **32 pass** |
| DBB integrity + Panic DCA | **13 pass** |

Membership/Claims gate tests PASS. No Auth verification weakened. No Claims mutations.

---

## 10. PANIC / DBB 회귀

| Check | Result |
|-------|--------|
| PANIC session freshness / score regression | PASS (32) |
| DBB integrity + DCA | PASS |
| Auth Task edits to PANIC/DBB files | **None** |

---

## 11. Dirty 보존

| Item | Result |
|------|--------|
| Dirty count | **350** |
| stash/reset/clean/restore/commit/push | **None** |
| Auth dirty WT files | Preserved as-is |

---

## 12. 최종 상태

**COMPLETE**

Rationale: Auth conflict is Probe-evolved membership vs Ops tip/scripts; Probe model already satisfies Claims-based Pro/Operator separation and keeps temporary email override **off** the serving path. No selective merge was justified; Ops claim tooling remains rejected and unrun.

### Residual risks

1. `temporaryOwnerPro.js` still exists — accidental future re-wire would restore email bypass (tests guard handlers today).  
2. Ops claim script remains on Ops worktree — must never be run without explicit approval.  
3. Production host verify-UI gate relies on hostname allowlist — unchanged.

No commit / push / deploy.

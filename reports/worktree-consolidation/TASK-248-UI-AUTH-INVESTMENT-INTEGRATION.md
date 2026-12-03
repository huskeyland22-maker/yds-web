# Task 248 — UI Navigation · Auth · Investment 통합 정비

**Verdict: PARTIAL** — 세 영역의 연결 의존성을 확인한 뒤 안전한 수정·회귀 검증까지 완료. Claims/DB/CORE/Auth product 로직 변경과 기존 dirty 대량 묶음 커밋은 보류. **커밋·Push·Deploy 없음.**

Generated: 2026-12-01 (UTC+9 session)

---

## 1. 작업 전 환경 및 HEAD

| Item | Value |
|---|---|
| Worktree | `yds-web-wt-credit-cycle-probe` |
| Branch | `feature/credit-cycle-probe` |
| HEAD (start=end) | `374b93eddaeccad92e7ca2fda63aed4da4d05a21` |
| Ahead | **7** (`origin/feature/credit-cycle-probe`) |
| Vite | `vite-project` |
| Canonical URL | `http://127.0.0.1:5199/` → **200** (PID 40632) |
| Legacy 5173 | Listen PID 38132 → **200** (종료하지 않음) |
| Pre-existing dirty | 보존 (reset/clean/checkout 없음) |

환경 불일치 없음 → 작업 진행.

---

## 2. UI Navigation 분석 결과

### 연결 상태 (Task 245 Commit D 이후)

| Consumer | MarketShellNav | MarketShellDockActions | SidebarAccountPanel |
|---|---|---|---|
| `AppSidebar.jsx` | ✅ primary scroll | ✅ dock | ✅ dock |
| `MobileDrawer.jsx` | ✅ scroll + `onNavigate` | ✅ dock + `onNavigate` | ✅ dock |
| `main.jsx` | CSS `yds-shell-nav-unified.css` imported | — | — |

- `SHELL_NAV_MAIN` 7메뉴 + `SHELL_NAV_DOCK` PRO/settings 유지.
- Dock PRO/settings는 결제 path가 아니라 `onOpenAccountSettings`로 계정 패널 연결 (가짜 checkout 없음).
- Desktop/Mobile 입력 버튼 라벨 불일치(`AI 리포트 입력` vs `AI 지표 입력`) → **통일 수정**.
- 접근성: `aria-label`/`aria-current`/`role=list` 유지. 반응형: sidebar `lg:flex`, drawer `lg:hidden`.

### 수정

- `MobileDrawer.jsx`: DockActions `inputLabel`을 Desktop과 동일하게 **「AI 리포트 입력」**으로 정렬.
- `MarketShellNav.wiring.test.js` (신규): 소비자 import·Dock 배선·라벨 일치·checkout 경로 부재 스모크.

---

## 3. Auth 분석 결과

### 흐름

1. `App.jsx` — `onAuthStateChanged` + `settleGoogleRedirectSignIn(auth).finally(…)`  
   - `redirectSettled` 전에는 listener publish 보류 → restore wipe 방지.  
   - settle 후 `publish(auth.currentUser)`.
2. `setUser(null)`는 **logout 경로**에서만 (로그인 중 임의 wipe 없음).
3. Membership: `useMembership()` → `detailAccess`를 App/`appDataStore`에 mirror (loading 중 fail-closed).
4. UI 표시: `SidebarAccountPanel`이 `membershipVerifyDisplayModel`로 OPERATOR/INTERNAL/PRO/FREE 배지 — **표시 ≠ 서버 권한**.
5. 서버: `requireProMembership` / `meMembershipHandler` — verified claims + ledger.  
   - `temporary owner pro` 모듈은 **handlers에 미배선** (테스트로 문서화, 제거/확대 안 함).
6. Claims/운영 계정 변경: **수행하지 않음**.

### 수정

- `App.googleAuthSignIn.test.mjs`: HEAD App의 `.finally` / `redirectSettled` / `publish` 계약에 맞게 obsolete `.then((user)=>)` 단언 교체 (+ `createGoogleAuthProvider`/`loginInFlightRef`/`select_account` 회귀).
- Auth **product 코드(`App.jsx` 등)는 T248에서 추가 변경하지 않음** — 기존 dirty Auth 묶음과 충돌 회피.

---

## 4. Investment 분석 결과

### 계약

- `portfolioInvestmentAdapter.js` (C-narrow 반영분) + 형제 adapters + `investmentAdapters.test.js`.
- Production `fetchPortfolioQuotes`는 **`quoteMap`을 `lot.id`로 키잉**.
- V5는 quote 없을 때 `currentPrice: null` (원가 fallback은 marketValue에만; 가격 발명 아님).

### 발견된 버그 (C-narrow 잔여)

Adapter가 ticker 키 존재를 요구해, lot.id 기반 실전 quoteMap에서 **가격이 있어도 `price_missing: true`**로 떨어지는 계약 불일치.

### 수정

- `portfolioInvestmentAdapter.js`: `hasPrice = currentPrice != null && currentPrice > 0`  
  - lot.id 키 허용.  
  - 0/비양수는 missing 유지 (0원 가장 방지).
- `investmentAdapters.test.js`: lot.id 가격 정상 반영 + price=0 → null 회귀 추가.

`PortfolioInvestmentPanel`의 `fmt`는 이미 null → `—` 처리. 계산식 자체(FIFO/실현손익)는 V5에 위임·변경 없음.

---

## 5. 세 영역 공통 의존성

```
App.jsx
  ├─ Auth settle → user
  ├─ useMembership → detailAccess / SidebarAccountPanel badges
  ├─ AppSidebar / MobileDrawer
  │    ├─ MarketShellNav (ydsShellNavConfig)
  │    ├─ MarketShellDockActions → account settings (Auth/Membership UI)
  │    └─ SidebarAccountPanel (MembershipContext)
  └─ Investment panels (별도 데이터 경로; 메뉴「내 투자」=/portfolio)
```

- 공유 수정 시 영향: `App.jsx`·Membership·shell CSS는 Auth↔UI에 동시 영향 → **T248에서는 shell 라벨·wiring test만 터치**, Membership/App product dirty는 보류.
- Investment adapter는 UI nav/Auth와 런타임 결합 약함. 공유는 테스트 러너/빌드 메타뿐.
- 기존 실패 vs 신규: Auth 테스트 실패는 **obsolete assertion(기존)**; Investment lot.id 누락은 **C-narrow 잔여 버그(기존)** → 이번 수정으로 해소.

---

## 6. 실제 수정한 파일과 변경 이유

| File | Why |
|---|---|
| `vite-project/src/App.googleAuthSignIn.test.mjs` | App redirect settle 계약과 테스트 정합 |
| `vite-project/src/components/layout/MobileDrawer.jsx` | Desktop/Mobile Dock 입력 라벨 통일 |
| `vite-project/src/investment/portfolioInvestmentAdapter.js` | lot.id quote 계약 수정 · 0원 가장 방지 유지 |
| `vite-project/src/investment/investmentAdapters.test.js` | priced / zero-price 회귀 |
| `vite-project/src/components/layout/MarketShellNav.wiring.test.js` | Nav·Dock 소비자 배선 스모크 (신규) |
| `reports/worktree-consolidation/_task248_patch_auth_test.mjs` | CRLF Auth 테스트 패치 헬퍼 (신규) |
| `reports/worktree-consolidation/TASK-248-UI-AUTH-INVESTMENT-INTEGRATION.md` | 본 보고서 (신규) |

**부수 효과 (빌드):** `vite-project/public/build-version.json`, `client-env-manifest.json` — `npm run build`로 갱신. 제품 로직 의도 변경 아님.

---

## 7. 보류한 항목과 보류 사유

| Item | Reason |
|---|---|
| Firebase Claims / 운영 권한 변경 | 절대 보호 |
| temporaryOwnerPro 제거/배선 | 정책상 무단 제거·권한 확대 금지; 현재 미사용 문서화만 |
| Auth/Membership dirty 제품 파일 일괄 정리 | 기존 사용자 dirty·T246 AUTH-DEPENDENCY-BLOCKED 경계 |
| Staging/Production DB 쓰기 | 금지 |
| CORE tip engine 커밋/엄격 승격 | Group C PRESERVE |
| 전체 dirty(~350 porcelain) 커밋 | 사용자 승인·경계 커밋 대기 |
| Commit / Push / Deploy | Task 명시 금지 |

---

## 8. 테스트 및 빌드 결과

| Suite | Result |
|---|---|
| `node --test vite-project/src/App.googleAuthSignIn.test.mjs` | **12 pass** |
| `npx vitest run` investment + shell nav + wiring + membership + requireProMembership | **5 files / 30 pass** |
| `node --test scripts/me-membership-dispatch.test.mjs scripts/operator-detail-access.test.mjs` | **27 pass** |
| `npm run build` (vite-project) | **OK** (API verify + vite build + PWA) |
| Lint/tsc 전용 명령 | 프로젝트에 필수 gate 아님; eslint 전량은 미실행 |

---

## 9. CORE SHA 검증 결과

| Check | Result |
|---|---|
| Live `src/yds-credit-cycle-engine/**` | **114** |
| PRE-3 bak | **114** |
| SHA-256 match | **114 / 114** |
| mismatch / missing | **0** |
| PANIC 입력 정책 (nav copy) | VIX · CNN Fear & Greed · Put/Call only; HY/BBB 분리 문구 유지 |
| T248에서 CORE 파일 수정 | **없음** |

---

## 10. 기존 dirty 파일 보존 여부

- **보존됨.** `git reset` / `clean` / `checkout` / 강제 덮어쓰기 없음.
- 기존 Auth·Credit-cycle·Ops dirty 및 untracked CORE tip 유지.
- T248은 위 §6 파일만 의도적으로 추가/변경.

---

## 11. 커밋 가능한 변경 그룹과 정확한 파일 목록

> Staging/Commit은 **아직 하지 않음**. 아래는 후보만.

### Candidate G1 — Investment lot.id mark-to-market fix (권장 1순위)

- `vite-project/src/investment/portfolioInvestmentAdapter.js`
- `vite-project/src/investment/investmentAdapters.test.js`  
  _(형제 untracked adapters가 working tree에 있어야 공유 테스트 import 성공 — 이미 디스크에 존재; C-narrow 시 sibling은 커밋됐을 수 있음. 커밋 전 `git status`로 sibling tracked 여부 재확인.)_

### Candidate G2 — Auth redirect-settle test alignment

- `vite-project/src/App.googleAuthSignIn.test.mjs`

### Candidate G3 — UI Nav dock label + wiring smoke

- `vite-project/src/components/layout/MobileDrawer.jsx`  
  ⚠️ 이 파일은 HEAD 대비 DockActions 통합 등 **기존 dirty가 포함**. G3만 분리하려면 패치 단위 스테이징 필요.  
- `vite-project/src/components/layout/MarketShellNav.wiring.test.js`

### Candidate G4 — Task 248 report / helpers (docs only)

- `reports/worktree-consolidation/TASK-248-UI-AUTH-INVESTMENT-INTEGRATION.md`
- `reports/worktree-consolidation/_task248_patch_auth_test.mjs` (optional)

### 제외 권고

- `build-version.json` / `client-env-manifest.json` — 빌드 부산물; 배포 커밋 관례에 맞춰 별도 판단.
- Auth/Membership 제품 dirty 전체, CORE engine, credit-cycle Ops, `.cache/`

### 권장 커밋 순서

1. **G1** (독립 버그픽스, 회귀 테스트 포함)  
2. **G2** (Auth 테스트만; App.jsx 제품 변경 없음)  
3. **G3** (UI; MobileDrawer는 기존 dirty와 분리 스테이징 검토 후)  
4. **G4** (문서)

의존성: G1⊥G2⊥G3 런타임 독립. G3 wiring test는 G3 라벨 전제. G4는 메타만.

---

## 12. 다음 단계에서 필요한 작업

1. 사용자 검토 후 G1→G2→G3 경계 커밋 승인.
2. MobileDrawer/AppSidebar/SidebarAccount/CSS dirty를 Task 245 D 잔여 UI 묶음으로 별도 경계 커밋할지 결정.
3. Auth/Membership 제품 dirty는 Claims 변경 없이 별도 Task로 통합 커밋 설계.
4. Investment sibling adapters·panels untracked가 남아 있으면 G1과 함께 tracked 여부 확인.
5. 브라우저 스모크: `:5199` Desktop/Mobile 메뉴 · 로그인 배지 · `/portfolio` 가격 missing 표시.

---

## Final checklist

| Gate | Status |
|---|---|
| HEAD unchanged | `374b93ed` |
| No commit/push/deploy | ✅ |
| CORE 114/114 | ✅ |
| PANIC 3-metric policy | ✅ |
| Servers left running | ✅ 5199 / 5173 |
| Dirty preserved | ✅ |
| Safe fixes + tests | ✅ |
| Remaining product Auth/UI dirty | deferred → **PARTIAL** |

# G5-A — App.jsx Auth hunk boundary (NOT auto-staged)

Working `App.jsx` mixes **Auth helpers** with **route page swaps**.
Commit Auth only via partial staging (`git add -p` / cached patch).

## Include (Auth)

- `createGoogleAuthProvider()` + `prompt: "select_account"`
- `loginInFlightRef` + login `finally` clear
- login paths using `createGoogleAuthProvider()` instead of raw `GoogleAuthProvider()`
- logout comment + explicit `setUser(null)` after `signOut` (listener remains SoT)

## Exclude (routing / pages — HOLD)

- imports: `BuyStrategyPage`, `ResearchValidationPage`, `AiInsightPage`
- removal of direct `DailyBottomBuyPage` / `EquityDailyBottomBuyPage` imports
- `/buy-strategy`, `/strategy-validation`, `/ai-insight`, `/daily-bottom-buy`, `/equity-daily-bottom-buy` route element swaps

## Paired test file

After Auth hunks are present in the tree under test:

- `vite-project/src/App.googleAuthSignIn.test.mjs` (A + restored B/C)

B/C restore source: `reports/worktree-consolidation/g2-narrow/G2-BC-PENDING-PRESERVE.md`

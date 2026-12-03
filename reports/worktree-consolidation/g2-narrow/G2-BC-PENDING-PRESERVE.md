# G2 B/C Auth Test Preserve (NOT for commit)

Preserved from Task 251 isolation. Restore these into
`vite-project/src/App.googleAuthSignIn.test.mjs` only after the matching
`App.jsx` auth helpers (`createGoogleAuthProvider`, `loginInFlightRef`,
`select_account`) are committed.

Full pre-isolation file:
`reports/worktree-consolidation/g2-narrow/App.googleAuthSignIn.test.FULL-BACKUP.mjs`

## B — pending asserts (inside desktop login test)

```js
  assert.match(login, /createGoogleAuthProvider\(\)/)
  assert.match(login, /loginInFlightRef/)
```

Insert after:
`assert.match(login, /markFirebaseRedirectSettling\(\)/)`
and before the `doesNotMatch` cancelled-popup / popup-closed checks.

## C — pending new test

```js
test("Google provider forces account chooser via select_account", () => {
  const helper = extractFunction("createGoogleAuthProvider")
  assert.match(helper, /setCustomParameters/)
  assert.match(helper, /prompt:\s*"select_account"/)
  assert.match(source, /const logout = async \(\) => \{[\s\S]*await signOut\(auth\)/)
})
```

Place after the desktop login popup-blocked test and before
`non-blocked popup errors do not use the redirect fallback gate alone`.

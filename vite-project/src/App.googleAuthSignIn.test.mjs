import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const appPath = fileURLToPath(new URL("./App.jsx", import.meta.url))
const source = readFileSync(appPath, "utf8")

function extractFunction(name) {
  const asyncStart = source.indexOf(`async function ${name}(`)
  const start = source.indexOf(`function ${name}(`)
  const at = asyncStart >= 0 ? asyncStart : start
  assert.ok(at >= 0, `missing ${name}`)
  let depth = 0
  for (let i = source.indexOf("{", at); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1
    else if (source[i] === "}") {
      depth -= 1
      if (depth === 0) return source.slice(at, i + 1)
    }
  }
  throw new Error(`unbalanced ${name}`)
}

const shouldUseGoogleRedirectSignIn = new Function(
  `return (${extractFunction("shouldUseGoogleRedirectSignIn")})`,
)()
const settleGoogleRedirectSignIn = new Function(
  `return (${extractFunction("settleGoogleRedirectSignIn")})`,
)()
const shouldSkipResumeReloadForAuthRedirect = new Function(
  `return (${extractFunction("shouldSkipResumeReloadForAuthRedirect")})`,
)()
const isGooglePopupBlockedError = new Function(
  `return (${extractFunction("isGooglePopupBlockedError")})`,
)()
const readFirebaseAuthErrorCode = new Function(
  `return (${extractFunction("readFirebaseAuthErrorCode")})`,
)()
const markFirebaseRedirectSettling = new Function(
  `return (${extractFunction("markFirebaseRedirectSettling")})`,
)()
const googleLoginFailureAlertMessage = new Function(
  `return (${extractFunction("googleLoginFailureAlertMessage")})`,
)()

function memoryStorage(entries) {
  const map = new Map(Object.entries(entries))
  return {
    get length() {
      return map.size
    },
    key(index) {
      return [...map.keys()][index] ?? null
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null
    },
  }
}

function browser(userAgent, extra = {}) {
  return {
    navigator: {
      userAgent,
      standalone: extra.standalone === true,
      platform: extra.platform ?? "Win32",
      maxTouchPoints: extra.maxTouchPoints ?? 0,
    },
    matchMedia: (query) => ({ matches: extra.standaloneQuery === query }),
  }
}

test("desktop browser keeps popup sign-in", () => {
  const desktop = browser(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  )
  assert.equal(shouldUseGoogleRedirectSignIn(desktop), false)
})

test("mobile Safari, Chrome, and standalone PWA use redirect", () => {
  const iphone = browser(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  )
  const android = browser(
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36",
  )
  const installed = browser(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    { standaloneQuery: "(display-mode: standalone)" },
  )
  const iosHome = browser(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
    { standalone: true },
  )
  assert.equal(shouldUseGoogleRedirectSignIn(iphone), true)
  assert.equal(shouldUseGoogleRedirectSignIn(android), true)
  assert.equal(shouldUseGoogleRedirectSignIn(installed), true)
  assert.equal(shouldUseGoogleRedirectSignIn(iosHome), true)
})

test("redirect success returns the user and does not alert", async () => {
  const user = { uid: "google-user" }
  const alerts = []
  const previous = globalThis.alert
  globalThis.alert = (message) => alerts.push(message)
  try {
    const settled = await settleGoogleRedirectSignIn({ app: "auth" }, async () => ({ user }))
    assert.deepEqual(settled, user)
    assert.deepEqual(alerts, [])
  } finally {
    globalThis.alert = previous
  }
})

test("redirect failure is logged without the login alert", async () => {
  const alerts = []
  const errors = []
  const previousAlert = globalThis.alert
  const previousError = console.error
  globalThis.alert = (message) => alerts.push(message)
  console.error = (...args) => errors.push(args)
  try {
    const settled = await settleGoogleRedirectSignIn({ app: "auth" }, async () => {
      const err = new Error("redirect failed")
      err.code = "auth/redirect-cancelled-by-user"
      throw err
    })
    assert.equal(settled, null)
    assert.deepEqual(alerts, [])
    assert.equal(errors.length, 1)
    assert.equal(errors[0][1], "auth/redirect-cancelled-by-user")
  } finally {
    globalThis.alert = previousAlert
    console.error = previousError
  }
})

test("only auth/popup-blocked is treated as popup-blocked fallback", () => {
  assert.equal(isGooglePopupBlockedError({ code: "auth/popup-blocked" }), true)
  assert.equal(isGooglePopupBlockedError({ code: "auth/cancelled-popup-request" }), false)
  assert.equal(isGooglePopupBlockedError({ code: "auth/popup-closed-by-user" }), false)
  assert.equal(isGooglePopupBlockedError({ code: "auth/unauthorized-domain" }), false)
  assert.equal(isGooglePopupBlockedError(null), false)
  assert.equal(readFirebaseAuthErrorCode({ code: "auth/popup-blocked" }), "auth/popup-blocked")
  assert.equal(readFirebaseAuthErrorCode({}), "")
  assert.equal(googleLoginFailureAlertMessage("auth/popup-blocked"), "로그인에 실패했습니다 (auth/popup-blocked)")
  assert.equal(googleLoginFailureAlertMessage(""), "로그인에 실패했습니다")
})

test("markFirebaseRedirectSettling reuses the existing settling key", () => {
  const writes = []
  markFirebaseRedirectSettling({
    setItem(key, value) {
      writes.push([key, value])
    },
  })
  assert.deepEqual(writes, [["yds.firebaseRedirectSettling", "1"]])
})

test("login branches popup and redirect without changing the auth listener", () => {
  const loginStart = source.indexOf("const login = async () => {")
  const logoutStart = source.indexOf("const logout = async () => {")
  const login = source.slice(loginStart, logoutStart)
  assert.match(login, /if \(shouldUseGoogleRedirectSignIn\(\)\)/)
  assert.match(login, /signInWithRedirect\(auth, provider\)/)
  assert.match(login, /signInWithPopup\(auth, provider\)/)
  assert.match(login, /googleLoginFailureAlertMessage\(/)
  assert.match(source, /signInWithPopup\(auth, provider\)/)
  // Redirect settlement must not wipe an in-flight Firebase restore: settle first,
  // then flip redirectSettled and publish auth.currentUser (listener remains SoT).
  assert.match(source, /void settleGoogleRedirectSignIn\(auth\)\.finally\(\(\) => \{/)
  assert.match(source, /redirectSettled = true/)
  assert.match(source, /publish\(auth\.currentUser\)/)
  assert.match(source, /onAuthStateChanged\(auth, \(nextUser\) =>/)
  assert.match(source, /if \(!redirectSettled\) return/)
  const reload = extractFunction("forceResumeReloadWithCooldown")
  assert.match(reload, /shouldSkipResumeReloadForAuthRedirect\(window\.sessionStorage\)/)
  assert.match(reload, /window\.location\.reload\(\)/)
})

test("desktop login keeps popup first and falls back to redirect only on popup-blocked", () => {
  const loginStart = source.indexOf("const login = async () => {")
  const logoutStart = source.indexOf("const logout = async () => {")
  const login = source.slice(loginStart, logoutStart)
  const popupAt = login.indexOf("signInWithPopup(auth, provider)")
  const fallbackGateAt = login.indexOf("isGooglePopupBlockedError(err)")
  const fallbackRedirectAt = login.indexOf("signInWithRedirect(auth, provider)", fallbackGateAt)
  assert.ok(popupAt >= 0, "desktop path still uses signInWithPopup")
  assert.ok(fallbackGateAt > popupAt, "popup-blocked check comes after popup")
  assert.ok(fallbackRedirectAt > fallbackGateAt, "redirect fallback is gated by popup-blocked")
  assert.match(login, /isGooglePopupBlockedError\(err\)/)
  assert.match(login, /markFirebaseRedirectSettling\(\)/)
  assert.match(login, /createGoogleAuthProvider\(\)/)
  assert.match(login, /loginInFlightRef/)
  assert.doesNotMatch(login, /auth\/cancelled-popup-request/)
  assert.doesNotMatch(login, /auth\/popup-closed-by-user/)
})

test("Google provider forces account chooser via select_account", () => {
  const helper = extractFunction("createGoogleAuthProvider")
  assert.match(helper, /setCustomParameters/)
  assert.match(helper, /prompt:\s*"select_account"/)
  assert.match(source, /const logout = async \(\) => \{[\s\S]*await signOut\(auth\)/)
})

test("non-blocked popup errors do not use the redirect fallback gate alone", () => {
  assert.equal(isGooglePopupBlockedError({ code: "auth/cancelled-popup-request" }), false)
  assert.equal(isGooglePopupBlockedError({ code: "auth/popup-closed-by-user" }), false)
  const loginStart = source.indexOf("const login = async () => {")
  const logoutStart = source.indexOf("const logout = async () => {")
  const login = source.slice(loginStart, logoutStart)
  assert.match(login, /if \(isGooglePopupBlockedError\(err\)\) \{/)
  assert.match(login, /window\.alert\(googleLoginFailureAlertMessage\(code\)\)/)
})

test("iOS resume reload waits while a Firebase redirect is pending", () => {
  assert.equal(
    shouldSkipResumeReloadForAuthRedirect(memoryStorage({ "yds.firebaseRedirectSettling": "1" })),
    true,
  )
  assert.equal(
    shouldSkipResumeReloadForAuthRedirect(
      memoryStorage({ "firebase:pendingRedirect:key:app": "true" }),
    ),
    true,
  )
  assert.equal(
    shouldSkipResumeReloadForAuthRedirect(memoryStorage({ "yds-pwa-resume-reload-at": "1" })),
    false,
  )
})

test("production auth helper stays on the YDS origin and proxies the Firebase project handler", () => {
  const firebaseSource = readFileSync(new URL("./firebase.js", import.meta.url), "utf8")
  const vercelSource = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "..", "..", "vercel.json"),
    "utf8",
  )
  assert.match(firebaseSource, /PRODUCTION_APP_HOST = "yds-web-kappa.vercel.app"/)
  assert.match(firebaseSource, /PROJECT_AUTH_DOMAIN = "yds-web-fec1e.firebaseapp.com"/)
  assert.match(firebaseSource, /firebase:pendingRedirect:/)
  assert.match(
    vercelSource,
    /"source": "\/__\/auth\/:path\*", "destination": "https:\/\/yds-web-fec1e.firebaseapp.com\/__\/auth\/:path\*"/,
  )
  assert.match(
    vercelSource,
    /"source": "\/__\/firebase\/:path\*", "destination": "https:\/\/yds-web-fec1e.firebaseapp.com\/__\/firebase\/:path\*"/,
  )
})

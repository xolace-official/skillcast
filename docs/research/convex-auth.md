# Convex Auth v2: Expo dev build, GitHub OAuth, and CLI device-code login

Research for issue #5 (map #1). Researched 2026-12-14.

## Short answer

- **"Convex Auth v2" is real and is the current stable line.** `@convex-dev/auth@2.1.0` (`latest`, published 2026-11-19; 2.0.0 shipped 2026-11-12). v1 lives on as `0.0.x` (`v1-latest` = `0.0.100`) with security fixes only. v2 is a rewrite built on Convex components, and the deployment now signs the JWTs itself (`ctx.auth.signJwt`). It needs `convex >= 1.48.0`. This repo has `convex@1.51.2` (catalog `^1.51.1`), so that's fine.
- **Expo + `expo-secure-store` works.** `ConvexAuthProvider` takes a `storage` prop (`getItem`/`setItem`/`removeItem`, sync or async). Its own JSDoc gives an `expo-secure-store` example, and storage keys are sanitized for SecureStore.
- **GitHub OAuth on mobile is not supported out of the box in v2.** The OAuth `redirectTo` has to be `http(s)` on an allowed origin. Custom schemes like `skillcast://` are rejected ("not supported yet"), and the hook docs say "React Native isn't supported yet". Upstream issue convex/convex-auth#989 is open. There is a workable bridge: send the callback to an `https` route on `apps/web` that 302s to `skillcast://…`. It is secure because the code can only be redeemed with the `state` that stays on the device. See below.
- **No device-authorization flow is built in.** It is buildable in about 4 mutations plus 1 table. The approved poll mints a normal Convex Auth session through the core component's `_internal_dangerous_signIn`. The CLI gets an access JWT for `ConvexHttpClient.setAuth` and a rotating refresh token for the app's `refreshSession` mutation. No HTTP actions are needed. The catch: that entry point is off-label (named "dangerous", and the public custom-method API is `@internal`).
- **Verdict:** Convex Auth v2 is **usable** for the beta. Two pieces of glue code are ours to own: the native OAuth bounce and the device flow. Better Auth (Convex component + `deviceAuthorization` plugin + `@better-auth/expo`) is the strongest alternative, because both pieces are first-party there. In exchange it needs a "local install" component and more moving parts.

## 1. What v2 is, and versions

| Package | Version (npm, 2026-12-14) | Notes |
|---|---|---|
| `@convex-dev/auth` | 2.1.0 `latest`; `v1-latest` 0.0.100 | peers: `convex ^1.48.0`, `react ^18 \|\| ^19`, optional `next ^16` |
| `convex` (this repo) | 1.51.2 installed | meets the peer |
| `next` (`apps/web`) | ^16.4.6 | meets the optional peer |

- The README says v1 "is no longer the recommended auth solution, but it will be receiving security updates for the time being" ([README](https://github.com/convex/convex-auth/blob/main/README.md)).
- From the 2.0.0 CHANGELOG: "The deployment now issues the JWTs, so remove the `JWT_PRIVATE_KEY` and `JWKS` environment variables." Sessions are stateful: the JWT `sub` is the session id, and `getAuthUserId` resolves the user through the session. Revoking a session takes effect immediately. The `npx @convex-dev/auth` CLI and "the API for custom OAuth providers are no longer exported" ([CHANGELOG](https://github.com/convex/convex-auth/blob/main/CHANGELOG.md)).
- v2 methods: username+password, email+password, magic link, username+passkey, OAuth (Google, Apple, GitHub, Discord) ([README](https://github.com/convex/convex-auth/blob/main/README.md)).
- `convexAuthProvider()` in `convex/auth.config.ts` is a `customJwt` provider. Issuer `${CONVEX_CLOUD_URL}/components/auth`, JWKS `${CONVEX_CLOUD_URL}/.well-known/jwks.json`, `aud` `convex-auth`, ES256. The core must be mounted as `auth` (`src/server/authProvider.ts` in the 2.1.0 tarball).
- Docs source: `packages/docs` in the repo, served at https://auth-v2.previews.convex.dev (`docusaurus.config.ts`). The docs have no React Native page.

## 2. React Native / Expo with `expo-secure-store`

From `src/react/index.tsx` (2.1.0):

```ts
// ConvexAuthProvider props: client, api, storage?, storageNamespace?, ambientSignIns?
import * as SecureStore from "expo-secure-store";
const secureStorage = {
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
};
```

- The `TokenStorage` methods "may be synchronous or return a promise, so async stores (e.g. React Native secure storage) work" (`src/browser/storage.ts`).
- Without `storage`, RN falls back to in-memory storage and logs a warning: the user is logged out on every app restart.
- Keys are `__convexAuthJWT_<ns>` and `__convexAuthRefreshToken_<ns>`. The namespace is stripped to `[A-Za-z0-9]` "for React Native compatibility".
- Refresh and sign-out go over a separate `ConvexHttpClient`, so they don't depend on the websocket.
- Lifetimes (`src/lib/ttl.ts`, `src/server/setup.ts`): access token **60 s** by default, configurable up to **1 h**, because `ctx.auth.signJwt` caps tokens at 1 h. Session max lifetime is **30 d** by default. Refresh inactivity timeout defaults to the max lifetime. Refresh tokens rotate, with reuse detection.
  - Mobile cost: on most cold starts the stored access token has expired, so the client makes one HTTPS refresh before the socket authenticates (open upstream issue convex/convex-auth#922). This is acceptable for the beta.

## 3. GitHub OAuth redirect in a dev build

### How v2 OAuth works

- The Convex deployment is the OAuth client. The GitHub OAuth app's callback is `https://<deployment>.convex.site/oauth/github/callback`. Env vars: `AUTH_GITHUB_CLIENT_ID`, `AUTH_GITHUB_CLIENT_SECRET`, and `SITE_URL` (the origin the flow returns to) ([oauth.mdx](https://github.com/convex/convex-auth/blob/main/packages/docs/docs/methods/oauth.mdx)).
- The provider uses PKCE (S256) (`src/lib/oauth/authorize.ts`).
- When the flow finishes, Convex redirects to `redirectTo?convexAuthCode=<code>`. The client then redeems with `completeSignInWithGithub({ code, state })`, where `state` is the value it saved before leaving (`src/methods/oauth/client.ts`).
- Because GitHub only talks to Convex, **one GitHub OAuth app per Convex deployment serves web and mobile alike**. Expo's warning that GitHub "only allows one redirect URI per app" therefore doesn't force a separate mobile GitHub app.

### The blocker

- `setupGithub({ allowedRedirectOrigins })` rejects anything that isn't a bare `http(s)` origin: "custom schemes like "myapp://" are not supported yet" (`src/lib/oauth/redemption.ts`).
- `startSignIn` checks `redirectTo.origin` against that list (`src/lib/oauth/authorize.ts`).
- The `useOauthSignIn` JSDoc says "React Native isn't supported yet. It gets the `redirect` URL back to open in an in-app browser, but `options.redirectTo` is required there and can only be an http or https URL." On RN, `signIn()` returns `{ status: "redirect", redirect }` and doesn't navigate. The app is expected to open the URL itself and then call `signIn(refs, { code })` (`src/methods/oauth/client.ts`, `react.ts`).
- Expo's `WebBrowser.openAuthSessionAsync(url, redirectUrl)` returns control only when the browser hits `redirectUrl`. On iOS that "has to use the protocol provided as the scheme in app.json". HTTPS callbacks need `preferUniversalLinks` plus Associated Domains (iOS 17.4+) ([Expo WebBrowser](https://docs.expo.dev/versions/latest/sdk/webbrowser/)).
- Expo Go can't do OAuth. Dev builds "support OAuth redirects back to your app after login in a manner that works just like it would in production" ([Expo auth guide](https://docs.expo.dev/guides/authentication/)). `apps/native/app.json` already sets `"scheme": "skillcast"` and `expo-web-browser` / `expo-linking` are installed.
- Upstream tracking: convex/convex-auth#989, "v2: OAuth on React Native / Expo: support custom-scheme redirectTo". It is open, and the maintainer has redirected votes to Ship.

### Workaround: an https bounce route on `apps/web` (recommended)

1. Native calls the GitHub `signIn` with `redirectTo: "https://<web-origin>/auth/native-callback"`. The web origin is already in `allowedRedirectOrigins` because the web app uses it. It gets back `redirect` and `state`, and `state` is stored in SecureStore by the oauth ambient sign-in.
2. Native runs `WebBrowser.openAuthSessionAsync(redirect, "skillcast://auth")`.
3. GitHub sends the user to Convex, and Convex 302s to `https://<web-origin>/auth/native-callback?convexAuthCode=…`.
4. A **Next.js route handler** (`route.ts`, not a page, so no client JS runs) 302s to a fixed `skillcast://auth?convexAuthCode=…`, or passes on `convexAuthError`.
   - It must not be a page under the web `ConvexAuthProvider`. That provider's ambient `oauth()` strips `convexAuthCode` from the URL on load.
5. The auth session closes with that URL. Native reads `convexAuthCode` and calls `signIn(refs, { code })`. The session is persisted to SecureStore.

Why this is safe:

- The redeem mutation needs both the one-time code and the `state` that never left the device. So a code intercepted by another app claiming `skillcast://`, or read from the bounce URL, is useless.
- The bounce target is hard-coded, so the route is not an open redirect.

Fallback options:

- Universal links / App Links: needs Associated Domains and an AASA file on the web domain.
- Stay on v1 `0.0.x`, which handled custom schemes. v1 is not recommended.

## 4. Is there a built-in device-authorization flow?

**No.** Nothing in `@convex-dev/auth@2.1.0` implements device codes. The source tree has no device method, and the methods are listed in §1.

- The public API for custom sign-in methods is also not available. `AuthCore.bindMethod` (which hands a method `ctx.convexAuth.completeSignIn`) is marked `@internal`, "Not public until the API for custom methods is stable". It is stripped from the published `.d.ts`; it appears only under the `convex-auth-internal-types` export condition.
- The `custom.mdx` docs page is unlisted and says "work in progress".
- A community comment on convex/convex-auth#900 describes exactly our "device sign-in handoff" and names the same gap.

## 5. The leanest device flow on Convex Auth v2

The principle is to reuse Convex Auth's own sessions, so the CLI token works with `getAuthUserId`, refresh, revocation, and the 100-session cap with no other auth path.

### Table (app schema)

```ts
deviceCodes: defineTable({
  deviceCodeHash: v.string(),   // sha256(deviceCode); raw code only ever lives in the CLI
  userCode: v.string(),         // e.g. "WDJB-MJHT", unambiguous alphabet
  status: v.union(v.literal("pending"), v.literal("approved"), v.literal("denied")),
  userId: v.optional(v.id("users")),
  expiresAt: v.number(),        // now + 10–15 min
  lastPolledAt: v.optional(v.number()),
}).index("by_deviceCodeHash", ["deviceCodeHash"]).index("by_userCode", ["userCode"]),
```

### Functions

All of these are plain Convex functions. The CLI calls them with `ConvexHttpClient`, so no HTTP actions are needed. Add HTTP actions only if you want RFC 8628-shaped endpoints for third parties.

| Function | Auth | Does |
|---|---|---|
| `deviceAuth.start` (mutation) | none | Generates a 32-byte `deviceCode` and a `userCode`. Stores the hash and returns `{ deviceCode, userCode, verificationUri: SITE_URL + "/device", verificationUriComplete: …?code=, expiresIn, interval: 5 }`. Rate-limit it; `@convex-dev/rate-limiter` is already a dependency of convex-auth. |
| `deviceAuth.lookup` (query) | web user | Shows the pending request for `userCode` on `/device`, so the user can confirm what they're approving. |
| `deviceAuth.approve` / `deny` (mutation) | web user | `getAuthUserId(ctx)`, then sets `status` and `userId`. Minting nothing here keeps tokens out of the DB at rest. |
| `deviceAuth.poll` (mutation) | none (holds `deviceCode`) | Looks the row up by hash. Returns `authorization_pending` / `slow_down` / `expired_token` / `access_denied` as RFC 8628 §3.5 defines them. When approved, it mints the session, deletes the row, and returns the `TokenBundle`. |

Minting inside `poll` uses the core component's own entry point, the same one `completeSignIn` wraps (`src/server/setup.ts`, `src/component/public.ts`):

```ts
const tokens = await ctx.runMutation(components.auth.public._internal_dangerous_signIn, {
  claims: { method: "deviceCode", profile: {} },
  componentPath: "deviceCode",   // a label recorded on the session; any string works
  userId: row.userId,
  ...AUTH_TTL,                   // must equal the TTLs passed to setupConvexAuth; share one const
});
// tokens: { accessToken, refreshToken, refreshTokenExpiresAt, userId }
```

- The function trusts `userId`. It is only safe here because `userId` was set by an authenticated web user in `approve`, and the caller proves possession of the device code.
- Component functions can't be called by clients, only by app code.
- Pin `@convex-dev/auth` exactly. An `_internal_dangerous_` signature can change in a minor release.
- If you'd rather not call it directly, `bindMethod({ name: "deviceCode", createUser, … }).authMutation` gives the same thing through `ctx.convexAuth.completeSignIn`. It is still `@internal`, and `authenticatedBy` must be a mounted component reference.

### CLI side

```ts
const client = new ConvexHttpClient(CONVEX_URL);
client.setAuth(tokens.accessToken);              // setAuth(value: string)
// before calls, or when the token is within ~10 s of exp:
const r = await client.mutation(api.auth.refreshSession, { refreshToken });
if (r.kind === "rotated") persist(r.tokens); else /* "noSession" */ relogin();
```

- `ConvexHttpClient.setAuth` takes a static string (`convex/dist/esm-types/browser/http_client.d.ts`). The CLI refreshes the token itself.
  - `ConvexClient` from `convex/browser` takes an `AuthTokenFetcher` callback instead, if the CLI ever needs subscriptions.
- **Access token:** 60 s by default, 1 h maximum, and the setting is app-wide. A CLI command that runs longer than that must refresh mid-run.
- **Refresh token:** rotates on every use. "The presented refresh token stays valid until its successor is first used". A superseded token "revokes … its session for every holder" (`src/lib/types.ts`).
  - Concurrency: there is a 5 s grace window and at most 3 issued-but-unused tokens per session (`src/component/sessions.ts`). Parallel CLI processes should still serialize refreshes, with a lockfile, or reuse a cached access token until it is near expiry.
- **Lifetime:** `sessionMaxLifetimeSeconds` defaults to 30 d and applies app-wide. The CLI re-logs in at least monthly unless the app raises this for everyone (mobile included).
- **Storage:** OS keychain, or a `0600` config file the way `gh` does it.
- **Logout:** call `api.auth.signOut({ refreshToken })`.
- **Listing/revoking CLI sessions:** `listSessions` doesn't return `component`. Record `{ sessionId, userId, label, createdAt }` in a small app table at mint time if the web UI should list "CLI sessions". Revoke them with `components.auth.public.revokeSessions`.

### Alternative that stays on public APIs only

1. Mint the app's own JWT in a mutation with `ctx.auth.signJwt({ claims: { sub, aud: "skillcast-cli" }, expiresInSeconds })`. The issuer is `CONVEX_CLOUD_URL` for the app, and tokens last at most 1 h (`MutationAuth.signJwt` JSDoc in `convex@1.51.2` `server/authentication.d.ts`).
2. Add a second `customJwt` provider in `auth.config.ts`.
3. Keep your own hashed, rotating CLI refresh tokens.

Every authenticated function then needs a `getUserId(ctx)` wrapper that branches on `identity.issuer`, because `getAuthUserId` would not recognize these tokens. This is more code and duplicates what the core already does, so use it only if the internal entry point breaks.

## 6. Alternatives compared

| | Convex Auth v2 (2.1.0) | Better Auth + `@convex-dev/better-auth` (0.13.1, better-auth 1.7.30) | Clerk (`@clerk/expo` 4.18.8) + Convex |
|---|---|---|---|
| Expo + SecureStore | Yes, `storage` prop | Yes, `@better-auth/expo` `expoClient({ scheme, storage: SecureStore })` ([guide](https://labs.convex.dev/better-auth/framework-guides/expo)) | Yes, first-party SDK, peer `expo >=54 <59` |
| GitHub OAuth in a dev build | Needs the https bounce (or universal links) until #989 lands | First-party: `trustedOrigins: ["skillcast://"]`, callback on `.convex.site` | First-party |
| Device-code flow | Build it yourself (§5); mints via an internal entry point | Built-in `deviceAuthorization()` plugin: `/device/code`, `/device/token`, `/device/approve`; defaults 30 m / 5 s. `/device/token` returns a Better Auth **session token** ([docs](https://better-auth.com/docs/plugins/device-authorization)). The Convex plugin bundles `bearer` and serves `/convex/token`, so the CLI trades bearer session for Convex JWT. Not on Convex's supported-plugins list, and it adds a `deviceCode` table, so it needs a **local install** of the component ([supported plugins](https://labs.convex.dev/better-auth/supported-plugins)). The 0.13 adapter already handles the plugin's table-level unique index on `deviceCode`. | Device Authorization Grant is **beta**, enable it via support ([Clerk docs](https://clerk.com/docs/guides/configure/auth-strategies/oauth/device-authorization-grant)). It issues Clerk *OAuth-app* tokens, not the Clerk session JWT Convex's Clerk integration validates; mapping them into Convex is unverified. |
| Where it runs | Inside Convex, as components | Inside Convex (HTTP actions + component); more setup, and pre-1.0 component | External SaaS; paid beyond the free tier; vendor lock-in |
| Fit for skillcast | Official, simplest data model; two pieces of glue we own | Everything we need is first-party, at the cost of a heavier stack and a local install | Fine for mobile and web; CLI path is the least proven |

Recommendation:

- Stay with Convex Auth v2 for the beta, write the bounce route and the device flow (both small), and pin the version.
- Revisit if #989 or a public custom-method API (#900) ships, which would remove both workarounds. Also revisit if an upgrade breaks `_internal_dangerous_signIn`; Better Auth is then the fallback.

## Sources

- npm registry: `npm view @convex-dev/auth`, `@convex-dev/better-auth`, `better-auth`, `@better-auth/expo`, `@clerk/expo`, `convex` (2026-12-14).
- `@convex-dev/auth@2.1.0` tarball source: `src/react/index.tsx`, `src/browser/storage.ts`, `src/methods/oauth/{client,react}.ts`, `src/lib/oauth/{authorize,redemption,callback}.ts`, `src/lib/oauthParams.ts`, `src/server/{setup,authProvider,userId}.ts`, `src/component/{public,sessions}.ts`, `src/lib/{ttl,types}.ts`.
- https://github.com/convex/convex-auth (README, CHANGELOG, `packages/docs/docs/methods/oauth.mdx`, `custom.mdx`, `best-practices.mdx`); issues #989, #900, #922.
- `convex@1.51.2` types: `server/authentication.d.ts` (`signJwt`), `browser/http_client.d.ts` (`setAuth`), `browser/simple_client.d.ts`.
- Expo: https://docs.expo.dev/versions/latest/sdk/webbrowser/, https://docs.expo.dev/guides/authentication/
- Better Auth: https://labs.convex.dev/better-auth, /framework-guides/expo, /supported-plugins; https://better-auth.com/docs/plugins/device-authorization; `@convex-dev/better-auth@0.13.1` source (`src/plugins/convex/index.ts`, `src/client/adapter-utils.ts`).
- Clerk: https://clerk.com/docs/guides/configure/auth-strategies/oauth/device-authorization-grant, https://clerk.com/changelog/2026-09-08-device-authorization-grant
- RFC 8628: https://www.rfc-editor.org/rfc/rfc8628
- This repo: `pnpm-workspace.yaml` (catalog `convex: ^1.51.1`, resolved 1.51.2), `apps/native/app.json` (`scheme: "skillcast"`), `apps/native/package.json`.

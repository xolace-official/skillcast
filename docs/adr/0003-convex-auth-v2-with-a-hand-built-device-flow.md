# Convex Auth v2 with a hand-built device flow

Skillcast authenticates with Convex Auth v2 (`@convex-dev/auth`, pinned exactly to `2.1.0`), and we mean to keep it after the beta. It has no CLI device login and doesn't accept custom-scheme OAuth redirects, so we build both. Mobile GitHub sign-in goes through an https route on `apps/web` (`/auth/native-callback`, a Next.js route handler, not a page) that redirects to the fixed `skillcast://auth`. This is safe because the code can only be redeemed with the `state` that stays on the device. The CLI device login is one `deviceCodes` table plus `start`, `lookup`, `approve`/`deny` and `poll`. `poll` creates an ordinary Convex Auth session through the core component's internal `_internal_dangerous_signIn`, for the `userId` a signed-in web user approved on `/device`. So CLI tokens work with `getAuthUserId`, refresh, revocation and `signOut` like every other session. We chose this because it keeps auth inside Convex with one session model, and because the internal call survived upstream's largest internal refactor unchanged: convex/convex-auth#973 renamed the other `_internal_dangerous_*` functions, but not this one.

## Considered Options

- **Better Auth** (`better-auth` plus `@convex-dev/better-auth` and `@better-auth/expo`). Scheme redirects, native Sign in with Apple through an identity token, and a `deviceAuthorization` plugin all come built in. Rejected because the device plugin and storing the GitHub `login` both need a Local Install of a pre-1.0 component, with a schema we own and regenerate on every update and a forced upgrade to `better-auth` 1.8 already coming. Its gains are either small (the bounce route) or come after the beta (native Apple).
- **A device flow on public APIs only**: our own JWT from `ctx.auth.signJwt`, a second `customJwt` provider, and our own rotating refresh tokens. No upgrade can break it, and it would give the CLI its own session lifetime. Not chosen for now because it duplicates what the core already does and adds a second session model. It is the fallback.
- **Clerk**: its device grant is in beta and issues tokens that Convex's Clerk integration doesn't validate.

## Consequences

- Upgrading `@convex-dev/auth` is deliberate. One test runs the device flow (start → approve → poll → refresh) and must pass before an upgrade lands. If an upgrade breaks `_internal_dangerous_signIn`, we switch the device flow to the public-APIs-only route, not to another library.
- If the https bounce route doesn't work on iOS, the fallback is universal links (Associated Domains plus an `apple-app-site-association` file on the web domain). We would only reconsider the library if both routes fail.
- Session lifetimes apply to the whole app (30 days by default). The CLI has no separate lifetime and refreshes its own access token, including partway through a long generation, never from two processes at once.
- `createUser` stores the GitHub `login` and numeric `id` on our `users` row. `onSignIn` keeps `login` current and binds the beta allowlist entry to the numeric id. It never blocks sign-in, because the beta access check runs in every function afterwards.
- Sign in with Apple, required before the App Store, uses the web redirect and the same bounce route. Convex Auth v2 has no native identity-token sign-in (convex/convex-auth#916). We'll revisit this when the App Store work starts.
- When convex/convex-auth#989 (custom-scheme redirects) or a public custom-method API (convex/convex-auth#900) ships, the bounce route or the internal call can go.

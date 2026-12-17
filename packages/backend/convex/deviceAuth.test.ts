// The guard test ADR 0003 asks for: start → approve → poll → refresh must pass
// before any @convex-dev/auth upgrade, because poll calls
// _internal_dangerous_signIn directly.
import auth from "@convex-dev/auth/test";
import { registerGithubOauth } from "@convex-dev/auth/components/github/test";
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api, components } from "./_generated/api";
import schema from "./schema";
import { AUTH_TTL } from "./ttl";

const modules = import.meta.glob("./**/*.ts");

function setup() {
  const t = convexTest(schema, modules);
  auth.registerCore(t);
  registerGithubOauth(t);
  return t;
}

/** A signed-in web user, as GitHub sign-in would leave one. */
async function webUser(t: ReturnType<typeof setup>) {
  return await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      githubId: "583231",
      login: "octocat",
      signInCount: 1,
      lastSignInAt: Date.now(),
    });
    const tokens = await ctx.runMutation(components.auth.public._internal_dangerous_signIn, {
      claims: { method: "github", profile: {} },
      componentPath: "authGithub",
      userId,
      ...AUTH_TTL,
    });
    return { userId, tokens };
  });
}

test("start → approve → poll → refresh", async () => {
  const t = setup();
  const web = await webUser(t);
  const browser = t.withIdentity(auth.sessionIdentity(web.tokens));

  const started = await t.mutation(api.deviceAuth.start, {});
  expect(started.userCode).toMatch(/^[A-Z]{4}-[A-Z]{4}$/);
  expect(await t.mutation(api.deviceAuth.poll, { deviceCode: started.deviceCode })).toEqual({
    status: "authorization_pending",
  });

  await browser.mutation(api.deviceAuth.approve, { userCode: started.userCode.toLowerCase() });

  const polled = await t.mutation(api.deviceAuth.poll, { deviceCode: started.deviceCode });
  if (polled.status !== "approved") throw new Error(`poll: ${polled.status}`);
  expect(polled.tokens.userId).toBe(web.userId);

  // The CLI session is an ordinary Convex Auth session for the approved user.
  const cli = t.withIdentity(auth.sessionIdentity(polled.tokens));
  expect(await cli.query(api.users.whoami, {})).toMatchObject({ userId: web.userId, login: "octocat" });

  // It refreshes like any other session…
  const refreshed = await t.mutation(api.auth.refreshSession, { refreshToken: polled.tokens.refreshToken });
  if (refreshed.kind !== "rotated") throw new Error(`refresh: ${refreshed.kind}`);
  const cli2 = t.withIdentity(auth.sessionIdentity(refreshed.tokens));
  expect(await cli2.query(api.users.whoami, {})).toMatchObject({ userId: web.userId });

  // …and the device code is one-time.
  expect(await t.mutation(api.deviceAuth.poll, { deviceCode: started.deviceCode })).toEqual({
    status: "expired_token",
  });

  // signOut ends it.
  await t.mutation(api.auth.signOut, { refreshToken: refreshed.tokens.refreshToken });
  expect(await cli2.query(api.users.whoami, {})).toBeNull();
});

test("deny, and approve needs a signed-in user", async () => {
  const t = setup();
  const web = await webUser(t);
  const started = await t.mutation(api.deviceAuth.start, {});
  await expect(t.mutation(api.deviceAuth.approve, { userCode: started.userCode })).rejects.toThrow(/Sign in/);
  await t.withIdentity(auth.sessionIdentity(web.tokens)).mutation(api.deviceAuth.deny, { userCode: started.userCode });
  expect(await t.mutation(api.deviceAuth.poll, { deviceCode: started.deviceCode })).toEqual({ status: "access_denied" });
});

test("polling faster than the interval gets slow_down", async () => {
  const t = setup();
  const started = await t.mutation(api.deviceAuth.start, {});
  await t.mutation(api.deviceAuth.poll, { deviceCode: started.deviceCode });
  expect(await t.mutation(api.deviceAuth.poll, { deviceCode: started.deviceCode })).toEqual({ status: "slow_down" });
});

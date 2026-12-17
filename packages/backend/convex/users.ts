import { getAuthUserId } from "@convex-dev/auth/server";
import { vGithubProfile } from "@convex-dev/auth/methods/github/server";
import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";

const vGithubMethod = v.object({ name: v.literal("github"), profile: vGithubProfile });

// Runs once per GitHub account. The ADR question: do we get `login` and the
// numeric `id`? They arrive on `method.profile`.
export const createUserGithub = internalMutation({
  args: { method: vGithubMethod },
  returns: v.id("users"),
  handler: async (ctx, { method }) => {
    console.log("createUserGithub profile", JSON.stringify(method.profile));
    return await ctx.db.insert("users", {
      githubId: method.profile.id,
      login: method.profile.login,
      name: method.profile.name,
      avatarUrl: method.profile.avatarUrl,
      signInCount: 0,
      lastSignInAt: Date.now(),
    });
  },
});

// Runs on every GitHub sign-in (including the first). Keeps `login` current.
export const onSignInGithub = internalMutation({
  args: { method: vGithubMethod, userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { method, userId }) => {
    const user = await ctx.db.get(userId);
    if (user === null) return null;
    await ctx.db.patch(userId, {
      login: method.profile.login,
      signInCount: user.signInCount + 1,
      lastSignInAt: Date.now(),
    });
    return null;
  },
});

// The authenticated function every client (web, mobile, CLI) calls to prove
// its session works.
export const whoami = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    const userId = await getAuthUserId(ctx);
    if (identity === null || userId === null) return null;
    const user = await ctx.db.get(userId);
    return {
      userId,
      login: user?.login ?? null,
      githubId: user?.githubId ?? null,
      signInCount: user?.signInCount ?? null,
      sessionId: identity.subject,
      issuer: identity.issuer,
    };
  },
});

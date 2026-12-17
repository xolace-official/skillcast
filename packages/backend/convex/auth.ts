import { setupGithub } from "@convex-dev/auth/methods/github/server";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { components, internal } from "./_generated/api";
import { AUTH_TTL } from "./ttl";

// SITE_URL is the apps/web origin. It is unset on the very first push, so fall
// back to the local Next dev server rather than failing module load.
const siteUrl = process.env.SITE_URL ?? "http://localhost:3001";

const core = setupConvexAuth({ component: components.auth, ...AUTH_TTL });

export const { signOut, refreshSession, isAuthenticated } = core;

export const { startSignInWithGithub, completeSignInWithGithub } = setupGithub(core, {
  component: components.authGithub,
  allowedRedirectOrigins: [new URL(siteUrl).origin],
}).attachUserCallbacks({
  createUser: internal.users.createUserGithub,
  onSignIn: internal.users.onSignInGithub,
});

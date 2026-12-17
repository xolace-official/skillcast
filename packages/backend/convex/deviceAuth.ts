// PROTOTYPE (auth spike): the CLI device login from ADR 0003.
//
// start (CLI) → lookup/approve/deny (web /device, signed in) → poll (CLI).
// poll mints an ordinary Convex Auth session with the core's
// _internal_dangerous_signIn, so the CLI token works with getAuthUserId,
// refreshSession, revocation and signOut like any other session.
import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { type MutationCtx, mutation, query } from "./_generated/server";
import { AUTH_TTL } from "./ttl";

const EXPIRES_IN_SECONDS = 10 * 60;
const INTERVAL_SECONDS = 5;
// No vowels (no words), no 0/O/1/I lookalikes.
const USER_CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return base64url(new Uint8Array(digest));
}

function newUserCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const chars = Array.from(bytes, (b) => USER_CODE_ALPHABET[b % USER_CODE_ALPHABET.length]);
  return `${chars.slice(0, 4).join("")}-${chars.slice(4).join("")}`;
}

function normalizeUserCode(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z]/g, "");
  return raw.length === 8 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
}

async function pendingByUserCode(
  ctx: MutationCtx,
  userCode: string,
): Promise<Doc<"deviceCodes">> {
  const row = await ctx.db
    .query("deviceCodes")
    .withIndex("by_userCode", (q) => q.eq("userCode", normalizeUserCode(userCode)))
    .unique();
  if (row === null || row.expiresAt < Date.now()) {
    throw new ConvexError("That code is unknown or has expired.");
  }
  if (row.status !== "pending") {
    throw new ConvexError("That code was already used.");
  }
  return row;
}

/** CLI, unauthenticated: begin a device login. */
export const start = mutation({
  args: {},
  handler: async (ctx) => {
    const deviceCode = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const userCode = newUserCode();
    await ctx.db.insert("deviceCodes", {
      deviceCodeHash: await sha256(deviceCode),
      userCode,
      status: "pending",
      expiresAt: Date.now() + EXPIRES_IN_SECONDS * 1000,
    });
    const site = process.env.SITE_URL ?? "http://localhost:3001";
    const verificationUri = `${site}/device`;
    return {
      deviceCode,
      userCode,
      verificationUri,
      verificationUriComplete: `${verificationUri}?code=${userCode}`,
      expiresIn: EXPIRES_IN_SECONDS,
      interval: INTERVAL_SECONDS,
    };
  },
});

/** Web /device, signed in: show what is being approved. */
export const lookup = query({
  args: { userCode: v.string() },
  handler: async (ctx, { userCode }) => {
    if ((await getAuthUserId(ctx)) === null) return null;
    const row = await ctx.db
      .query("deviceCodes")
      .withIndex("by_userCode", (q) => q.eq("userCode", normalizeUserCode(userCode)))
      .unique();
    if (row === null) return { found: false as const };
    return {
      found: true as const,
      userCode: row.userCode,
      status: row.status,
      expired: row.expiresAt < Date.now(),
      createdAt: row._creationTime,
    };
  },
});

/** Web /device, signed in: approve. Mints nothing, so no tokens sit at rest. */
export const approve = mutation({
  args: { userCode: v.string() },
  handler: async (ctx, { userCode }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new ConvexError("Sign in first.");
    const row = await pendingByUserCode(ctx, userCode);
    await ctx.db.patch(row._id, { status: "approved", userId });
    return null;
  },
});

/** Web /device, signed in: deny. */
export const deny = mutation({
  args: { userCode: v.string() },
  handler: async (ctx, { userCode }) => {
    if ((await getAuthUserId(ctx)) === null) throw new ConvexError("Sign in first.");
    const row = await pendingByUserCode(ctx, userCode);
    await ctx.db.patch(row._id, { status: "denied" });
    return null;
  },
});

/**
 * CLI, holds the device code: RFC 8628 §3.5 responses. On approval, mint a
 * session for the approved user and delete the row (one-time).
 */
export const poll = mutation({
  args: { deviceCode: v.string() },
  handler: async (ctx, { deviceCode }) => {
    const deviceCodeHash = await sha256(deviceCode);
    const row = await ctx.db
      .query("deviceCodes")
      .withIndex("by_deviceCodeHash", (q) => q.eq("deviceCodeHash", deviceCodeHash))
      .unique();
    const now = Date.now();
    if (row === null || row.expiresAt < now) {
      if (row !== null) await ctx.db.delete(row._id);
      return { status: "expired_token" as const };
    }
    if (row.status === "denied") {
      await ctx.db.delete(row._id);
      return { status: "access_denied" as const };
    }
    if (row.status === "pending") {
      const tooSoon =
        row.lastPolledAt !== undefined && now - row.lastPolledAt < INTERVAL_SECONDS * 1000 - 250;
      await ctx.db.patch(row._id, { lastPolledAt: now });
      return { status: tooSoon ? ("slow_down" as const) : ("authorization_pending" as const) };
    }
    if (row.userId === undefined) throw new Error("approved row without a userId");
    const tokens = await ctx.runMutation(components.auth.public._internal_dangerous_signIn, {
      claims: { method: "deviceCode", profile: {} },
      componentPath: "deviceCode", // label recorded on the session
      userId: row.userId,
      ...AUTH_TTL,
    });
    await ctx.db.delete(row._id);
    return { status: "approved" as const, tokens };
  },
});

import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// PROTOTYPE (auth spike): only what the spike needs to prove.
export default defineSchema({
  users: defineTable({
    githubId: v.string(), // GitHub's numeric id, as a string (vGithubProfile.id)
    login: v.string(),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    signInCount: v.number(),
    lastSignInAt: v.number(),
  }).index("by_githubId", ["githubId"]),

  deviceCodes: defineTable({
    deviceCodeHash: v.string(), // sha256(deviceCode); the raw code only lives in the CLI
    userCode: v.string(), // e.g. "WDJB-MJHT"
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("denied")),
    userId: v.optional(v.id("users")),
    expiresAt: v.number(),
    lastPolledAt: v.optional(v.number()),
  })
    .index("by_deviceCodeHash", ["deviceCodeHash"])
    .index("by_userCode", ["userCode"]),
});

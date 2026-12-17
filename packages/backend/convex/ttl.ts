// One source of truth for session lifetimes. setupConvexAuth and the device
// flow's direct _internal_dangerous_signIn call must pass the same values.
const DAY = 24 * 60 * 60;

export const AUTH_TTL = {
  accessTokenTtlSeconds: 60,
  refreshInactivityTimeoutSeconds: 30 * DAY,
  sessionMaxLifetimeSeconds: 30 * DAY,
};

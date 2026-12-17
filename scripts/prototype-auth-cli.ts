// PROTOTYPE (auth spike, prototype/auth): the CLI half of the device login
// from ADR 0003. Throwaway; never merged.
//
//   pnpm tsx scripts/prototype-auth-cli.ts <command>
//
//   login    start → open /device → poll → store tokens → whoami
//   whoami   call an authenticated query, refreshing first if the token is stale
//   refresh  force a refresh and show the rotation
//   expiry   wait past the 60 s access-token TTL, show the stale token fails, refresh, retry
//   race     two refreshes with the same refresh token at once (parallel CLI processes)
//   reuse    present a superseded refresh token after its successor was used
//   logout   signOut, then show the refresh token is dead
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../packages/backend/convex/_generated/api";

type Tokens = { accessToken: string; refreshToken: string; refreshTokenExpiresAt: number; userId: string };

const TOKEN_FILE = join(homedir(), ".skillcast-PROTOTYPE-wipe-me.json");
const envLocal = readFileSync(new URL("../packages/backend/.env.local", import.meta.url), "utf8");
const CONVEX_URL = envLocal.match(/^CONVEX_URL=(.+)$/m)?.[1]?.trim();
if (!CONVEX_URL) throw new Error("CONVEX_URL missing from packages/backend/.env.local");

const client = new ConvexHttpClient(CONVEX_URL);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const t = () => new Date().toISOString().slice(11, 19);
const log = (...a: unknown[]) => console.log(t(), ...a);

function save(tokens: Tokens) {
  writeFileSync(TOKEN_FILE, JSON.stringify(tokens, null, 2));
  chmodSync(TOKEN_FILE, 0o600);
}
function load(): Tokens {
  if (!existsSync(TOKEN_FILE)) throw new Error("not logged in: run `login`");
  return JSON.parse(readFileSync(TOKEN_FILE, "utf8"));
}
function expOf(jwt: string): number {
  return JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString()).exp * 1000;
}
function short(token: string) {
  return `${token.slice(0, 6)}…${token.slice(-4)}`;
}

async function refresh(tokens: Tokens): Promise<Tokens> {
  const r = await client.mutation(api.auth.refreshSession, { refreshToken: tokens.refreshToken });
  if (r.kind !== "rotated") throw new Error(`refresh: ${JSON.stringify(r)} → log in again`);
  log(`refreshed: refresh ${short(tokens.refreshToken)} → ${short(r.tokens.refreshToken)}`);
  save(r.tokens);
  return r.tokens;
}

async function whoami(tokens: Tokens) {
  client.setAuth(tokens.accessToken);
  const me = await client.query(api.users.whoami, {});
  log("whoami:", JSON.stringify(me));
  return me;
}

async function fresh(): Promise<Tokens> {
  const tokens = load();
  return expOf(tokens.accessToken) - Date.now() < 10_000 ? await refresh(tokens) : tokens;
}

const commands: Record<string, () => Promise<void>> = {
  async login() {
    const s = await client.mutation(api.deviceAuth.start, {});
    console.log(`\n  Open ${s.verificationUri} and enter  ${s.userCode}\n`);
    try {
      execFileSync("open", [s.verificationUriComplete]);
    } catch {}
    let interval = s.interval * 1000;
    const deadline = Date.now() + s.expiresIn * 1000;
    while (Date.now() < deadline) {
      await sleep(interval);
      const r = await client.mutation(api.deviceAuth.poll, { deviceCode: s.deviceCode });
      if (r.status === "authorization_pending") continue;
      if (r.status === "slow_down") {
        interval += 5000;
        log("slow_down → interval", interval);
        continue;
      }
      if (r.status !== "approved") return void log("login failed:", r.status);
      save(r.tokens);
      log(`approved; access token expires ${new Date(expOf(r.tokens.accessToken)).toISOString().slice(11, 19)}, refresh token until ${new Date(r.tokens.refreshTokenExpiresAt).toISOString().slice(0, 10)}`);
      await whoami(r.tokens);
      return;
    }
    log("login failed: timed out");
  },

  async whoami() {
    await whoami(await fresh());
  },

  async refresh() {
    await whoami(await refresh(load()));
  },

  async expiry() {
    const tokens = await refresh(load());
    const wait = expOf(tokens.accessToken) - Date.now() + 2000;
    log(`waiting ${Math.round(wait / 1000)}s for the access token to expire…`);
    await sleep(wait);
    try {
      await whoami(tokens);
    } catch (e) {
      log("stale token rejected:", (e as Error).message.split("\n")[0]);
    }
    await whoami(await refresh(tokens));
  },

  async race() {
    const tokens = load();
    const [a, b] = await Promise.allSettled([
      client.mutation(api.auth.refreshSession, { refreshToken: tokens.refreshToken }),
      client.mutation(api.auth.refreshSession, { refreshToken: tokens.refreshToken }),
    ]);
    for (const [name, r] of [["A", a], ["B", b]] as const) {
      log(name, r.status === "fulfilled" ? `${r.value.kind}${r.value.kind === "rotated" ? ` → ${short(r.value.tokens.refreshToken)}` : ""}` : r.reason);
    }
    // Continue with A's successor, as the "winning" process would.
    if (a.status === "fulfilled" && a.value.kind === "rotated") {
      save(a.value.tokens);
      await whoami(await refresh(a.value.tokens));
      if (b.status === "fulfilled" && b.value.kind === "rotated") {
        log("now the loser (B) refreshes with its successor:");
        const r = await client.mutation(api.auth.refreshSession, { refreshToken: b.value.tokens.refreshToken });
        log("B:", r.kind);
        await whoami(load()).catch((e) => log("A after B:", (e as Error).message.split("\n")[0]));
      }
    }
  },

  async reuse() {
    const old = load();
    const next = await refresh(old);
    await refresh(next); // successor is now used, so `old` is superseded twice over
    log(`presenting superseded ${short(old.refreshToken)}…`);
    const r = await client.mutation(api.auth.refreshSession, { refreshToken: old.refreshToken });
    log("superseded token:", r.kind);
    const current = load();
    const again = await client.mutation(api.auth.refreshSession, { refreshToken: current.refreshToken });
    log("current token after reuse:", again.kind, "(noSession = whole session revoked)");
  },

  async logout() {
    const tokens = load();
    await client.mutation(api.auth.signOut, { refreshToken: tokens.refreshToken });
    const r = await client.mutation(api.auth.refreshSession, { refreshToken: tokens.refreshToken });
    log("signed out; refresh afterwards:", r.kind);
    rmSync(TOKEN_FILE);
  },
};

const cmd = process.argv[2] ?? "";
if (!(cmd in commands)) {
  console.log(`usage: pnpm tsx scripts/prototype-auth-cli.ts <${Object.keys(commands).join("|")}>`);
  process.exit(1);
}
await commands[cmd]();

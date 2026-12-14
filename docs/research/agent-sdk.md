# Can the Claude Agent SDK produce a schema-valid Course from the user's own sign-in?

Research for [#4](https://github.com/xolace-official/skillcast/issues/4) on the [MVP spec map](https://github.com/xolace-official/skillcast/issues/1). Researched 2026-12-14. Terms follow `GLOSSARY.md`: Skill, Source file, Course, Module, Lesson, Rule, Listening script, Skill type.

Sources checked:

- `@anthropic-ai/claude-agent-sdk` **0.3.347** from npm. It bundles Claude Code 2.1.347 (`"claudeCodeVersion"` in `package.json`). The `sdk.d.ts`, `README.md` and `package.json` were read from the tarball.
- The Agent SDK and Claude Code docs at `code.claude.com/docs/en/...`, fetched as Markdown the same day.
- Anthropic's Consumer Terms.
- The local reference repo `~/Developer/XolaceInc/sample apps/t3code-main`.

No model call was made. Measuring the live behaviour is the job of the generation spike, [#11](https://github.com/xolace-official/skillcast/issues/11).

## Answer in short

- **Technically, yes.** The SDK runs the Claude Code binary, and that binary uses the user's stored `/login` subscription credential when nothing with higher priority is set. Skillcast never sees the credential. It works when:
  - no `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `apiKeyHelper` or `CLAUDE_CODE_USE_*` variable is present;
  - `HOME` is left alone.
- **Structured output is built in.** The `outputFormat: { type: 'json_schema', schema }` option returns `structured_output` on the result message. The SDK validates it and re-prompts on a mismatch. If retries run out, the run fails with `error_max_structured_output_retries`.
  - Use `z.toJSONSchema(Course, { target: 'draft-7' })`.
  - Then run Zod `safeParse` plus checks across the Course, with a small repair loop.
- **Read-only access is configurable.** One way is `tools: ['Read','Glob','Grep']` with `permissionMode: 'dontAsk'`, `cwd` set to the Skill folder, `settingSources: []` and no MCP servers. A simpler and more predictable option: put the Source files in the prompt and pass `tools: []`.
- **Usage is reported but only estimated.** The result message carries `total_cost_usd` and per-model `modelUsage`. For subscription users there is also a `rate_limit_event` (5-hour and 7-day utilization).
- **⚠ The terms are the risk, not the technology.** Anthropic's Agent SDK docs say: "Unless previously approved, Anthropic does not allow third party developers to offer claude.ai login or rate limits for their products, including agents built on the Claude Agent SDK." Read literally, this conflicts with the map's bring-your-own-subscription decision. One part of Claude Code's legal page lets an end user sign in to "the unmodified Claude Code binary". T3 Code relies on that and says it works with the labs. Details and options are in [Terms of use](#terms-of-use-the-finding-that-threatens-a-map-decision).

## 1. Running on the user's Claude Code sign-in

**How it works.** The SDK is "a library that runs the Claude Code binary" ([overview](https://code.claude.com/docs/en/agent-sdk/overview)). By default it runs a binary bundled through per-platform `optionalDependencies`. `pathToClaudeCodeExecutable` points it at another binary instead (`sdk.d.ts`: "Path to the Claude Code executable. Uses the built-in executable if not specified.").

Whichever binary runs reads credentials the way Claude Code does. [Authentication precedence](https://code.claude.com/docs/en/authentication#authentication-precedence) lists them in order:

1. Cloud provider (`CLAUDE_CODE_USE_BEDROCK` / `_VERTEX` / `_FOUNDRY`)
2. `ANTHROPIC_AUTH_TOKEN`
3. `ANTHROPIC_API_KEY`. "In non-interactive mode (`-p`), the key is always used when present."
4. `apiKeyHelper`
5. `CLAUDE_CODE_OAUTH_TOKEN`
6. Anthropic profile or federation credentials
7. "Subscription OAuth credentials from `/login`. This is the default for Claude Pro, Max, Ultra, Team, and Enterprise users."

The same page says these environment credentials "apply to the CLI and the surfaces that wrap it, including … the Agent SDK".

**Where the login lives:**

- macOS: the Keychain, falling back to `~/.claude/.credentials.json`.
- Linux and Windows: `~/.claude/.credentials.json`.
- `CLAUDE_CONFIG_DIR` moves both, and the Keychain entry is keyed to that folder ([authentication](https://code.claude.com/docs/en/authentication)).
- t3code notes that changing `HOME` hides the Keychain login, so use `CLAUDE_CONFIG_DIR` (`apps/server/src/provider/Drivers/ClaudeHome.ts:33-46`).

**Conditions Skillcast must respect:**

- **Pass the inherited environment.** The `env` option "REPLACES the subprocess environment entirely … Spread `process.env` yourself" (`sdk.d.ts`).
- **Expect an API key to win.** A stray `ANTHROPIC_API_KEY` in the user's shell beats their subscription and bills their Console account. Report which credential is in use before generating:
  - `accountInfo()` returns `{ email, organization, subscriptionType, tokenSource, apiKeySource, apiProvider }`;
  - `apiKeySource: 'none'` means "no API key in use - e.g. claude.ai OAuth login" (`sdk.d.ts`).
- **Use the user's installed binary.** Pass `pathToClaudeCodeExecutable` set to the user's `claude`. This is what t3code does: it removes the bundled binaries with "The SDK always receives the user's Claude executable, so its bundled binaries are unused." (`pnpm-workspace.yaml:146`). Benefits:
  - It keeps Skillcast inside the "unmodified Claude Code binary" wording in the terms (§8).
  - The Claude Code version matches what the user signed in with.
  - The CLI install stays small.
- **Identify the app.** Set `CLAUDE_AGENT_SDK_CLIENT_APP: 'skillcast/<version>'` in `env` to tag the User-Agent (`sdk.d.ts`).
- **Handle an expiring login.** The result message carries `credential_expires_at` for a stored claude.ai login. `claude auth status` gives `loginExpiresAt`.

## 2. Structured output

**The `outputFormat` option** ([structured outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs)):

- **Shape.** `outputFormat: { type: 'json_schema', schema: Record<string, unknown> }` is the only `OutputFormat` type (`sdk.d.ts`).
- **Where the output goes.** The result message gets `structured_output?: unknown`.
- **How it works.** "Claude Code adds this tool to the session, and the agent calls it to return its answer." That tool is `StructuredOutput`. "When that object doesn't match your schema, the `tool_result` carries `is_error: true` instead and the agent calls `StructuredOutput` again."
- **When retries run out.** The result has `subtype: 'error_max_structured_output_retries'`, and `terminal_reason` can be `structured_output_retry_exhausted`.
- **When it succeeds.** "A `success` subtype doesn't by itself mean the run produced an answer. Treat a result as a failure when the result's `is_error` is `true` or `structured_output` is absent."
- **Schema dialect.** "The SDK validates schemas with JSON Schema draft-07 … Zod targets draft 2020-12 by default, so pass `target: "draft-7"`." `format` is "accepted as an annotation and isn't enforced". An invalid schema fails the run at startup (v2.1.205 and later).
- **Supported keywords.** "all basic types …, `enum`, `const`, `required`, nested objects, and `$ref`." For limits, the docs point to the API's [JSON Schema limitations](https://platform.claude.com/docs/en/build-with-claude/structured-outputs#json-schema-limitations).
- **Same thing on the CLI.** `claude -p --output-format json --json-schema '<schema>'` puts the output in `structured_output` ([headless](https://code.claude.com/docs/en/headless)). t3code uses this CLI form, not the SDK, for its own small generation jobs: `--tools "" --permission-mode dontAsk --no-session-persistence` (`apps/server/src/textGeneration/ClaudeTextGeneration.ts:215-349`).

**Recommended pipeline for a Course:**

1. Write `CourseSchema` in Zod in `packages/contracts`. The SDK's peer dependency is `zod ^4`, the same major.
2. Call `query({ prompt, options: { outputFormat: { type: 'json_schema', schema: z.toJSONSchema(CourseSchema, { target: 'draft-7' }) }, … } })`.
3. On the result, check `subtype === 'success' && !is_error && structured_output`, then run `CourseSchema.safeParse`. Zod refinements, transforms and checks across the Course don't survive conversion to JSON Schema, so run them in code. For example:
   - every Rule's Source file path exists in the Skill;
   - Module and Lesson ids are unique;
   - lengths and counts are sensible.
4. **Repair loop.** On a Zod or cross-check failure, resume the same session (`resume: session_id`) and send a prompt that lists the exact issues. Allow 1-2 tries, then fail with a clear CLI error. The SDK's own retries already cover JSON Schema mismatches.
5. **Optional alternative.** Define an in-process MCP tool such as `submit_course`, using `createSdkMcpServer()` and `tool()` with the Zod shape. Its handler can run the full Zod and cross-checks and return `isError` with the messages, so the model repairs the Course in the same turn. This moves the repair loop inside the agent turn. Use it only if #11 shows the simple loop is not reliable enough.

**Watch for the output cap.** The whole Course comes back as one `StructuredOutput` tool call, so it must fit in one model response. `modelUsage[model].maxOutputTokens` reports the cap. Current models allow up to 128K output tokens. A big Skill turned into a full Course with Listening scripts could get close. If #11 sees truncation, generate per Module and assemble the Course in code. Writing Listening scripts in a second pass would also keep each response smaller.

## 3. Read-only access to Source files

Permission controls ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) and `sdk.d.ts`:

- **`tools`** sets the base set of built-in tools. `[]` disables them all. A tool left out of the list does not exist for the model. `allowedTools` only auto-approves and "To restrict which tools are available, use the `tools` option instead."
- **`permissionMode: 'dontAsk'`.** "Converts any permission prompt into a denial." Calls that need no approval in default mode still run, "such as file reads inside your working directories and calls to `Agent`". The docs' locked-down example is `allowedTools: ["Read", "Glob", "Grep"], permissionMode: "dontAsk"`.
- **`disallowedTools`.** A bare tool name "removes the matching tools from Claude's context", and `"mcp__*"` removes every MCP tool ([CLI reference](https://code.claude.com/docs/en/cli-reference)).
- **`settingSources: []`** is "SDK isolation mode". Without it the user's `~/.claude` settings, hooks, CLAUDE.md and their own Skills load into the session. Those could even include the Skill being converted.
- **`strictMcpConfig: true` with `mcpServers: {}`** ignores project, user, plugin and claude.ai MCP servers. t3code's auth probe also sets the env `ENABLE_CLAUDEAI_MCP_SERVERS: "false"`.
- **`persistSession: false`** keeps generation runs out of the user's Claude Code history. Leave it on only if the repair loop needs `resume`. Otherwise use one streaming-input session.

**Option A: the agent reads the files.**

```ts
{ cwd: skillDir, tools: ['Read', 'Glob', 'Grep'], allowedTools: ['Read', 'Glob', 'Grep'],
  permissionMode: 'dontAsk', settingSources: [], strictMcpConfig: true, mcpServers: {},
  disallowedTools: ['mcp__*'], persistSession: false }
```

A read outside `cwd` needs approval, and `dontAsk` turns that into a denial. Leaving `Agent` out of `tools` stops subagents.

**Option B (recommended for the MVP): inline the Source files.**

The CLI already has to find, hash and upload the Source files. It can put them in the prompt with clear path headers and pass `tools: []`. Benefits:

- The model gets no file-system access at all.
- No tool round-trips, so it is cheaper and faster.
- Runs can be repeated.
- It is easy to check that every Rule cites a real path.

`StructuredOutput` is still added: t3code runs `--json-schema` with `--tools ""`. Keep Option A for Skills too large to inline (§4).

## 4. Context limits for large Skills

- **Context window.** Fable models, Sonnet 5 and later, Haiku 5.5, and Opus 4.7 and later "run with the 1M window by default". Opus 4.6 and Sonnet 4.6 reach 1M only through `[1m]`, and access depends on the plan ([model config](https://code.claude.com/docs/en/model-config)). The real window for a run is in `modelUsage[model].contextWindow`.
- **Read tool limits.** "By default one call returns at most 25,000 tokens … and refuses a whole file over 256 KB, so Claude reads a larger file in pages" ([tools reference](https://code.claude.com/docs/en/tools-reference)). Option A can read big Source files, but over several turns.
- **Automatic compaction.** Near the auto-compact threshold the SDK summarizes older history: "specific instructions from early in the conversation may not be preserved" ([agent loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)). The stream emits `compact_boundary`. Compaction loses Source file detail, which hurts faithful Rules. Treat a `compact_boundary` during generation as a warning sign.
- **Output cap per response.** See §2. For big Skills this is more likely to bind than the input window.
- **What to do.** The CLI estimates Skill size before generating (the map's "cost and size estimate" item). Below a threshold, inline everything in one run. Above it, generate per Module: first an outline run over all Source files, then a run per Module given only its Source files. #11 should set the threshold from measurements.

## 5. Usage and cost reporting

From `sdk.d.ts` and [cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking):

- **`total_cost_usd`** on every result message: a running estimate for the `query()` call.
- **`modelUsage: Record<model, ModelUsage>`**: input, output, cache-read and cache-write tokens, `costUSD`, `contextWindow` and `maxOutputTokens`. It covers subagents and compaction, and is "The correct field for token/cost accounting".
- **`usage`**: "MAIN AGENT LOOP ONLY".
- **They are estimates.** "The `total_cost_usd` and `costUSD` fields are client-side estimates, not authoritative billing data … Don't bill end users or trigger financial decisions from these fields."
- **Subscription limits.** For subscription users the dollar figure is notional. `SDKRateLimitEvent` ("Rate limit information for claude.ai subscription users") carries:
  - `status` (`allowed` / `allowed_warning` / `rejected`);
  - `rateLimitType` (`five_hour`, `seven_day`, …), `utilization` and `resetsAt`.

  That is what a subscription user cares about in CLI progress output. A `credits_required` rejection means the plan's included usage is used up.
- **Guardrails.** `maxBudgetUsd`, which yields `error_max_budget_usd` and is checked against the estimate, and `maxTurns`.
- **What t3code does.** It reads `modelUsage`, not `total_cost_usd` (`apps/server/src/provider/ClaudeTurnTokenUsage.ts:52-92`, `ClaudeAdapterV2.ts:12641-12657`). It reads plan limits through an SDK method marked `usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET` (`ClaudeProvider.ts:541`). Skillcast should not copy that call.

## 6. How t3code detects Claude Code and Codex

It does no `which` lookup. It spawns the command, and a `NotFound` spawn error means "not installed" (`packages/provider-core/src/server/snapshotProbe.ts:114-117`).

**Claude** (`apps/server/src/provider/ClaudeProvider.ts:650-894`):

1. **Version check.** `claude --version` with a 20 s timeout:
   - missing → `installed:false` and "Claude Agent CLI (`claude`) was not found on PATH.";
   - timeout or non-zero exit → "installed but failed to run".
2. **Auth probe.** An SDK `query()` with a prompt generator that never yields, which "allows local initialization IPC without sending an Anthropic request". The options are `persistSession:false`, `allowedTools:[]`, `mcpServers:{}`, `strictMcpConfig:true` and `settings:{disableAllHooks:true}`, with a 25 s timeout (`:262-294`, `:477-601`). It reads `init.account.{email, subscriptionType, tokenSource, apiKeySource, apiProvider}`.
3. **Mapping** (`claudeAuthStatus`, `:213-227`):
   - a non-first-party provider counts as authenticated;
   - otherwise `tokenSource !== 'none'` counts as authenticated;
   - otherwise any API key, email or subscription type counts as authenticated;
   - anything else is unauthenticated: "Claude Code is not authenticated. Run `claude auth login` and try again."
   - If the probe itself fails, the result is `warning` with auth `unknown`.

**Codex** (`apps/server/src/provider/CodexProvider.ts:926-1104`):

1. **Probe.** Spawn `codex app-server` (newline-delimited JSON-RPC over stdio), send `initialize` with `clientInfo` and then `initialized`, then call `account/read {}`. Timeout is 20 s.
2. **Mapping:**
   - `account` present → ready;
   - `!account && requiresOpenaiAuth` → unauthenticated, with "Run `codex login`";
   - spawn error → not installed;
   - any other failure → falls back to `codex --version`.

**UI** (`apps/web/src/components/settings/providerStatus.ts:47-104`): "Not found", "Not authenticated · <label>", "Needs attention", "Unavailable", "Authenticated · <label>". The label is, for example, "Claude Max Subscription", "Claude API Key" or "ChatGPT Plus Subscription".

**Suggestion for Skillcast's CLI.** For Claude, start with the documented, cheap command `claude auth status`. Its contract: "Show authentication status as JSON … Exits with code 0 if logged in, 1 if not". `authMethod` is one of `none`, `claude.ai`, `oauth_token`, `api_key`, `api_key_helper` or `third_party`, and there is `loginExpiresAt` ([CLI reference](https://code.claude.com/docs/en/cli-reference)). It needs no SDK process. If `authMethod` is `api_key`, warn that usage bills the Console account and not the subscription. For Codex (post-MVP), reuse t3code's `account/read` probe.

**Codex structured output, for the adapter seam.** t3code does not pass an output schema on `turn/start`. For one-shot generation it runs `codex exec --ephemeral --skip-git-repo-check -s read-only --output-schema <file> --output-last-message <file> -` (`apps/server/src/textGeneration/CodexTextGeneration.ts:308-336`). A provider adapter can therefore expose one call: `generateStructured({ prompt, jsonSchema, sourceFiles }) → { json, usage }`. Claude would implement it with `outputFormat`, and Codex with `--output-schema`.

## 7. How t3code structures `packages/contracts`

- **Library.** It uses Effect Schema (`effect/Schema`), not Zod. `effect` is its only dependency (`packages/contracts/package.json`).
- **Layout.** One file per domain, re-exported from a barrel `src/index.ts`, and consumed as TS source with no build step.
- **Provider status shape** (`server.ts:53-75`, `222-286`):
  - `ServerProviderState = 'ready'|'warning'|'error'|'disabled'`;
  - `ServerProviderAuthStatus = 'authenticated'|'unauthenticated'|'unknown'`;
  - `ServerProvider { installed, version, status, auth: { status, type, label, email, … }, message, models, … }`.
  - Skillcast's CLI could reuse this shape in Zod for its "agent not installed or not signed in" errors.
- **Provider abstraction** (`packages/provider-core/src/server/`):
  - `ProviderDriver.create()` returns a `ProviderInstance` with `snapshot`, `orchestrationAdapter` and `textGeneration`.
  - `ProviderTextGeneration` (`textGeneration.ts:117-140`) is the closest match to Skillcast's need: one-shot structured generation, apart from the chat loop.

## 8. Terms of use: the finding that threatens a map decision

Exact quotes:

1. Agent SDK [overview](https://code.claude.com/docs/en/agent-sdk/overview) and [quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart):
   > Unless previously approved, Anthropic does not allow third party developers to offer claude.ai login or rate limits for their products, including agents built on the Claude Agent SDK. Use the API key authentication methods described in the Quickstart instead.

2. Claude Code [Legal and compliance → Authentication and credential use](https://code.claude.com/docs/en/legal-and-compliance):
   > **OAuth authentication** is intended exclusively for purchasers of Claude Free, Pro, Max, Ultra, Team, and Enterprise subscription plans and is designed to support ordinary use of Claude Code and other native Anthropic applications.
   >
   > **Developers** building products or services that interact with Claude's capabilities, including those using the Agent SDK, should use API key authentication through Claude Console or a supported cloud provider. Anthropic does not permit third-party developers to offer Claude.ai login into their own applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of their users. Moreover, developers may not collect, store, or intermediate Claude.ai credentials or session tokens — sign-in to a Claude account must complete through Anthropic's own flow.
   >
   > … Nor does it prevent an end user from signing in to the unmodified Claude Code binary with their own Claude subscription, including where a platform hosts Claude Code as described under *Can customers offer Claude Code in their products?* above.
   >
   > Anthropic reserves the right to take measures to enforce these restrictions and may do so without prior notice.

3. Same page, **Can customers offer Claude Code in their products?**:
   > **The Claude Code binary must not be modified.** … customers may not remove, disable, or restrict any authentication method built into it (including methods that permit signing in with a Claude account or the user's own API key).
   >
   > **Customers may not pay for, resell, or intermediate Claude usage on their end users' behalf.** Each end user must authenticate with their own Anthropic API key, Claude subscription plan credentials, or 3P inference provider credential … That usage is billed directly to the end user under their own agreement with Anthropic …

4. Same page, Acceptable use:
   > Advertised usage limits for Pro, Max, and Ultra plans assume ordinary, individual usage of Claude Code and the Agent SDK.

5. [Consumer Terms](https://www.anthropic.com/legal/consumer-terms) (effective Oct 8, 2025), §3, among the things you may not do:
   > Except when you are accessing our Services via an Anthropic API Key or where we otherwise explicitly permit it, to access the Services through automated or non-human means, whether through a bot, script, or otherwise.

6. Agent SDK overview, License and terms: use of the SDK "is governed by Anthropic's Commercial Terms of Service, including when you use it to power products and services that you make available to your own customers".

**Reading.** Skillcast is a third-party developer product built on the Agent SDK, and it would spend the user's claude.ai plan limits. Quote 1 is the most specific text on that exact pattern, and it says no unless Anthropic has approved it. Two things argue the other way:

- Quotes 2 and 3 carve out an end user signing in to the *unmodified Claude Code binary* with their own subscription, where usage is billed to them and not intermediated. Skillcast's design fits those facts: it runs locally, spawns the user's own `claude`, never handles credentials, and Xolace does not pay for or resell tokens.
- T3 Code ships exactly this pattern on the Agent SDK. Its FAQ says: "We work with all of the labs and T3 Code is within the TOS of Claude Code, Codex, and Google Antigravity" (`docs/user/faq.md:50-52`). That suggests an arrangement, which Skillcast does not have.

**Branding** (overview). A product may say "Claude Agent" or "{YourAgentName} Powered by Claude". "Claude Code" or "Claude Code Agent" are "Not permitted". The legal page allows saying in plain text that the product "runs Claude Code".

**Options for the map** (not decided here):

1. **Ask Anthropic before the beta.** The docs offer "previously approved" and "contact sales" for "questions about permitted authentication methods". Ask for written confirmation that a local CLI spawning the user's unmodified `claude` on their own subscription is allowed.
2. **Build to the carve-out regardless:**
   - spawn the user's installed `claude` through `pathToClaudeCodeExecutable`, never the bundled binary, and never patch it;
   - never read credential files or the Keychain (use `claude auth status` / `accountInfo()` only);
   - never proxy requests;
   - name the product without "Claude Code".
3. **Bring the API-key path forward** from post-MVP, as at least a supported mode. The SDK uses `ANTHROPIC_API_KEY` from the user's environment with no code changes, and its terms are unambiguous. This hedges against a "no" or an enforcement change.

## Open items for #11 (generation spike)

- Success rate of `outputFormat` plus Zod on several real Skills.
- How often the repair loop is needed.
- Whether the output cap truncates big Courses, which would mean switching to per-Module generation.
- Run time.
- What `modelUsage` and `rate_limit_event` look like on a subscription run.
- Whether classifying the Skill type in the same run hurts reliability.

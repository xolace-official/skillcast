# Can `codex exec` meet the generation contract of `claude -p`?

Research for wayfinder ticket #26. It checks each part of the generation contract that [ADR 0001](../adr/0001-generate-through-the-users-own-claude-binary.md) fixes for `claude -p` against the OpenAI Codex CLI (`codex exec`). The goal is to shape the provider adapter seam, not to build the Codex adapter.

Sources, as of 17 Dec 2026:

- **Source code:** the `openai/codex` repo at tag `rust-v0.178.0` (15 Dec 2026, the latest stable). Minimum versions come from bisecting the stable `rust-v*` tags.
- **Local help:** `codex exec --help` and `codex login status --help` from the installed `codex-cli 0.144.5`. No generation was run.
- **OpenAI docs and terms:** each is linked where it is used.

## Short answer

Mostly yes, with three gaps the adapter has to handle itself:

1. **The Course schema must be rewritten.** OpenAI strict mode rejects `oneOf`. The block union must be sent as `anyOf`.
2. **Codex has no "no tools" switch.** The adapter can turn off the risky tools and lock the sandbox to read-only, but some built-in tools stay.
3. **The JSONL result has no model field.** It reports usage but not the model that answered.

The system prompt can be replaced, but it goes to the model as a developer message, and Codex adds context of its own around it. The minimum version for the whole contract is **0.122.0** (20 Apr 2026), set by `--ignore-user-config`.

On terms, driving the user's own `codex` binary is the path OpenAI itself uses: its official TypeScript SDK spawns `codex exec` with the user's saved sign-in. No OpenAI text forbids a third-party CLI from doing the same on a ChatGPT sign-in. No text expressly allows it either. The consumer Terms of Use clause against "programmatically extract[ing] … Output" is the one open risk.

| Contract part | `codex exec` flag | Since | Limits |
|---|---|---|---|
| Prompt on stdin | no `PROMPT` argument, or `-` | 0.0.2505301630 (May 2025) | If a `PROMPT` argument is also given, stdin is appended as a `<stdin>` block. Pass no argument. |
| Replaced system prompt | `-c model_instructions_file="/abs/path"` (or `-c instructions="…"`) | 0.88.0 (21 Jan 2026) under this name. It was `experimental_instructions_file` before. | Replaces Codex's built-in base instructions, but they are sent as the first **developer** message, not a system prompt. Codex still adds permission, environment, `AGENTS.md`, skills and apps context, and some of it can be turned off (see below). In 2025, ChatGPT sign-in rejected custom instructions with `400 Instructions are not valid` ("by design", per an OpenAI maintainer). There are no reports of that since Dec 2025, but it is unconfirmed on a ChatGPT sign-in today. |
| No tools | none. Best effort: `--sandbox read-only` (the exec default), `--disable shell_tool`, `--disable view_image`, `-c web_search="disabled"`, `-c tools.update_plan.enabled=false` | `--disable` 0.47.0, `shell_tool` 0.59.0, `web_search` modes 0.82.0 | `apply_patch` comes from the model catalog and cannot be removed. The read-only sandbox blocks its writes. Feature names change between versions. |
| No user settings or MCP servers | `--ignore-user-config` (skips `$CODEX_HOME/config.toml`, where `mcp_servers` live), `--ignore-rules`, run in an empty temporary folder with `--skip-git-repo-check`, `-c project_doc_max_bytes=0` | 0.122.0 (20 Apr 2026) | System, cloud-managed and admin `requirements` layers still apply. A project `.codex/config.toml` is only read from the cwd, so the empty folder avoids it. |
| Structured output against the Course schema | `--output-schema <FILE>`, sent as `text.format = {type: "json_schema", strict: true}` | 0.41.0 (24 Sep 2025) | OpenAI strict subset. `oneOf` is **rejected** (`400 invalid_json_schema`). `pattern`, `minItems`, `const`, `enum`, `type: [x, "null"]` and `minimum`/`maximum` are supported. Every property must be in `required`, and every object needs `additionalProperties: false`. The root must be an object. Limits: 10 nesting levels, 5,000 properties, 1,000 enum values. The result is a JSON **string** in the last agent message (also written by `-o FILE`), not a parsed object. |
| No saved session | `--ephemeral` | 0.99.0 (11 Feb 2026) | No rollout files. Project trust is still persisted only if `--trust` is passed, and `--trust` cannot be combined with `--ignore-user-config`. |
| JSON result with usage and model | `--json` (JSONL events) | 0.43.0 (1 Oct 2025) in the current `thread.*`/`turn.*`/`item.*` form. An older `--json` with a different format dates from 0.8.0. | `turn.completed.usage` has `input_tokens`, `cached_input_tokens`, `cache_write_input_tokens`, `output_tokens` and `reasoning_output_tokens`. There is **no model field and no cost**. The model appears only in the stderr header of the non-JSON mode (`model: …`), or in a `model rerouted: A -> B` error item. |
| Sign-in check that tells subscription from API key | `codex login status` | 0.11.0 (1 Aug 2025) | Plain text on **stderr**, no `--json`. Exit 0 when signed in, 1 when not. The lines are: `Logged in using ChatGPT`, `API key configured - sk-…`, `Logged in using access token`, `Logged in using personal access token`, `Logged in using Amazon Bedrock …`, `Not logged in`. It **ignores the `CODEX_API_KEY` env var**, which `codex exec` uses before any saved sign-in. |

## Each part in detail

### Prompt on stdin

The `PROMPT` argument doc says: "If not provided as an argument (or if `-` is used), instructions are read from stdin. If stdin is piped and a prompt is also provided, stdin is appended as a `<stdin>` block" ([`exec/src/cli.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/exec/src/cli.rs)). The [non-interactive docs](https://learn.chatgpt.com/docs/non-interactive-mode) say the same (`cat prompt.txt | codex exec -`). This matches `claude -p` with the prompt on stdin.

### A replaced system prompt

- **Config keys:** `model_instructions_file` (a path) and `instructions` (a string) set the base instructions. They replace Codex's bundled prompt: `base_instructions.or(file_base_instructions).or(cfg.instructions)` in [`core/src/config/mod.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/core/src/config/mod.rs). The `config_toml.rs` doc on the key says users are "STRONGLY DISCOURAGED" from it.
- **How they reach the model:** in 0.178.0 the request has no top-level `instructions` field. Base instructions go in as the first `role: "developer"` input item (`BaseInstructionsFragment` in [`core/src/client.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/core/src/client.rs) and `core/src/context/base_instructions.rs`). So the user's instructions replace Codex's own, but they are not a system prompt in the Anthropic sense. Whatever the OpenAI backend puts above them stays. Issue [openai/codex#38355](https://github.com/openai/codex/issues/38355) (Aug 2026) shows the same additive behaviour under "Responses Lite".
- **Other context Codex adds:** a permissions block, environment context, the project and global `AGENTS.md`, skills, apps and the collaboration mode. Several have off switches in `config_toml.rs`: `include_permissions_instructions`, `include_apps_instructions`, `include_collaboration_mode_instructions`, `include_environment_context` (all `-c key=false`), and `project_doc_max_bytes=0`. The keys are defined in [`config/src/config_toml.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/config/src/config_toml.rs).
- **ChatGPT sign-in risk:** in 2025, a custom base prompt on ChatGPT sign-in failed with `400 {"detail":"Instructions are not valid"}`. OpenAI's maintainer called this "by design, custom instructions are supported when using the API key" ([#4433](https://github.com/openai/codex/issues/4433), [#7973](https://github.com/openai/codex/issues/7973), Dec 2025). No issue reports that error in 2026. [#41678](https://github.com/openai/codex/issues/41678) (Aug 2026) describes a ChatGPT-account user running with `model_instructions_file` set and no error. That points to the restriction being gone, but it is not proof. **One cheap probe call on a ChatGPT sign-in should confirm it before the adapter relies on it.**

### No tools, no user settings or MCP servers

- **No tools.** Codex has no equivalent of `--tools ""`. Tools are put together in [`core/src/tools/spec_plan.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/core/src/tools/spec_plan.rs) from feature flags and the model catalog:
  - These can be turned off: `shell_tool`, `view_image`, `web_search` and `update_plan`, plus several features that are off by default.
  - `apply_patch` is added whenever the model's catalog entry has `apply_patch_tool_type`, and no flag removes it.
  - `codex exec` runs in a read-only sandbox by default ([non-interactive docs](https://learn.chatgpt.com/docs/non-interactive-mode)). With an empty temporary folder as the cwd, a stray tool call can at worst read files or fail to write.
  - Strict structured output only constrains the **final** message. A model that calls tools first still spends turns.
- **No user settings or MCP servers.** `--ignore-user-config` swaps the user config layer for an empty table (`load_user_config_layer` in [`config/src/loader/mod.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/config/src/loader/mod.rs)). That drops the user's `mcp_servers`, `model`, `profile` and features. Auth still comes from `CODEX_HOME`.
  - **Still applied:** the system config, cloud-managed config and admin `requirements`. This is the same as the claude path, where managed policy also applies.
  - **Project config:** a project `.codex/config.toml` and `AGENTS.md` are found from the cwd, so an empty temporary folder avoids them. Codex refuses to run outside a Git repo unless `--skip-git-repo-check` is passed.
  - **Rules:** `--ignore-rules` skips the user's and the project's execpolicy `.rules` files.

### Structured output against the Course schema

- **What is sent:** `--output-schema FILE` reads the file as JSON with no changes (`load_output_schema` in [`exec/src/lib.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/exec/src/lib.rs)). It is sent as `text.format = {type: "json_schema", name: "codex_output_schema", strict: true, schema}` (`create_text_param_for_request` in [`codex-api/src/common.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/codex-api/src/common.rs)). `strict` is true for exec sessions. So the [OpenAI Structured Outputs supported subset](https://developers.openai.com/api/docs/guides/structured-outputs#supported-schemas) applies in full.
- **The Course schema** is `z.toJSONSchema(GeneratedCourse, { target: "draft-7" })` from the #11 spike. Checked against that subset:

| Course schema feature | Strict mode |
|---|---|
| `oneOf` (the `Block` discriminated union) | **Not supported.** OpenAI staff, Sep 2026: "Structured Outputs currently supports `anyOf`, but not `oneOf`" ([openai/openai-openapi#583](https://github.com/openai/openai-openapi/issues/583)). The error is `Invalid schema for response_format …: 'oneOf' is not permitted.` (`400 invalid_json_schema`). **Fix:** emit `anyOf`. Each branch has a distinct `kind` `const`, so `anyOf` accepts exactly the same documents. The Zod output can be rewritten, or the union built with `z.union`. |
| `pattern` (slug regex `^[a-z0-9]+(-[a-z0-9]+)*$`) | Supported, though not for fine-tuned models. |
| `minItems: 1` (8 places) | Supported, though not for fine-tuned models. |
| `additionalProperties: false` on every object | Required. Zod already emits it everywhere. |
| All properties `required` | Required. Already true: nullable `caption` is `type: ["string","null"]` and required, which is the documented pattern. |
| `enum`, `const`, `description` | Supported. |
| `minimum`/`maximum` (±2^53−1 on integers, from `z.number().int()`) | Supported keywords. |
| `$schema` at the root | Not in the documented subset. Safest to strip it before writing the file (unverified either way). |
| Depth and size | About 5 object levels (Course > Module > Lesson > Block > SourceRef), 9 counting arrays. The limit is 10. Property count and enum values are far below their limits. |

- **Known risks:**
  - Long schemas with string constraints have made some models stall or stop at `max_output_tokens` ([#54285](https://github.com/openai/codex/issues/54285), Oct 2026). Constraints like `pattern` should be kept to what matters.
  - With an active goal, `codex exec --output-schema` can run a second turn without the schema and still exit 0 ([#68587](https://github.com/openai/codex/issues/68587), 0.178.0). The adapter should not enable goals.
  - Unlike `claude -p`, Codex does not re-prompt on a schema mismatch. Strict decoding makes the output match unless it is cut off. Cross-field checks (`checkCourse()`) still run in the CLI as before.
  - The structured result is the final `agent_message` text, a JSON string, in `item.completed` (and in the `-o` file). The adapter must parse it.

### No saved session

`--ephemeral`: "Run without persisting session files to disk" (`exec/src/cli.rs`, since 0.99.0). The docs add that "project trust still persists". That happens only through `--trust`, which the adapter never passes, and `--trust` is rejected together with `--ignore-user-config` (`exec/src/lib.rs`). `--ephemeral` also cannot be combined with `--worktree`. Like the claude path, the adapter would make any repair as a fresh call, never `codex exec resume`.

### JSON result carrying usage and the model used

- **Events:** `--json` prints JSONL events: `thread.started {thread_id}`, `turn.started`, `item.started|updated|completed`, `turn.completed {usage}`, `turn.failed {error}` and `error` ([`exec/src/exec_events.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/exec/src/exec_events.rs), [docs](https://learn.chatgpt.com/docs/non-interactive-mode)).
- **Usage:** `Usage` = `input_tokens`, `cached_input_tokens`, `cache_write_input_tokens`, `output_tokens`, `reasoning_output_tokens`.
- **No model:** the JSONL processor's `print_config_summary` emits only `thread.started` ([`event_processor_with_jsonl_output.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/exec/src/event_processor_with_jsonl_output.rs)). The `model:` line is printed only by the human-output processor, to stderr, along with a single blended "tokens used" total. A server-side reroute shows in JSONL only as an error item `model rerouted: A -> B (reason)`.
- **No cost or budget:** there is no `total_cost_usd` and no `--max-budget-usd` equivalent.
- **Adapter choices for recording the model:**
  - (a) Pass `-m` explicitly. This breaks ADR 0001's "default model, no `--model`" rule for this provider.
  - (b) Run without `--json`, read `model:` from the stderr header, and get the Course from `-o FILE`. This loses the token breakdown.
  - (c) Read the default model from the user's config. This is fragile.
  - This is the one result field Codex does not match.

### Sign-in status that tells a subscription from an API key

- **Output:** `codex login status` prints one line to stderr and exits 0, or 1 when not logged in or on error (`run_login_status` in [`cli/src/login.rs`](https://github.com/openai/codex/blob/rust-v0.178.0/codex-rs/cli/src/login.rs)). The lines:
  - ChatGPT (subscription): `Logged in using ChatGPT`
  - API key: `API key configured - <masked>` plus a notice
  - Others: access token, personal access token, two Amazon Bedrock modes, `Not logged in`
- **Parsing:** there is no JSON output, so the adapter must match these strings, which is version-fragile. The [auth docs](https://learn.chatgpt.com/docs/auth) only say it shows "the active authentication method".
- **Gap:** status calls `load_auth(enable_codex_api_key_env = false)`, but `codex exec` starts with `enable_codex_api_key_env: true`, and that env key "takes precedence over any other auth method" (`login/src/auth/manager.rs`). If `CODEX_API_KEY` is set, status can say `Logged in using ChatGPT` while exec bills the API key. The adapter must check `CODEX_API_KEY` (and `CODEX_ACCESS_TOKEN`) in the environment itself, then warn and confirm as ADR 0001 does for API keys.
- **Billing:** [auth docs](https://learn.chatgpt.com/docs/auth): API key sign-in "uses standard API pricing instead of included ChatGPT plan credits".

## Terms: may a third-party CLI drive `codex exec` on the user's ChatGPT sign-in?

No OpenAI text forbids it, and OpenAI does the same thing itself.

- **What allows it:**
  - The Codex CLI is open source under Apache-2.0 (`LICENSE` in openai/codex).
  - OpenAI's own TypeScript SDK `@openai/codex-sdk` "wraps the `codex` CLI… It spawns the CLI and exchanges JSONL events" by running `codex exec --experimental-json` with whatever sign-in the CLI has saved ([`sdk/typescript`](https://github.com/openai/codex/tree/rust-v0.178.0/sdk/typescript)).
  - The [non-interactive docs](https://learn.chatgpt.com/docs/non-interactive-mode) say `codex exec` "reuses saved CLI authentication" by default. They call ChatGPT-managed auth in automation an advanced option "for users who need ChatGPT/Codex rate limits". That is a caution, not a ban.
  - In 2026 OpenAI also started **Sign in with ChatGPT** for third-party apps. Plan usage is "available to open-source projects, personal projects that run locally, and selected private apps". Paid or hosted apps must "join the waitlist" ([cookbook article](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt.md)). That shows OpenAI accepts outside tools spending a user's plan, within a program.
- **What is restrictive:**
  - The consumer [Terms of Use](https://openai.com/policies/terms-of-use/) (effective 1 Jan 2026) forbid users to "Automatically or programmatically extract data or Output" and to "circumvent any rate limits or restrictions", and they forbid sharing account credentials.
  - The [auth docs](https://learn.chatgpt.com/docs/auth) recommend API keys "for programmatic Codex CLI workflows, such as CI/CD jobs".
  - Nothing in OpenAI's text names a third-party product driving the user's own `codex` on their own machine, either to allow or to forbid it.
- **Reading:**
  - Running the user's unmodified `codex` locally, without reading or moving its credentials, is the same pattern as OpenAI's SDK. It is closer to allowed than the claude case, where Anthropic's terms name third-party products.
  - The "programmatically extract Output" clause is the open risk. It is aimed at scraping ChatGPT, but its wording is broad.
  - Skillcast is a hosted, eventually paid product. The Sign in with ChatGPT program, with its waitlist for paid or hosted apps, is the sanctioned route if OpenAI objects.
  - As with Anthropic, ask OpenAI for written confirmation before a public release.

## What this means for the adapter seam

- **Per-provider schema:** the Course JSON Schema needs a provider-specific transform (`oneOf` to `anyOf`, strip `$schema`) before it is written to a temporary file for `--output-schema`. The schema itself does not change.
- **Narrower "no tools" guarantee:** the seam should state it as "no writes, no network tools", not "zero tools".
- **Model and usage:** the provider result type should make `model` optional, or let the provider supply it from its own call arguments.
- **Sign-in checks:** they are per provider (claude JSON, codex stderr text plus an env check) and should return the same {subscription | api-key | other | signed-out} value.
- **Minimum version:** set the Codex floor to 0.122.0. To confirm on the first real run: a custom `model_instructions_file` on a ChatGPT sign-in, and an `anyOf` Course schema accepted end to end.

# Generate Courses by running the user's own `claude` binary

The CLI generates every Course by running the user's own, unmodified `claude` binary in print mode: `claude -p` with `--json-schema`, `--output-format stream-json` (with `--verbose` and `--include-partial-messages`, which it needs), `--system-prompt`, `--tools ""`, `--setting-sources ""`, `--strict-mcp-config`, `--no-session-persistence` and `--max-budget-usd`, with the prompt on stdin, run in an empty temporary folder. It does not depend on `@anthropic-ai/claude-agent-sdk` or call the Messages API. Skillcast never reads, stores or passes a model credential: whatever sign-in the user's `claude` already has is the one used. We chose this because Anthropic's terms forbid third-party products from offering claude.ai login "including agents built on the Claude Agent SDK". The same terms carve out "an end user signing in to the unmodified Claude Code binary with their own Claude subscription", and running the user's own binary sits closest to that carve-out.

## Considered Options

- **Agent SDK with `pathToClaudeCodeExecutable`** (what T3 Code does). Technically equivalent, but the SDK is named in the prohibition. Boris Cherny's tweet of 3 Apr 2026 says subscriptions can be used by "personal local tools that use or wrap ... Claude Code headless and Agent SDK", so the SDK is an acceptable swap later if print mode proves limiting. That tweet is informal and speaks of *personal* tools, so it doesn't replace written approval.
- **User's own API key through the Messages API.** Clean on terms, but it drops the bring-your-own-subscription premise. It stays available anyway: if the user's `claude` is signed in with an API key, the same code path uses it.

## Consequences

- Before generating, a small call with the same flags and its own `--json-schema` lists the Topics a developer could learn from the Skill. It decides whether the CLI warns or stops, and its Topics go into the generation prompt.
- One call generates the whole Course on the user's default model. The CLI passes no `--model` and records the model `claude` reports.
- A call succeeds only when it exits 0, `is_error` is false and `structured_output` is present. `claude` itself re-prompts when the output doesn't match the schema, re-emitting the whole Course each time. A run cut off at the output-token limit (exit 1, `is_error: true`, though `subtype` still says `success`) is reported to the user, never retried.
- The stream is used only to show progress. The Course is taken from the final `result` event's `structured_output`, never pieced together from partial output.
- When `checkCourse()` finds errors, the CLI makes at most one repair: a fresh call carrying the previous Course and the problems. It never uses `--resume`, which needs a saved session, and a saved session keeps the Skill's full text in the user's `~/.claude/projects`.
- Before generating, the CLI checks `claude --version` against a minimum of 2.1.205 (the first version where an invalid `--json-schema` fails loudly instead of returning plain text) and reads `claude auth status --json`. A subscription goes ahead. An API key, token or cloud provider (Bedrock, Vertex, Foundry) is shown to the user, with a warning that it bills that account, and needs a confirmation or `--yes`. Not installed, not signed in or too old stops with the exact command to fix it. The CLI never strips the user's environment to force the subscription.
- Never pass `--bare`: it disables OAuth, so subscription users couldn't sign in.
- Skillcast has no `--api-key` flag and no key in its config.
- Written confirmation is requested from Anthropic now. The closed allowlist beta does not wait for it; any public release (App Store listing, open signups) does. If Anthropic says no, the fallback is to keep this path but accept only API-key sign-in, and Codex becomes the urgent second provider.
- "Claude" never appears in a name we ship: product, CLI binary, npm package or app. It may appear in descriptive copy ("works with your Claude Code sign-in").

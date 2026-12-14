# Where Skills live on disk, and how they link their Source files

Research for [#3](https://github.com/xolace-official/skillcast/issues/3) (map: [#1](https://github.com/xolace-official/skillcast/issues/1)). Terms follow `GLOSSARY.md`: a **Skill** is a SKILL.md plus the files it links to; a **Source file** is one file inside a Skill.

Checked on 2026-12-14 against Claude Code 2.1.347, codex-cli 0.144.5, and `openai/codex` at commit `1163f0b`.

## Sources

| Tag | Source |
| --- | --- |
| [CC-skills] | Claude Code docs, Skills: https://code.claude.com/docs/en/skills |
| [CC-manifest] | Claude Code docs, Plugin manifest reference: https://code.claude.com/docs/en/plugins-reference |
| [CC-loading] | Claude Code docs, Plugin loading reference: https://code.claude.com/docs/en/plugins/loading |
| [Spec] | Agent Skills specification: https://agentskills.io/specification |
| [Codex-docs] | Codex docs, Build skills: https://learn.chatgpt.com/docs/build-skills (redirect from developers.openai.com/codex/skills) |
| [Codex-roots] | `openai/codex` `codex-rs/ext/skills/src/host_roots.rs` (where Codex looks) |
| [Codex-walk] | `openai/codex` `codex-rs/ext/skills/src/loader/discovery.rs` and `loader/mod.rs` (how it walks a root) |
| [Codex-merge] | `openai/codex` `codex-rs/ext/skills/src/loader/host_merge.rs` (dedupe and ordering) |
| [Codex-parse] | `openai/codex` `codex-rs/skills/src/parser.rs` (frontmatter rules) |
| [Codex-proto] | `openai/codex` `codex-rs/exec-server-protocol/src/protocol.rs` (plugin manifest paths) |
| [skills-cli] | `vercel-labs/skills` README and `docs/agents.md`, `docs/commands.md` (the `npx skills` installer) |
| [Local] | A real developer machine with Claude Code, Codex and `npx skills` installed: 1,528 SKILL.md files surveyed across `~/.agents/skills`, `~/.codex/skills`, and `~/.claude/plugins/cache` |

## 1. Where Skills live

### Claude Code

| Scope | Path | Notes |
| --- | --- | --- |
| Personal (global) | `~/.claude/skills/<skill>/SKILL.md` | [CC-skills] |
| Project | `.claude/skills/<skill>/SKILL.md`, in the start directory **and every parent up to the repo root** | [CC-skills]. In a worktree, the search stops at the worktree root and falls back to the main checkout's project Skills when the worktree has none. |
| Nested (monorepo) | `<subdir>/.claude/skills/<skill>/SKILL.md` below the start directory | Loaded lazily, when Claude first touches a file in that subdir [CC-skills]. |
| Enterprise | `.claude/skills/` inside the managed-settings directory, e.g. `/etc/claude-code/.claude/skills/` on Linux | [CC-skills] |
| `--add-dir` | `.claude/skills/` in each added directory | [CC-skills] |
| claude.ai sync | `~/.claude/skills/synced/<uuid>/<skill>/SKILL.md` | Download-only, reserved folder name, invoked as `anthropic-skills:<name>` [CC-skills]. [Local] shows a `manifest.json` next to the Skill folders. |
| Plugin | `<plugin-root>/skills/<skill>/SKILL.md`, plus any dirs listed in `plugin.json` `"skills"` | Discussed below. |
| Legacy commands | `.claude/commands/<name>.md`, `~/.claude/commands/` | Single-file, no linked files; a Skill wins over a command of the same name [CC-skills]. |

**Plugins on disk.** Marketplace plugins are copied to `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/` (the root moves if `CLAUDE_CODE_PLUGIN_CACHE_DIR` is set). `~/.claude/plugins/installed_plugins.json` records each install's `scope` (`user`/`project`/`local`), `installPath`, `version` and `projectPath` [CC-loading]. Whether a plugin is *on* comes from `enabledPlugins` merged across `~/.claude/settings.json`, `.claude/settings.json`, `.claude/settings.local.json`, `--settings` and managed settings, highest source wins per key [CC-loading].

Things a scanner must not get wrong about the plugin cache:
- **Old versions linger.** Updating writes `.orphaned_at` into the old version dir and deletes it 14 days later [CC-loading]. [Local] shows several versions of one plugin side by side. Globbing `cache/*/*/*/skills` finds stale copies; read `installed_plugins.json` to pick the live `installPath`.
- **Project-scoped installs.** An install with `scope: "project"` applies only when cwd is inside its `projectPath` [Local, installed_plugins.json].
- **Skills are not always at `skills/<name>/`.** `plugin.json` `"skills"` takes a path or array of paths; each is a dir of `<name>/SKILL.md` folders or one folder holding `SKILL.md` directly, and it *adds to* the default `skills/` scan [CC-manifest]. [Local]: `mattpocock-skills` lists `./skills/engineering/research` and similar two-level paths. A plugin with a root `SKILL.md`, no `skills/` and no `"skills"` key is a single Skill [CC-manifest].
- **Skills-dir plugins.** A folder under `~/.claude/skills/` or `.claude/skills/` that contains `.claude-plugin/plugin.json` loads as plugin `<name>@skills-dir` [CC-loading].
- Plugin Skills are namespaced `plugin-name:skill-name` (the last segment is the frontmatter `name` if set) [CC-skills].

### Codex

Order as Codex builds it [Codex-roots]; every root is walked the same way (see section 4):

| Scope | Path | Notes |
| --- | --- | --- |
| Repo | `.agents/skills/` in **every directory from cwd up to the project root** | Project root = nearest ancestor with a marker from `project_root_markers`, default `[".git"]` [Codex-roots], [Codex-docs] |
| Repo | `.codex/skills/` (the project config folder) | [Codex-roots] |
| User | `~/.agents/skills/` | The documented user path [Codex-docs], [Codex-roots] |
| User (deprecated) | `$CODEX_HOME/skills/` = `~/.codex/skills/` | "Deprecated user skills location, kept for backward compatibility" [Codex-roots]. Still populated in practice [Local]. |
| System | `~/.codex/skills/.system/` | Bundled Skills (`skill-creator`, `skill-installer`, `imagegen`, ...) [Codex-docs], [Local]. Note it sits *inside* the deprecated user root but is hidden, so the user walk skips it. |
| Admin | `/etc/codex/skills/` | [Codex-docs], [Codex-roots] |
| Plugin | `~/.codex/plugins/cache/<marketplace>/<plugin>/<version>/skills/<skill>/SKILL.md` | [Local]. Manifest found at `.codex-plugin/plugin.json`, else `.claude-plugin/plugin.json`, else `.cursor-plugin/plugin.json` [Codex-proto]; plugin Skills are namespaced `plugin:skill` [Codex-walk]. Enabled plugins are listed as `[plugins."name@marketplace"]` in `~/.codex/config.toml` [Local]. |

Per-Skill disable: `[[skills.config]]` in `~/.codex/config.toml` with `path` or `name` plus `enabled = false` [Codex-docs].

### The `.agents/` convention

- `.agents/skills/` (project) and `~/.agents/skills/` (user) are **Codex's native paths** [Codex-docs], and the shared target for many other agents (Cline, Warp, Zed, Gemini CLI, Copilot, Cursor at project level, ...) [skills-cli `docs/agents.md`].
- **Claude Code does not read `.agents/` at all** [CC-skills]. Claude sees those Skills only through symlinks.
- The `npx skills` installer (vercel-labs/skills) puts the canonical copy in `.agents/skills/<name>` (or `~/.agents/skills/<name>` with `-g`) and by default **symlinks** each agent's dir to it, e.g. `.claude/skills/<name> -> ../../.agents/skills/<name>`; `--copy` makes copies instead [skills-cli]. It records installs in `skills-lock.json` (project) / `~/.agents/.skill-lock.json` (global) with `source`, `skillPath`, `commit` and a folder hash [skills-cli], [Local].
- [Local]: all 31 symlinked entries in `~/.claude/skills` point into `~/.agents/skills`; all 317 symlinked entries across ~40 project `.claude/skills` dirs point to `../../.agents/skills/<name>` in the same repo. So the same Skill commonly shows up **twice** (once per agent dir) with one real path.
- The Agent Skills spec itself defines only the folder format, not install locations [Spec].

## 2. SKILL.md format

**Agent Skills spec** [Spec] (the portable baseline):
- YAML frontmatter between `---` lines, then Markdown.
- `name` (required): 1-64 chars, `a-z`, `0-9`, `-` only, no leading/trailing or doubled hyphen, **must match the parent directory name**.
- `description` (required): 1-1024 chars, says what and when.
- Optional: `license`, `compatibility` (≤500 chars), `metadata` (string map), `allowed-tools` (experimental).
- Keep SKILL.md under 500 lines / ~5,000 tokens; push detail into other files.

**Claude Code** is looser [CC-skills]:
- `name` is optional and **defaults to the directory name**; lowercase letters and hyphens. Unparseable YAML still loads the Skill with no fields; unknown keys are ignored.
- `description` is recommended, not required; with `when_to_use` it is cut at 1,536 chars in the listing.
- Many Claude-only keys: `when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation`, `user-invocable`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context`, `agent`, `background`, `hooks`, `paths`, `shell`, plus spec fields.
- Body supports substitutions (`$ARGUMENTS`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PLUGIN_ROOT}`, ...) and `` !`cmd` `` shell injection that runs at invocation.

**Codex** [Codex-parse], [Codex-docs]:
- `name` defaults to the directory name if missing, max 64 chars; `description` required and non-empty; optional `metadata.short-description`.
- Tries to repair unquoted colons in scalar fields before failing.
- Extra per-Skill metadata lives in `agents/openai.yaml` (UI, `policy.allow_implicit_invocation`, tool deps) [Codex-docs], [Codex-walk].

**In the wild** [Local, 1,528 files]: all have `name` and `description`; next most common are `version` (285), `triggers` (217), `metadata` (138), `allowed-tools` (126), `license` (112), `user-invocable` (109). **The directory name and `name` disagree in practice**: `connect-chrome` declares `name: open-gstack-browser`; `gstack`, `gstack.bak` and `_gstack-command` all declare `name: gstack`; `gstack.bak` is not a valid spec name at all.

## 3. How SKILL.md references other Source files

- **Spec**: relative paths from the Skill root, conventional dirs `scripts/` (run, not read), `references/` (read on demand), `assets/` (templates, images, data); keep references one level deep [Spec].
- **Claude Code**: relative Markdown links, e.g. `[reference.md](reference.md)`; Claude reads them "only when needed" [CC-skills]. `${CLAUDE_SKILL_DIR}/scripts/...` is also used [CC-skills].
- **What real Skills do** [Local]:
  - Markdown links to relative paths: ~860 across the corpus, mostly `references/...` (509) and `./...` (279).
  - **Plain-text paths in backticks**, e.g. `` `references/foo.md` ``: ~1,540, as common as links. A link-only parser misses half of them.
  - `${CLAUDE_SKILL_DIR}/...` (66) and `${CLAUDE_PLUGIN_ROOT}/...` (3).
  - **Links that leave the Skill folder**: 42 `../` links, e.g. `../argent-create-e2e/references/e2e-yaml.md#directives` or `../diagnosing-experiment-results/SKILL.md`, i.e. into a sibling Skill. Links also carry `#anchors`.
  - Folder contents seen next to SKILL.md: `agents/` (225, Codex metadata), `references/` (185), `SKILL.md.tmpl` (108, a build template), `evals/` (59), `scripts/` (44), `sections/`, `assets/`, `templates/`, `LICENSE*`, `bin/`, `dist/`, even `package.json`. Much of it is not content a Course should teach.
- **Symlinks inside a Skill**: [Local] `~/.claude/skills/cso/` contains only symlinks: `SKILL.md -> ~/.claude/skills/gstack/cso/SKILL.md` and `sections -> .../gstack/cso/sections`. Claude Code "reads SKILL.md from the target" [CC-skills]. Plugin symlinks may not leave the plugin root, except links between plugins in one marketplace [CC-loading].
- A Skill folder can contain **other Skills**: `~/.claude/skills/gstack/` holds 54 nested `*/SKILL.md` folders [Local].

## 4. What each agent scans, and how they treat collisions

| | Claude Code | Codex |
| --- | --- | --- |
| Depth per root | One level: `<root>/<skill>/SKILL.md` [CC-skills] | Recursive walk up to depth 6, max 2,000 dirs per root, **hidden dirs pruned**, dir symlinks followed [Codex-walk]. Plugin roots: depth 2. |
| Symlinked Skill folders | Followed; a target reached from several locations loads once [CC-skills] | Followed [Codex-docs], [Codex-walk] |
| Same name, different scopes | Enterprise > personal > project; a Skill overrides a bundled Skill [CC-skills] | **Not merged; both appear** [Codex-docs]. Deduped only by SKILL.md path; sorted Repo, User, System, Admin, then name, then path [Codex-merge] |
| Nested vs root project Skill | Both load; `/deploy` = root, `/apps/web:deploy` = nested [CC-skills] | Both appear |
| Plugin Skills | Namespaced `plugin:skill`, never collide [CC-skills] | Namespaced `plugin:skill` [Codex-walk] |

Note the Codex depth-6 walk would pick up every nested Skill inside `gstack/`; Claude Code's one-level scan does not.

## 5. What this means for the Skillcast CLI

These are the facts later decisions need; they are recommendations, not decisions.

**Roots to scan for the picker** (in this order, labelled by agent and scope):
1. Project: walk from cwd up to the git root, collecting `.claude/skills/` and `.agents/skills/` in each directory, plus `.codex/skills/` at the root.
2. Global: `~/.claude/skills/` (skip `synced/` or treat it as its own scope), `~/.agents/skills/`, `~/.codex/skills/` (skip `.system/`).
3. Plugins: read `~/.claude/plugins/installed_plugins.json` for live `installPath`s (user scope, or project scope whose `projectPath` contains cwd), and use each plugin's `plugin.json` `"skills"` plus default `skills/`. Same for `~/.codex/plugins/cache` via `config.toml` `[plugins.*]`. Never glob all versions.
4. Optional later: enterprise/admin dirs (`/etc/claude-code/.claude/skills`, `/etc/codex/skills`).

**Scan shape**: one level, `<root>/<dir>/SKILL.md`, following directory and file symlinks. Recursing like Codex finds Skills nested inside other Skills; one level matches what a user sees in Claude Code. Skip hidden dirs.

**Dedupe**: key each Skill by the **realpath of its SKILL.md**. The same Skill reached via `.claude/skills/x -> .agents/skills/x` is one Skill with several locations. Show the locations, not duplicates.

**Name resolution** (`skillcast <name>`):
- Match on both the frontmatter `name` and the directory name, since they differ in practice; accept `plugin:skill` for plugin Skills.
- After realpath dedupe, if exactly one Skill matches, use it.
- If several match, do not guess with an agent's precedence rule (Claude and Codex disagree, and Codex keeps both). Show the candidates with scope and path and ask; in non-interactive mode, fail with the list and suggest passing a path. An optional preference order (project before global, matching Claude's "closest wins" feel) could break ties later, but is a product decision.
- A path argument bypasses all of this: accept a folder or a SKILL.md file.

**Collecting Source files**:
- Start from SKILL.md; follow relative Markdown links **and** backticked relative paths that resolve to existing files; substitute `${CLAUDE_SKILL_DIR}` with the Skill folder; strip `#anchors`; resolve relative to the SKILL.md's folder as found (fall back to its realpath folder).
- Follow links transitively from linked `.md` files, with a depth or size cap.
- Decide a policy for links that leave the Skill folder (`../sibling-skill/...`): include as Source files marked "outside the Skill", or stop at the boundary. They are real and not rare.
- Only include text files that are linked. Do not slurp the whole folder: `agents/openai.yaml`, `SKILL.md.tmpl`, `evals/`, `node_modules/`, `dist/`, nested Skills and `LICENSE` are not teaching material. `scripts/` files are run, not read; whether a Course should show them is open.
- Keep each Source file's path relative to the Skill folder so Rules can link back to it (the map requires this).

**Validation**: do not reject Skills that break the spec (missing `description`, `name` not matching the folder, dots in names); Claude and Codex both load them. Warn at most.

## Open questions this surfaces

- Source-file boundary: include `../` links into sibling Skills or not? Include `scripts/` code in Courses?
- Picker scope: show plugin Skills in the MVP, or only global and project ones?
- Should the CLI honour agent disable settings (`enabledPlugins: false`, Codex `[[skills.config]] enabled = false`) when listing?

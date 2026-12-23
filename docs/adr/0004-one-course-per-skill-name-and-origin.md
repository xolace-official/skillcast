# One Course per Skill in a Library, keyed by name and origin

Within one user's Library, two runs of the CLI are about the same Skill when the Skill's name and its **origin** match. The origin is `personal` (any global folder, whichever agent it is for), a plugin's name, or a project's repo name (from its git remote, or the folder name when there is no remote). Running the CLI again replaces that Course in place, with no version history and no diff. We chose this key because it holds across machines, git worktrees and edits to the Skill, and because its usual mistake is an extra Course the user can delete, not an unrelated Course overwritten. We chose replacing because regenerating an unchanged Skill already gives a different Course: across repeat runs of six Skills, most Lesson ids changed and no Listening script was identical. A diff would show the model's rewording, not what changed in the Skill.

## Considered Options

- **Name alone.** Two repos can each have their own `deploy` Skill, and one would silently replace the other.
- **Realpath of SKILL.md.** It differs between a user's machines, and uploading it leaks local folder names.
- **Content hash.** It changes with every edit, so a changed Skill would never match its Course. It is used only to tell whether the Skill has changed.
- **Including the agent.** The same Skill is often installed for both Claude Code and Codex, and would get two Courses.
- **Keeping versions.** It needs version UI in the app, and nothing has shown that users want it.

## Consequences

- `CourseUpload.skill` gains an `origin` field. For a project Skill this uploads the repo's name, never a path. Only the Course's owner can see it in the app.
- The old Course stays in place while the new upload validates, then the content is swapped as a whole. When runs overlap, the last valid upload wins.
- Nothing is matched between old and new Lessons, even when their ids are equal.
- A renamed Skill, or one that moves between global and project, gets a second Course.
- Two unrelated Skills still collide when both their name and origin match, such as same-named Skills in two repos that share a name. This is accepted for the MVP.

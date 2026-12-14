# Skillcast

Skillcast turns agent skills into courses that people can read or listen to on their phone.

## Language

### Source

**Skill**:
An agent skill: a SKILL.md file plus the files it links to, installed for a coding agent such as Claude Code or Codex.
_Avoid_: Plugin, prompt, rule file

**Source file**:
One file inside a Skill, either SKILL.md itself or a file it links to.
_Avoid_: Reference, doc, attachment

**Skill type**:
The kind of knowledge a Skill holds, such as best practices, workflow or design.
_Avoid_: Category, genre

### Course

**Course**:
The learning material generated from one Skill.
_Avoid_: Cast, lesson plan, guide

**Module**:
An ordered group of Lessons within a Course.
_Avoid_: Chapter, section, unit

**Lesson**:
The smallest part of a Course that someone reads or listens to on its own.
_Avoid_: Page, episode, article

**Rule**:
A single principle drawn from a Skill, traceable to the Source file it came from.
_Avoid_: Guideline, tip, best practice

**Listening script**:
The text of a Lesson rewritten to be heard rather than read.
_Avoid_: Transcript, narration, audio text

### People and places

**Library**:
The set of Courses in one user's account, as shown in the mobile app.
_Avoid_: Collection, shelf, feed

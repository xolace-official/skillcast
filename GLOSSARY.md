# Skillcast

Skillcast turns agent skills into courses that people can read or listen to on their phone.

## Language

### Source

**Skill**:
An agent skill: a SKILL.md file plus the files it links to, installed for a coding agent such as Claude Code or Codex.
_Avoid_: Plugin, prompt, rule file

**Source file**:
One file that a Skill is made of: SKILL.md itself, or a file it links to.
_Avoid_: Reference, doc, attachment

**Skill type**:
The kind of knowledge a Skill holds, such as best practices, workflow or design.
_Avoid_: Category, genre

**Origin**:
Where a Skill is installed from: the user's personal Skills, a named plugin, or a named project. A Skill's name and Origin together say whether two Skills are the same one.
_Avoid_: Source, location, scope

**Topic**:
One distinct thing a developer could learn from a Skill and use without the agent. A Course teaches its Skill's Topics.
_Avoid_: Subject, learning point, takeaway

**Agent mechanics**:
The parts of a Skill that only matter to the agent, such as which files to load, tool syntax, report templates and how the agent should behave. A Course leaves them out, apart from its Orientation.
_Avoid_: Plumbing, procedure, boilerplate

### Course

**Course**:
The learning material generated from one Skill, owned by the one user who generated it. A user has at most one Course per Skill, and two users with the same Skill each have their own.
_Avoid_: Cast, lesson plan, guide

**Module**:
An ordered group of Lessons within a Course.
_Avoid_: Chapter, section, unit

**Lesson**:
The smallest part of a Course that someone reads or listens to on its own.
_Avoid_: Page, episode, article

**Orientation**:
The first Lesson of a Course, which says what the Skill does for a person's agent and when the agent uses it.
_Avoid_: Intro, overview, preface

**Rule**:
A single principle drawn from a Skill, traceable to the Source file it came from.
_Avoid_: Guideline, tip, best practice

**Listening script**:
The text of a Lesson rewritten to be heard rather than read.
_Avoid_: Transcript, narration, audio text

**Listing**:
A numbered code block in a Lesson (Listing 1, Listing 2, in block order) that a Listening script can point to without reading it out.
_Avoid_: Figure, snippet, exhibit

### People and places

**Library**:
The set of Courses in one user's account, as shown in the mobile app.
_Avoid_: Collection, shelf, feed

**Listening allowance**:
How many characters of Listening script one user may play as audio each month. Each Lesson's audio counts once, when it is first prepared for that user.
_Avoid_: Audio cap, quota, credits

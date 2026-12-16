# Courses are owned per user, never shared

Every Course belongs to the one user who generated and uploaded it. When two users run the CLI on the same Skill, they each generate, upload and own a separate Course, even if the Skill's content hash matches. We chose this over one shared Course per Skill content hash (first upload wins, later users get it in their Library) because Convex can't verify an upload. The CLI computes `skill.contentHash` and the Source file manifest itself and never uploads Source file text. A shared slot keyed by that hash would let anyone fill a popular Skill's Course with content of their choosing. Sharing would also save little. Generation runs on each user's own subscription (ADR 0001), so it costs Xolace nothing. Generation isn't deterministic either, so there is no single Course a Skill should produce. And nothing on disk reliably tells a public Skill from a private one.

## Considered Options

- **One shared Course per Skill content hash.** It saves later users their generation time and saves Xolace the audio, at about $0.10 a Lesson. Rejected for the forged-upload risk above, and because it would force us to classify Skills as public or private.
- **Courses published by Xolace for popular Skills.** These are safe to share because the publisher is trusted. They are out of scope for the MVP and stay possible later.

## Consequences

- A Course has no visibility field and no public/private classification. Every Course is private to its owner.
- Each Course still stores the Skill identity from `CourseUpload` (`name`, `contentHash`, Source file manifest), with no uniqueness constraint across users, so a later sharing effort can find Courses of the same Skill without a migration.
- Voiced audio is content-addressed and shared across users: identical text is voiced once, which cuts what Xolace pays ElevenLabs. Usage is still metered per user. Every Lesson a user plays counts against their own allowance (the beta audio cap now, billing later), cache hits included. Cross-user hits are expected to be rare.
- "The same Skill" only matters within one user's Library, when they run the CLI again on a Skill they already have a Course for.

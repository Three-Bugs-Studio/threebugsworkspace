# Review instructions

## Passes
Run three passes and tag each finding with its pass:
- **Bugs**: logic errors, broken edge cases, subtle regressions.
- **Security**: injection risks, gaps in login or roles, data of another studio, secrets or personal data in logs.
- **Compliance**: the change matches its `spec.md` and `plan.md` in `intent/`, `CLAUDE.md` and `engineeringrule.md`.
  A small fix has no folder in `intent/`. Then only the last two count.

## What Important means here
Reserve Important for findings that would break behavior, leak data or breach a rule of `CLAUDE.md`.
Always Important in this project:
- A query for studio data without `organizationId`, or a client who sees a project that is not shared with them.
- A migration that breaks the old server, which still runs during an update.
- A payment or a plan that the website decides instead of the API.

Style and naming are nits.

## Cap the nits
Report at most five nits per review. Summarize the rest as a count.

## Do not report
- Generated files: `pnpm-lock.yaml`, `*.tsbuildinfo`, `next-env.d.ts`.
- Anything CI already enforces: lint, types and both kinds of tests.

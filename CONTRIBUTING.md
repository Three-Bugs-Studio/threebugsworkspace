# Contributing to Three Bugs Workspace

We welcome contributions from open-source developers, solution architects, and engineering enthusiasts!

## How to Contribute

1. Fork the repository.
2. Create a feature branch: `git checkout -b feat/my-new-feature`.
3. For a bigger change, write the intent, spec and plan first. [`CLAUDE.md`](CLAUDE.md) explains how.
4. Follow the coding guidelines defined in [`engineeringrule.md`](engineeringrule.md) and [`DEVELOPMENT.md`](DEVELOPMENT.md).
5. Ensure all tests and lints pass:
   ```bash
   pnpm run lint
   pnpm run typecheck
   pnpm run test
   ```
6. Commit using Conventional Commits format (`feat: ...`, `fix: ...`).
7. Submit a Pull Request.

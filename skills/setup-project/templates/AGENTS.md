# <Project name>

<One sentence: what the project is and what it runs on.>

## Commands

- Use pnpm only.
- `pnpm run validate` runs lint, format check and typecheck; the pre-commit hook and Buildkite CI run it.

## Rules

- Do not write code comments: no `//`, `/* */`, `#`, `<!-- -->`, JSDoc, docstrings or commented-out code. Use clear names instead, and delete comments in code you touch. Generated files and installed skills are exempt.
- Write tests only when the user explicitly asks. Check changes with `pnpm run validate`.

## Agent skills

### Issue tracker

<Where tickets live, in one line.> See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one root `CONTEXT.md` plus `docs/adr/`. See `docs/agents/domain.md`.

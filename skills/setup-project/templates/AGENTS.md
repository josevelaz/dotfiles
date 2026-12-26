# <Project name>

<One sentence: what the project is and what it runs on.>

## Commands

- Use pnpm only.
- `pnpm run dev` starts the Cloudflare stack locally through Alchemy; `pnpm run plan` and `pnpm run deploy` manage Cloudflare infrastructure in `alchemy.run.ts`.
- `pnpm run env:types` generates `env.d.ts` from `.env.schema` via Varlock; `pnpm run env:check` validates resolved environment variables.
- `pnpm run validate` runs lint, format check and typecheck; the pre-commit hook and GitHub Actions CI (`.github/workflows/ci.yml`) run it.
- `pnpm test` runs Tear tests (`@anomaly/tear` and `@anomaly/tear-cloudflare`). Bun must be on `PATH`.
<UI commands line or remove when server-only>

## Rules

- Manage Cloudflare resources in `alchemy.run.ts` with Alchemy; do not add Wrangler configs for deployment.
- Declare every environment variable in `.env.schema` with Varlock; never commit secrets or `.env.local` files.
- Validate external input with Zod at API boundaries; model domain workflows and errors with Effect.
- Do not write code comments: no `//`, `/* */`, `#`, `<!-- -->`, JSDoc, docstrings or commented-out code. Use clear names instead, and delete comments in code you touch. Generated files, `.env.schema` decorators and installed skills are exempt.
- Write tests only when the user explicitly asks. Check changes with `pnpm run validate`.
<UI rules line or remove when server-only>

## Agent skills

### Issue tracker

<Where tickets live, in one line.> See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one root `GLOSSARY.md` plus `docs/adr/`. See `docs/agents/domain.md`.

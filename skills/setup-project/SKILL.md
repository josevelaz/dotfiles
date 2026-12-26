---
name: setup-project
description: "Set up a new or existing project on the Cloudflare stack: pnpm, TypeScript 7, Hono, Effect v4, Zod, Alchemy, Varlock, Tear, Oxlint with anti-slop rules, Oxfmt, Husky, GitHub Actions CI, and optional Effect UI + StyleX or Rune clients."
disable-model-invocation: true
---

# Set up a project

Bring the target project onto the Cloudflare stack: **Hono** + **Effect v4** + **Zod** on **Cloudflare Workers**, **Alchemy** for infrastructure, **Varlock** for environment variables, **Tear** for testing, **Oxlint** (type-aware + anti-slop) and **Oxfmt**, **Husky** + **commitlint**, **GitHub Actions CI**, and an optional UI client (**Effect UI + StyleX** for web-only, or **Rune** for web + desktop + iOS).

This skill is self-contained; run it in the target project.

**Template** means: copy the file from `templates/` into the same path in the target. When the target already has that file, merge instead: keep its existing entries, add the template's, and report any setting where the two disagree rather than picking one.

## 1. Establish scope

Read the target's agent instructions, Git status, remotes, `package.json`, lockfiles, hooks, CI and existing lint, format, TypeScript, and Rust configuration. An empty directory is a new project; existing source and configuration are work to preserve.

Ask only for what is still open:
1. Project name, one-sentence purpose, and issue tracker (Linear project and team, GitHub repository, or local files).
2. **UI target decision:**
   - First ask whether the project needs a UI.
   - If **no**: server-only Cloudflare Worker.
   - If **yes**: ask whether it is **web-only** or **web + desktop + iOS**.
     - **Web-only** → **Effect UI** (`effect/ui`) + **StyleX**.
     - **Web + desktop + iOS** → **Rune** (Rust UI workspace).
3. For an existing project on npm, Yarn or Bun, approval to migrate it to pnpm.

Run `git init` when there is no repository. Set `"private": true` and `"type": "module"`; publishing to npm is outside this skill.

**Done when:** name, purpose, issue tracker, UI target branch (`none`, `effect-ui`, or `rune`), and any migration approval are known, and each later step is marked pending or already satisfied.

## 2. Install core runtime, server, schema and infrastructure

Query current versions at run time:

```sh
npm view pnpm version
npm view effect version
npm view @effect/platform-node version
npm view @effect/platform-bun version
npm view hono version
npm view zod version
npm view alchemy version
npm view @alchemy.run/cloudflare version
npm view @cloudflare/workers-types version
npm view typescript version
npm view @types/node version
```

1. Set `packageManager` to `pnpm@<exact version>` and `engines.node` to the active Node LTS lines. Use pnpm for every install and script. On an approved migration, keep dependency ranges, move scripts and CI to pnpm, and delete the old lockfile only after `pnpm install` succeeds.
2. Install dependencies:
   - `effect` (exact latest stable 4.x), `@effect/platform-node`, `@effect/platform-bun` (matching `effect` version). A 3.x, prerelease or 5.x `effect` is a blocker to report.
   - `hono` (latest stable) and `zod` (latest stable 4.x).
   - `alchemy` and `@alchemy.run/cloudflare` (matching versions; Alchemy v2 is beta, so pin exact matching versions).
3. Install dev dependencies: `typescript` (major 7), `@types/node`, `@cloudflare/workers-types`.
4. Add `allowBuilds:` with `workerd: true` in `pnpm-workspace.yaml`. If pnpm refuses a fresh release under `minimumReleaseAge`, allow the exact `name@version` under `minimumReleaseAgeExclude`.
5. Template `.gitignore` and `tsconfig.json` first (Oxlint relies on `.gitignore` to skip `node_modules/`).
6. For a new project, template `alchemy.run.ts`, `src/api/app.ts`, and `src/worker.ts`, filling in `<StackName>`. Keep an existing server entrypoint and merge strict compiler options.
7. Add scripts to `package.json`:
   ```json
   {
     "dev": "alchemy dev",
     "plan": "alchemy plan",
     "deploy": "alchemy deploy"
   }
   ```

**Done when:** `pnpm install` succeeds, `pnpm-lock.yaml` exists, `effect` 4.x, `hono`, `zod`, `alchemy`, and `@alchemy.run/cloudflare` are direct dependencies, and `.gitignore` is in place.

## 3. Configure UI target (conditional)

- **No UI:** skip this step.
- **Web-only UI (Effect UI + StyleX):** read and execute `references/ui-effect.md`.
- **Web + desktop + iOS UI (Rune):** read and execute `references/ui-rune.md`.

**Done when:** the chosen branch's completion criterion passes, or the step is marked skipped for server-only projects.

## 4. Environment variables with Varlock

1. Query `npm view varlock version` and install `varlock` as a dependency.
2. Template `.env.schema` (or merge existing `.env.example` / `.env` declarations into `.env.schema` with decorators and remove stale `.env.example`). Keep `.env.schema` committed and `env.d.ts`, `.env`, `.env.local`, `.env.*.local` gitignored.
3. Add scripts to `package.json`:
   ```json
   {
     "env:types": "varlock codegen",
     "env:check": "varlock load"
   }
   ```
4. Run `pnpm run env:types` and `pnpm run env:check`.

**Done when:** `pnpm run env:types` generates `env.d.ts` cleanly and `pnpm run env:check` resolves `.env.schema` with zero errors.

## 5. Lint and format

1. Copy `assets/anti-slop/` to `tools/oxlint/anti-slop/` in the target, including `UPSTREAM.md`. If the target already has anti-slop, compare the two copies and report differences instead of overwriting.
2. Query `npm view oxlint version`, `npm view oxlint-tsgolint version` and `npm view oxfmt version`. Install `oxlint`, `@oxlint/plugins` (exactly the same version as `oxlint`), `oxlint-tsgolint` and `oxfmt` as exact-pinned dev dependencies.
3. Template `.oxlintrc.json` and `.oxfmtrc.json`. Add the target's own generated, vendored and build paths to `ignorePatterns` in both; leave owned source in dot-folders checked.
4. Add these scripts, merging with existing ones:
   ```json
   {
     "lint": "oxlint --type-aware .",
     "format": "oxfmt --write .",
     "format:check": "oxfmt --check .",
     "typecheck": "tsc --noEmit",
     "validate": "pnpm run lint && pnpm run format:check && pnpm run typecheck"
   }
   ```
   Keep existing checks inside `validate`.

Keep every anti-slop rule in the template at full strength. It leaves out `require-safety-comment-for-type-assertion` because the project's `AGENTS.md` bans comments.

- `anti-slop/require-readable-spacing` has an autofix: run `pnpm exec oxlint --type-aware --fix -A all -D anti-slop/require-readable-spacing .` then `pnpm run format`, and repeat until a pass changes nothing.
- For `anti-slop/no-array-filter-map`, use `.values().filter(...).map(...).toArray()` only when `tsconfig.json` `lib` includes iterator helpers; otherwise use one `flatMap`.
- Fix findings in source this run created by splitting responsibilities, never by disabling a rule, lowering a limit, or adding an unsafe cast. Report findings in pre-existing source and fix them only when asked.
- Route application logs through Effect logging. Ask before adding an `overrides` entry for `console` or `process.exit` in a CLI entrypoint.
- Keep `anti-slop/no-runtime-typeof` configured with `allowInTypeGuards: true`.

**Done when:** `pnpm run lint` loads both anti-slop plugins and runs type-aware, `pnpm run format:check` and `pnpm run typecheck` pass on this run's source, and every pre-existing finding is listed by file and rule.

## 6. Testing with Tear

1. Query `npm view @anomaly/tear version` and `npm view @anomaly/tear-cloudflare version`. Install both as dev dependencies.
2. Add `"test": "tear test"` to `package.json` scripts.
3. For a new project, template `tests/worker.toml` and `tests/app.tear.ts` (using the chosen UI branch's `tests/app.tear.ts` when a UI client is present so `ASSETS` is typed).
4. Verify Bun is on `PATH` (`@anomaly/tear-cloudflare` runs under Bun) and run `pnpm test -- --runs 5`.

**Done when:** `pnpm test -- --runs 5` passes on the Tear suite (or report missing `bun` as a blocker).

## 7. Hooks

1. Install `husky`, `lint-staged`, `@commitlint/cli` and `@commitlint/config-conventional` as dev dependencies, and add `"prepare": "husky"`.
2. Run `pnpm run prepare`, template `.husky/pre-commit`, `.husky/commit-msg`, `.lintstagedrc.json` and `.commitlintrc.json`, and run `chmod +x .husky/pre-commit .husky/commit-msg`. Merge with any existing hook commands.
3. Verify without committing: both hook files are executable, `git config core.hooksPath` is `.husky/_`, and `echo "feat: test" | pnpm exec commitlint` passes while `echo "bad message" | pnpm exec commitlint` fails.

**Done when:** all three checks pass. Note in the final report that staged-file formatting is unverified until the first real commit.

## 8. GitHub Actions CI

Template `.github/workflows/ci.yml`, filling in the Node major from `engines.node` and the exact pnpm version from `packageManager`. Remove any Buildkite config only if the user explicitly asks to migrate off it. When the project uses Rune, include the Rust checks from `references/ui-rune.md`.

**Done when:** `.github/workflows/ci.yml` runs `pnpm install --frozen-lockfile`, `pnpm run env:types`, `pnpm run validate`, and `pnpm test` with pnpm pinned to `packageManager` (and Rust checks when Rune is used).

## 9. Agent guidance

1. Template `AGENTS.md`, filling in name, purpose, tracker line, and any UI-branch commands/rules (removing unused placeholder lines), then link `CLAUDE.md` to it with `ln -s AGENTS.md CLAUDE.md`. For an existing `AGENTS.md` or `CLAUDE.md`, preserve every instruction: keep repo-wide essentials in root and move topic-specific rules into `docs/agents/<topic>.md` behind a pointer.
2. Template `docs/agents/domain.md`. When the target still has `CONTEXT.md` or `CONTEXT-MAP.md` as its glossary, rename them to `GLOSSARY.md` and `GLOSSARY-MAP.md` with `git mv` and update every reference. Copy `docs/agents/issue-tracker-<linear|github|local>.md` to `docs/agents/issue-tracker.md` and fill in its placeholders.
3. Install `@tanstack/intent` as a dev dependency, add `"intent": { "skills": ["*"] }` to `package.json`, and run `pnpm exec intent install` to write its skill-loading block into `AGENTS.md`.

**Done when:** no `<placeholder>` remains, every path `AGENTS.md` names exists, and `CLAUDE.md` resolves to `AGENTS.md`.

## 10. Verify

Run `pnpm run format` once (pnpm and Intent write files Oxfmt lays out differently). Then run:

```sh
pnpm install --frozen-lockfile
pnpm run env:types
pnpm run env:check
pnpm run validate
pnpm test -- --runs 5
```

Plus the UI branch's build/check commands if a UI was configured. Review `git status` and the full diff, including new files.

**Done when:** every check passes and every step is passed or blocked with a next action. Report the files changed, exact installed versions, check results, existing-source findings, and anything left unverified. Once every check passes, commit the work in logical chunks.

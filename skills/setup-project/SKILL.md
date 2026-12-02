---
name: setup-project
description: Set up a new or existing TypeScript project on the current stack: pnpm, Effect v4, TypeScript 7, type-aware Oxlint with anti-slop rules, Oxfmt, Husky hooks with commitlint, Buildkite CI, and agent guidance.
disable-model-invocation: true
---

# Set up a project

Bring the target project onto the current stack. Herder (`~/projects/herder`) is the reference: `templates/` holds its configuration made generic, and `assets/anti-slop/` holds its vendored lint plugin. This skill is self-contained; every step below is the full procedure. Run it in the target project.

**Template** means: copy the file from `templates/` into the same path in the target. When the target already has that file, merge instead: keep its existing entries, add the template's, and report any setting where the two disagree rather than picking one.

## 1. Establish scope

Read the target's agent instructions, Git status, remotes, `package.json`, lockfiles, hooks, CI and existing lint, format and TypeScript configuration. An empty directory is a new project; existing source and configuration are work to preserve.

Ask only for what is still open: project name, one-sentence purpose, issue tracker (Linear project and team, GitHub repository, or local files), and, for an existing project on npm, Yarn or Bun, approval to migrate it to pnpm. Run `git init` when there is no repository; make no commits.

The stack covers private applications. Set `"private": true`; publishing to npm is outside this skill.

**Done when:** name, purpose, issue tracker and migration approval are known, and each later step is marked pending or already satisfied.

## 2. Install pnpm, TypeScript and Effect

Query current versions at run time; versions remembered from earlier runs go stale:

```sh
npm view pnpm version
npm view effect version
npm view typescript version
npm view @types/node version
```

1. Set `packageManager` to `pnpm@<exact version>` and `engines.node` to the active Node LTS lines. Use pnpm for every install and script. On an approved migration, keep dependency ranges, move scripts and CI to pnpm, and delete the old lockfile only after `pnpm install` succeeds.
2. Install `effect` at the exact latest stable 4.x version as a dependency. A 3.x, prerelease or 5.x version is a blocker to report; a registry failure is a separate blocker.
3. Install `typescript` (major 7) and `@types/node` as dev dependencies.
4. If pnpm refuses a version because it is newer than `minimumReleaseAge`, add that exact `name@version` under `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`. If pnpm blocks a dependency's build script that the project needs, add it under `allowBuilds`.
5. Template `tsconfig.json` and `.gitignore`. For a new project, also template `src/main.ts`. Keep an existing framework, entry point and `include` list, adding the template's strict compiler options.

**Done when:** `pnpm install` succeeds, `pnpm-lock.yaml` exists, `effect` is a direct 4.x dependency, and `pnpm exec tsc --noEmit` passes.

## 3. Lint and format

1. Copy `assets/anti-slop/` to `tools/oxlint/anti-slop/` in the target, including `UPSTREAM.md`. If the target already has anti-slop, compare the two copies and report differences instead of overwriting.
2. Query `npm view oxlint version`, `npm view oxlint-tsgolint version` and `npm view oxfmt version`. Install `oxlint`, `@oxlint/plugins` (exactly the same version as `oxlint`), `oxlint-tsgolint` and `oxfmt` as exact-pinned dev dependencies.
3. Template `.oxlintrc.json` and `.oxfmtrc.json`. Add the target's own generated, vendored and build paths to `ignorePatterns` in both. Look for other agent-tooling folders in the target and add them too; leave owned source in dot-folders checked.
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

   Keep existing checks and tests inside `validate`.

The rules are policy, so keep them at full strength:

- `anti-slop/require-readable-spacing` has an autofix: run `pnpm exec oxlint --type-aware --fix -A all -D anti-slop/require-readable-spacing .` then `pnpm run format`, and repeat until a pass changes nothing.
- For `anti-slop/no-array-filter-map`, use `.values().filter(...).map(...).toArray()` only when the tsconfig `lib` includes iterator helpers (ES2025 or `ESNext.Iterator`); otherwise use one `flatMap`.
- A finding in source this run created is fixed by splitting responsibilities, never by disabling a rule, lowering a limit or adding an unsafe cast.
- A finding in existing source is reported, and fixed only when the user asked for cleanup.
- Application logs go through Effect logging. When a CLI entry point truly needs `console` or `process.exit`, ask before adding an `overrides` entry naming those exact files.
- `anti-slop/no-runtime-typeof` stays configured with `allowInTypeGuards: true`.

**Done when:** `pnpm run lint` loads both anti-slop plugins and runs type-aware, `pnpm run format:check` and `pnpm run typecheck` pass on this run's source, and every finding in existing source is listed by file and rule. A pass over an empty or fully ignored tree proves nothing.

## 4. Hooks

1. Install `husky`, `lint-staged`, `@commitlint/cli` and `@commitlint/config-conventional` as dev dependencies, and add `"prepare": "husky"`.
2. Run `pnpm run prepare`, then template `.husky/pre-commit`, `.husky/commit-msg`, `.lintstagedrc.json` and `.commitlintrc.json`, and run `chmod +x .husky/pre-commit .husky/commit-msg`. Merge with any existing hook commands.
3. Check the hooks without committing: `.husky/pre-commit` and `.husky/commit-msg` are executable, `git config core.hooksPath` is `.husky/_`, and `echo "feat: test" | pnpm exec commitlint` passes while `echo "bad message" | pnpm exec commitlint` fails.

**Done when:** all three checks pass. Staged-file formatting is unverified until the first real commit; say so in the report.

## 5. CI

Template `.buildkite/pipeline.yml`, filling in the Node major from `engines` and the exact pnpm version from `packageManager`. When the target already runs CI elsewhere, add the same three commands there instead and report it.

**Done when:** CI runs `pnpm install --frozen-lockfile` then `pnpm run validate`, with pnpm pinned to the `packageManager` version.

## 6. Agent guidance

1. Template `AGENTS.md`, filling in the name, purpose and tracker line, then link `CLAUDE.md` to it with `ln -s AGENTS.md CLAUDE.md`. For an existing `AGENTS.md` or `CLAUDE.md`, keep every instruction: root keeps what nearly every task needs (purpose, commands, repo-wide rules); move the rest into `docs/agents/<topic>.md` behind a pointer that says when to read it; delete only exact duplicates.
2. Template `docs/agents/domain.md`. Copy the chosen `docs/agents/issue-tracker-<linear|github|local>.md` template to `docs/agents/issue-tracker.md` and fill in its placeholders.
3. Install `@tanstack/intent` as a dev dependency, add `"intent": { "skills": ["*"] }` to `package.json`, and run `pnpm exec intent install` to write its skill-loading block into `AGENTS.md`.

**Done when:** no `<placeholder>` remains, every path `AGENTS.md` names exists, and `CLAUDE.md` resolves to `AGENTS.md`.

## 7. Verify

Run `pnpm run format` once, because pnpm and Intent write files Oxfmt lays out differently. Then run `pnpm install --frozen-lockfile` and `pnpm run validate`. Review `git status` and the full diff, including new files.

**Done when:** both commands pass and every step is passed or blocked with a next action. Report the files changed, exact installed versions, check results, existing-source findings and anything left unverified. Commit only when the user asks.
# AGENTS.md and CLAUDE.md

The instruction-file branch of [`writing-for-agents`](SKILL.md): how to create, audit, slim down or split `AGENTS.md` and `CLAUDE.md` files. Everything else about writing them is the universal reference in `SKILL.md`.

## Placement

The root file loads on every request, so each line there must bear on nearly every task.

- **Root file**: a one-sentence project description; the package manager when the default guess is likely wrong; non-standard build, typecheck, test or workflow commands; rules that hold across the whole repo.
- **Linked docs**: language, testing, API and framework conventions; deployment details; long examples; checklists for one kind of task. One doc can point to a narrower one, such as a testing doc pointing to runner-specific notes.
- **Nested `AGENTS.md`**: a package or directory's own purpose, stack, conventions and links. Add one only when directory scope matters.
- **Monorepo root**: the repo's purpose, shared tooling and pointers to package-level guidance. Agents see the layers merged, so keep every level light.

Word each pointer plainly and say what it covers: "For TypeScript conventions, see `docs/TYPESCRIPT.md`" rather than "ALWAYS READ `docs/TYPESCRIPT.md`".

Prefer domain language and capabilities to file paths and architecture summaries, which go stale as the code moves.

## Process

1. **Map the instruction surface.** Read the current `AGENTS.md`, `CLAUDE.md`, nested files and every doc they link. When both root files exist, prefer one canonical file with a symlink from the other. Done when every active instruction file in scope is accounted for.
2. **Sort every instruction** as keep, move, scope-lower, ask or delete. Delete contradictions, stale facts, vague slogans, no-ops and uncurated generated boilerplate. When two instructions conflict and the choice is not obvious, ask the user which to keep. Done when every original instruction has a class.
3. **Write the files.** Rewrite the root, then the linked docs and nested files. Done when every kept or moved rule has one authoritative home and each pointer says when to follow it.
4. **Check** the result against Placement above and Pruning in `SKILL.md`. Done when no rule is loaded at the wrong scope or stated twice.
5. **Report** what stayed in root, what moved and where, what was deleted, and any conflict the user still needs to settle.

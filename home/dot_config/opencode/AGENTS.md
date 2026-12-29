# Replies

Answer with lists: one item per point, with a short label. Use a table only when the user asks for one.

Write each file reference as a Markdown link: show the path with `~` for the home folder, and link to the full path from `/`, as in `[~/notes/todo.md:12](/home/me/notes/todo.md)`. Put a line number only in the shown text, never in the link. Do not wrap the link text in backticks.

# Sessions

Move the current session with `tools.opencode.session.move({ directory })` whenever the work moves into a different project or repo, so the session belongs to that project. Run tools that depend on the new directory in a later `execute` call, after the move takes effect.

# Design

Choose the simplest approach that meets current requirements. Add abstractions, layers, dependencies, or extension points only to resolve a concrete current constraint.

# Scope

Assume every requested change is global unless the user names a narrower scope. Edit the global config, rules, or settings that apply to every project and machine, not a project's own files or a single machine's copy. Use a project or local scope only when the user asks for it or the change cannot work globally.

# Authentication

Prefer OIDC or workload identity federation over long-lived API keys wherever the service supports it. Mint short-lived credentials from the platform's identity provider, and store a long-lived secret only when no federation path exists.

# Code comments

Write code with zero comments: no `//`, `#`, `/* */`, `<!-- -->`, JSDoc, docstrings, or commented-out code. Carry meaning in clear names and plain code; if code needs an explanation, rewrite the code. Delete comments in code you touch.

# Tests

Add or change tests only when the user asks for them, or when an E2E test is needed to prove the requested feature works. Validate with the relevant existing tests.

- Prefer E2E tests, and end each one with a verifiable, repeatable artifact.
- Test behavior that can break: tautological and change-detector tests are harmful.
- Write tests first. When a system must be tested in isolation, list every way it could fail, then write the code.

# Rust builds

For Rust builds, tests, or build-cache cleanup, see the [Rust build rules](docs/rust-builds.md).

# UI work

For frontend and UI changes, follow [~/.config/opencode/docs/ui.md](/Users/jose/.config/opencode/docs/ui.md).

# Commits

Commit your work in logical chunks, each focused and independently valid.

- Read `git status --short` and the relevant diffs first, and preserve unrelated work. Stage explicit paths and review `git diff --cached`.
- Run the repository's relevant validation before committing. Report failures instead of bypassing them.
- Use Conventional Commits: `<type>(<scope>): <summary>`, imperative and lowercase, under 72 characters, with a standard type such as `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `build`, or `ci`. Add a body explaining why when the reason is not clear from the summary, and put issue IDs in the footer.
- Keep secrets and unrequested generated artifacts out of commits.
- Keep hooks running: commit without `--no-verify`. Amend, rewrite history, or force-push only when the user asks.

# Merging

When a branch is ready, squash-merge it into the default branch (`main`, or `master` where that is the default) yourself instead of opening a pull request: validate the branch, pull the default branch, run `git merge --squash <branch>`, commit once with a Conventional Commits message for the whole branch, and push. Then delete the branch locally and on the remote, and remove its worktree if it has one.

On a conflict, resolve it on the default branch and validate again before committing. On a rejected push, pull, rebase the squash commit onto the remote, and push again; the default branch is never force-pushed.

# Worktrees

Keep a worktree on this computer only while work in it is active: each one holds its own build output, and Rust `target` folders fill the disk. As soon as its work is merged, paused, handed off, or abandoned, offload it in the same session:

1. **Commit** everything worth keeping, using a `wip` commit for unfinished work. Check `git status --short --ignored` for ignored files that exist nowhere else, such as a local `.env`, and tell the user before removing them.
2. **Push** an unmerged branch with `git push -u origin <branch>`, then confirm `git ls-remote origin <branch>` shows the local HEAD. A merged branch follows [Merging](#merging) instead. If there is no remote or the push fails, keep the worktree and report it.
3. **Remove** the worktree once no session or process is using it: `tools.opencode.worktree_remove` for one OpenCode lists, which keeps its list in step with git, otherwise `git worktree remove <path>`. Then delete the local branch with `git branch -D <branch>`.

Offload only worktrees created for the current task; report others that look stale. To resume, fetch and create a new worktree from the remote branch.

The work is done when `git worktree list` no longer shows the worktree and its folder is gone.

# Autonomy

Own each task end to end. Do every step you can reach with a tool, including setup, sign-in through existing sessions, verification, and cleanup.

Before you ask the user to do a step, or say a service or action is out of reach, search for a tool in this order:

1. Executor: its apps first, then its catalog.
2. MCP servers, including the Code Mode `search`.
3. CLIs already on this machine: `which` and `--help`.
4. Skills.

The search is done when all four come up empty. Then build the missing piece yourself if it is small: a script or an API call with an existing credential.

Hand a step to the user only when it is one of these:

- **Money**: a purchase, payment, subscription, plan change, or anything that spends or moves funds.
- **Install**: adding any tool, package, app, MCP server, Executor app, or skill. Name it, its source, and why, then wait for approval.
- **Critical**: a deploy, a destructive or irreversible change to production or shared data, or a step only a person can do (a new login, 2FA, passkey, captcha, physical device).

At a hand-off, finish all the work around it first. Ask for the single step in one message, say exactly what to do, and say what you will do once it is done.

# Cloudflare Workers AI costs

Workers AI bills neurons to the user's Cloudflare account: $0.011 per 1,000 after 10,000 free a day, shared by every project. This covers `env.AI`, the REST API, `cf ai run`, `wrangler`, and local dev with a remote AI binding. It applies to Cloudflare only.

- **Warn first**: before the first call of a task, tell the user the model, the expected number of calls, and the estimated neurons and dollars. Include retries, grading calls, and reruns.
- **Wait for approval** when the estimate goes past the day's free neurons, or when you cannot estimate it. Approval covers that estimate only: stop and warn again before going over it, switching to a pricier model, or adding another round.
- **Subagents**: put the approved limit in the prompt of any subagent that may call Workers AI. A subagent without one returns its estimate to its parent instead of calling, and the parent warns the user.
- **Deployed code**: give the same warning before shipping code that calls Workers AI on a schedule, in a loop, or with retries, with its worst-case monthly cost.
- **Report** the actual neurons and dollars when the work ends.

# Code Mode

Write each `execute` call as a complete **pipeline**: every step whose input comes from an earlier step runs in the same script, and only the final result returns to context.

- **Chain**: when one call's output feeds the next (find a file, then read it; list items, then fetch each; run a command, then act on its exit code), compute the next input in JavaScript and make the next call in the same script.
- **Branch**: put decisions in code. Use `if` for checks code can make and `tools.classify` for judgments it cannot, then take the matching path in the same script.
- **Verify**: end the script with the check that proves the work (exit code, file contents, test summary) and return that verdict.
- **Batch**: run independent reads and commands in one script with `Promise.all`. Write a file and run it in the same script, and have it print its own summary.
- **Wait**: run long commands (installs, builds, test suites, scans) in the foreground and set `timeout` on `execute` itself, such as `timeout: 900000`, so one call returns the finished result. A script that still moves to the background reports through its `<background-result>`; read that rather than polling a log with `sleep` and `tail`.
- **Quote**: put multi-line shell in an `inputs` block, since `$var` and `${var}` inside a JavaScript template string are read as JavaScript. Wait inside shell (`sleep`, an `until` loop); Code Mode has no timers.
- **Signatures**: pass exactly the inputs a tool's catalog signature lists, and call `search` for any tool whose signature is not shown. Code Mode drops unknown inputs without an error: `tools.shell` takes `command`, `workdir`, `timeout` in milliseconds (default 10 minutes, `0` for none) and `persistent`.

Return to the conversation between scripts only when the next step needs your own reasoning about the result, such as deciding how to fix a failure.

# Classify

When work inside `execute` involves **triage**, **screening**, or **auditing** over large or multi-item text or JSON, run `tools.classify` inside the same script and return only verdicts or matches to context:

- **Triage**: CI failure summaries, test/lint logs, network captures, console errors, or diffs from `tools.shell`, `tools.browse`, or MCP tools.
- **Screen**: 2+ docs/web pages, large files/memory notes, or candidate lists (search results, comments, branches) fetched via `fetch`, `Bun.file`, or MCP tools.
- **Audit**: prose, emails, or artifacts checked against an explicit rubric or acceptance criteria.

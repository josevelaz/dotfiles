---
name: orchestrate
description: Hand a big job to a separate orchestrator session that fans out subagents and only reports back when it needs you or is done.
disable-model-invocation: true
---

# Orchestrate

Three layers keep this session **quiet**:

1. **Main session** (this one): talks with the human, frames the job, answers escalations, checks the result.
2. **Orchestrator**: a separate top-level session on the `orchestrator` agent. It plans, fans out workers, collects their results, reviews and lands the work.
3. **Workers**: subagents of the orchestrator, each on its own configured model.

Worker results stop at the orchestrator. This session hears from the build only twice: a **reply needed**, or the **final report**. It can still open any orchestrator or worker session at will with `tools.opencode.session.read`.

## 1. Frame

Pin down, with the human if needed, what the orchestrator cannot ask later:

- **Goal**: the finished change, in one or two lines.
- **Done predicate**: the checkable outcomes that prove it, and the validation that must pass.
- **Scope**: the repo or folder, what is out of bounds, and the merge rules.
- **Standing answers**: decisions the human has already made that workers will run into.

Done when every item is written down; the orchestrator gets nothing else.

## 2. Hand off

Run one `execute` script that:

1. Reads this session: `fetch("opencode:///api/session/current")` gives its `id`, `model` and `location`.
2. Creates the orchestrator: `POST opencode:///api/session` with `{ title: "Orchestrator: <goal>", agent: "orchestrator", model: <this session's model>, location: <this session's location>, metadata: { orchestrate: { mainSessionID } } }`. Leave out `parentID`: a child would send every idle report here, and the point is silence. Pass `model` explicitly; a session created without one runs on the server's fallback model.
3. Sends the kickoff: `POST opencode:///api/session/<orchestratorID>/prompt` with text that names the main session id, tells it to read and follow `~/.agents/skills/orchestrate/ORCHESTRATOR.md`, and carries the frame from step 1 in full.

Tell the human the orchestrator's session id and title, then end the turn.

## 3. Answer

A message starting `[orchestrate:question]` is a reply needed. Settle it from what the human already said; ask them only when it is theirs to decide or do. Send the answer with `POST opencode:///api/session/<orchestratorID>/prompt` (`delivery: "steer"`), quoting the question it answers, then go quiet again.

When the human changes direction mid-run, pass it on the same way.

## 4. Take back

A message starting `[orchestrate:done]` is the final report. Check it against the done predicate yourself: rerun the validation, read the landed diff, open a worker session when a line looks thin. Anything that fails goes back to the orchestrator as a prompt. When every outcome holds, give the human the result.
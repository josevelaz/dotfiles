---
name: orchestrate
description: Hand a big job to an orchestrator subagent that runs a swarm of implementers in their own worktrees and only reports back when it needs you or is done.
disable-model-invocation: true
---

# Orchestrate

Three layers of delegation keep this session **quiet**:

1. **Main session** (this one): talks with the human, frames the job, answers escalations, checks the result.
2. **Orchestrator**: a subagent of this session on the `orchestrator` agent (Opus 5.5, high). It plans, runs the swarm, reviews and lands the work.
3. **Implementers**: subagents of the orchestrator on the `implementer` agent (GPT-6.3 Astra, low), one per slice, each in its own git worktree and branch.

This needs `experimental.subagent_depth` of at least 2 in the OpenCode config; at the default of 1 the orchestrator cannot spawn workers. Implementers sit at the last level and cannot spawn subagents of their own.

Worker results stop at the orchestrator. The orchestrator ends a run only to send a **reply needed** or the **final report**, so each background result from it is one of those two. Open any orchestrator or worker session at will with `tools.opencode.session.read`.

## 1. Frame

Pin down, with the human if needed, what the orchestrator cannot ask later:

- **Goal**: the finished change, in one or two lines.
- **Done predicate**: the checkable outcomes that prove it, and the validation that must pass.
- **Scope**: the repo path, the base branch, what is out of bounds, and the merge rules.
- **Standing answers**: decisions the human has already made that workers will run into.

Done when every item is written down; the orchestrator gets nothing else.

## 2. Hand off

Call the subagent tool with `agent: "orchestrator"`, a description of `Orchestrate: <goal>`, and a prompt that:

- tells it to read and follow `~/.agents/skills/orchestrate/ORCHESTRATOR.md`;
- carries the frame from step 1 in full.

Leave `model` unset; the agent config sets the model and variant. Tell the human the orchestrator's session id, then end the turn.

## 3. Answer

A background result starting `[orchestrate:question]` is a reply needed. Settle it from what the human already said; ask them only when it is theirs to decide or do. Send the answer with the subagent tool, passing the orchestrator's `sessionID` and quoting the question it answers, then go quiet again.

When the human changes direction mid-run, send it the same way.

A background result that starts with neither tag means the orchestrator stopped early: a crash, a usage limit, or a broken rule. Read its session, then resume it with its `sessionID` and say what to do next.

## 4. Take back

A background result starting `[orchestrate:done]` is the final report. Check it against the done predicate yourself: rerun the validation, read the landed diff, open a worker session when a line looks thin. Anything that fails goes back to the orchestrator through its `sessionID`. When every outcome holds, give the human the result.
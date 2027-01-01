---
name: orchestrate
description: Hand a build job to the OpenCode orchestrator and verify the result.
disable-model-invocation: true
---

# Orchestrate

The main session frames the job, relays questions, and verifies the result. The `orchestrator` agent plans, manages worktrees, delegates work, reviews, and lands.

## 1. Frame

Verify the base SHA in the repo and settle any blocking decision before dispatch, then send these four items as the complete kickoff prompt:

- **Goal:** Finished change in 1–2 lines.
- **Done predicate:** Observable outcomes and exact validation that must pass.
- **Scope:** Repo path, base branch, verified base SHA, exclusions, and landing rules.
- **Standing answers:** Settled decisions plus any requested worker count or worker model/variant.

## 2. Hand off

Call `subagent` with `agent: "orchestrator"`, a short label, and the four-item frame as `prompt`. Leave `model` unset unless the user requested an orchestrator model (validated against the model catalog); worker model requests go in the frame.

Save the returned `sessionID`, tell the user the job is underway with that ID, and end the turn.

## 3. Answer

- **`[orchestrate:question]`:** Answer from the brief or conversation when settled and tell the user; otherwise ask the user with options and recommendation. Resume the same `sessionID` with the answer and any mid-run direction changes.
- **`[orchestrate:update]`:** Relay in 1–3 short lines and resume the same `sessionID` to continue.
- **Early stop:** An untagged result is not completion. Inspect the session and repo state before resuming the same `sessionID` with the next step, or report the blocker and last verified state if it cannot resume.

## 4. Verify

On `[orchestrate:done]`, check the report against the done predicate, inspect the landed diff, and rerun required validation. Send defects or unsupported outcomes back to the same `sessionID`, then report verified outcomes, validation, and any unresolved work to the user.

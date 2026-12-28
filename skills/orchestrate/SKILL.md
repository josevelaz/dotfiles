---
name: orchestrate
description: Hand a build job to the OpenCode orchestrator and verify the result.
disable-model-invocation: true
---

# Orchestrate

The main session owns the job brief, communication with the user, and final verification. The native `orchestrator` agent owns planning, worktrees, workers, review, and landing.

## 1. Frame

Send these four items as the complete kickoff prompt:

- **Goal:** The finished change in one or two lines.
- **Done predicate:** Observable outcomes and the exact validation that must pass.
- **Scope:** The repository path, base branch, verified base SHA, exclusions, and landing rules.
- **Standing answers:** Decisions and constraints already settled. Carry over any requested worker count, whether it is a total or a concurrency requirement, and the worker model and variant. Treat “use N workers” as a total unless the user asks for N concurrently.

Check the base SHA in the repo. Resolve any missing decision that would materially change the brief before dispatch.

## 2. Hand off

Call the subagent tool with `agent: "orchestrator"`, a short job label, and the four-item frame as `prompt`. Leave `model` unset unless the user requests an orchestrator model; worker model requests go in the frame. Resolve requested models and variants against the available model catalog. The agent loads its own playbook.

Keep the returned `sessionID`, tell the user the job is underway and give them that ID, then end the turn. Use background results to continue.

## 3. Answer

- **`[orchestrate:question]`:** Arrives as a message while other workers are still running, or as the orchestrator's final reply. Answer from the job brief and conversation where possible, and tell the user what you answered. Otherwise put the question to the user straight away with its options and recommendation. Send the answer and the question it addresses to the same orchestrator `sessionID`. Send mid-run changes of direction to that session too. A question repeated in the final reply needs one answer.
- **`[orchestrate:update]`:** Relay it to the user in one to three short lines, then end the turn. It needs no reply to the orchestrator.
- **Early stop:** An untagged background result does not establish completion. Inspect the orchestrator session and its reported progress before resuming with the same `sessionID`. Give it the next step based on what already happened, including any landed changes. If the run cannot be resumed, report the blocker and the last verified state.

## 4. Verify

On `[orchestrate:done]`, compare the report with the done predicate, inspect the landed diff, and rerun the required validation. Check any outcome the report leaves unsupported. Send defects or missing evidence back to the same `sessionID`. Report verified outcomes, validation, and any unresolved work to the user.

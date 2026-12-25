---
name: hindsight-memory
description: Cross-session memory in OpenCode through Hindsight, self-hosted on Jose's Pi. The hindsight-coding-agents plugin recalls and saves each repo's memory automatically; this skill covers what it does not, such as durable facts about Jose shared with his other assistants and memory notes carried over from the retired agent-memory repo. Use for any "remember", "what do you know about me", or earlier-context question.
license: MIT
---

# Hindsight memory

Hindsight runs on Jose's Pi and is reached only over the tailnet at `http://pi.tail4c22db.ts.net:8765`. Keep bearer tokens out of notes and tool output.

Two clients use it:

- **The plugin** (`@vectorize-io/hindsight-coding-agents`, runtime in `~/.hindsight/coding-agents`, settings in `~/.hindsight/coding-agent.json`). Every session gets the bank for its repo, `coding-agent::<repo>`; a session started outside a repo uses the folder name, so sessions in `~` use `coding-agent::jose`. It injects memory on the first prompt, saves new messages through the Sessions API (falling back to per-turn writes on older servers), ingests git history, and gives the native `hindsight_*` tools (`hindsight_search_pages`, `hindsight_read_page`, `hindsight_reflect`, `hindsight_ingest_document`, ...). For its use and setup, load the `hindsight-coding-agent` and `hindsight-coding-agent-setup` skills.
- **The MCP server** (`tools.hindsight.*` in Code Mode, at `/mcp` on the same host). Use it to reach a bank other than the current repo’s. Its bearer token is in `~/.config/hindsight-mcp/bearer`.

Test the authenticated Sessions API through the plugin’s configured URL when verifying incremental saves. API health, MCP discovery, and Sessions API support are separate checks.

If a call fails with a connection error, the Mac may be off the tailnet or the Pi is down: say memory is unreachable once and carry on. On HTTP 401, check the affected client’s configured token without printing it. Never retry in a loop.

## Where things go

- Project knowledge (decisions, traps, where things live, how to run things): let the plugin save it with the conversation. For a note that must outlast the chat, call `hindsight_ingest_document`. To correct a wrong memory, ingest a document titled `Correction: <topic>`.
- Machine and OpenCode setup: bank `coding-agent::jose`. From a session in another folder, write there with `tools.hindsight.retain({ bank_id: "coding-agent::jose", ... })`.
- Durable facts about Jose (preferences, people, rules, "remember that..."): bank `jose`, shared with his other assistants. `recall` first so you do not store a duplicate, then `retain` with `context: "preference"` or `"decision"`. Rules every session must follow belong in `~/.config/opencode/AGENTS.md`, not in memory.
- Exact earlier work: `tools.opencode.session.search({ query, scope: "all" })` and `session.read`. The session log is the full record.

## Carried over from agent-memory

On Dec 3 2026 the agent-memory plugin was disabled and its notes went into Hindsight as documents tagged `migrated:agent-memory`: `projects/<name>.md` into `coding-agent::<name>`, and `machine.md` and `opencode.md` into `coding-agent::jose`. The repo `~/agent-memory` stays as a read-only archive; do not write to it.

## Retaining well

- Retain costs about $3 per million characters. Keep each retain to a few sentences: the decision and where it lives, never raw tool output, file contents, diffs or long code.
- Replace anything that looks like a secret with `[redacted]`.
- Do not retain status chatter or history already in the session log.

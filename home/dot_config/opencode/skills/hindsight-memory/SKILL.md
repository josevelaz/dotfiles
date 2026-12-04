---
name: hindsight-memory
description: Cross-session memory in OpenCode through Hindsight (self-hosted on Jose's Pi, replaced Honcho on Dec 3, 2026). Recall from banks `jose` and `opencode` at session start, retain a compact summary per turn into `opencode`, and durable facts about Jose into `jose`. Use for any "remember", "what do you know about me", or earlier-context question.
license: MIT
---

# Hindsight memory

Hindsight is reached through the `hindsight` MCP server (Cloudflare MCP portal `https://luy8k9gi49.dogbytelabs.com/mcp`, OAuth). Its tools carry a prefix that follows the server name, so `recall` may appear as `hindsight_recall` or `hindsight_hindsight_recall`; use whichever is listed. The portal also serves other Pi servers (mailpit, proton): use only the Hindsight tools for memory.

If the tools are missing or answer "needs authentication", run `opencode mcp auth hindsight` once. If the call fails with a connection error, the Pi is down: say memory is unreachable once and carry on without it. Never retry in a loop. Skip memory for throwaway or mechanical work.

## Banks (passed as `bank_id`)

- `jose`: durable facts about Jose (preferences, people, decisions, rules). Shared with his other assistants.
- `opencode`: this tool's own history: what was done, why, where things live, traps found. Never mix project chatter into `jose`.
- On the first use of `opencode` in a session that errors on a missing bank, call `create_bank(bank_id="opencode", name="OpenCode", mission="History of coding work done in OpenCode on Jose's Mac")`.

## The loop

1. **Recall at session start**, and again when the topic shifts: `recall(query=<Jose's ask plus key nouns>, bank_id="jose", budget="mid", max_tokens=2048)`, then the same with `bank_id="opencode"`. Treat the results as a colleague's notes; trust Jose over stale memory.
2. **Reflect only when needed** ("what do you know about me", cross-memory questions): `reflect(query, bank_id)`. It is slower and costs more.
3. **Retain once per turn** into `opencode`: `retain(bank_id="opencode", content=<one compact paragraph: Jose's ask and what was decided or done>, context="conversation", timestamp=<ISO time>, tags=["project:<repo or dir>"], document_id=<session id>)`. Retain is async; use `sync_retain` only when you must recall it immediately.
4. **Durable facts about Jose** (a preference, a rule, "remember that..."): a separate `retain(bank_id="jose", content=..., context="preference" or "decision")` right away. Check with `recall` first so you do not store a duplicate. Correct a wrong fact with `invalidate_memory` or `update_memory`, then retain the correction.

## Retaining well

- Retain costs about $3 per million characters. Keep each retain to a few sentences. Never retain raw tool output, file contents, diffs or long code, only the decision and where it lives.
- Replace anything that looks like a secret (keys, tokens, passwords, connection strings, cookies) with `[redacted]`. Never store credentials.
- Do not retain status chatter ("running tests", "done") or history already in the session log.

## Alongside other memory

The `agent-memory` plugin (git repo `~/agent-memory`, injected `agent-memory-guide`) and OpenCode session search (`tools.opencode.session.search`) still work and are unchanged. Use session search for exact earlier work and Hindsight for durable cross-session and cross-assistant memory. If the injected `agent-memory-guide` conflicts with this skill about where durable facts about Jose go, ask Jose once.

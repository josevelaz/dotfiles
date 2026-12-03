---
name: honcho-memory
description: Fallback for cross-session memory when Honcho tools are absent. Honcho was retired in Nov 2026; the active memory is the agent-memory plugin, with tools.memory.*, OpenCode session search and a weekly cleanup dream. Use this to recall or save durable facts about the user.
license: MIT
---

# Cross-session memory

Honcho was tried in Nov 2026 and retired. The active memory is the agent-memory plugin, backed by the git repo `~/agent-memory`. Its guide and index are injected into every session as `agent-memory-guide` and `agent-memory`; follow that guide when this skill and the injected guide disagree.

## Past sessions are the record

Before guessing or asking about earlier work, search the log:

- `tools.opencode.session.search({ query, scope: "all" })` finds sessions by title, user and assistant text and compaction summaries, not tool output.
- `tools.opencode.session.read({ sessionID, messageID })` reads around a match.
- A note's `source` names the session and message it came from; read it when you need detail.

## Notes are a small cache

Write a note only for what an agent must know before it would think to search:

- the user's rules and corrections;
- traps that fail without a clear error;
- where things live and how to run them.

Do not write history, progress or status notes; the session log already holds them. Keep one fact in one place, cite `source: opencode session ses_…/msg_…`, and update or remove stale entries instead of adding contradictions. Never store credentials.

Read `tools.memory.read({ path: "MEMORY.md" })` for the index, then the linked topic file, before working in an area the index names. Change notes with `tools.memory.write`, `tools.memory.edit` and `tools.memory.delete`; each call commits.

## When Honcho tools really are present

In a session that has `honcho_search`, `honcho_chat` and `honcho_create_conclusion`, those still reach the old workspace, but they are not this user's primary memory. Skip memory for throwaway or mechanical work.

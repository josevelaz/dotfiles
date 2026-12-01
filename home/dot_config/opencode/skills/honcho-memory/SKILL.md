---
name: honcho-memory
description: Fallback for cross-session memory when Honcho tools are absent. Honcho was retired in Nov 2026; the active memory is the agent-memory plugin with tools.memory.* and the nightly dream. Use this to recall or save durable facts about the user.
license: MIT
---

# Cross-session memory

Honcho was tried in Nov 2026 and retired. The active memory is the agent-memory plugin, backed by the git repo `~/agent-memory`. Its guide and index are injected into every session as `agent-memory-guide` and `agent-memory`; follow that guide when this skill and the injected guide disagree.

## Pull memory

Before work that touches the user's preferences, past decisions or conventions:

- `tools.memory.read({ path: "MEMORY.md" })` for the index, then the linked topic file.
- `tools.memory.search({ query: "..." })` to find a fact across repos.
- Read a topic file before working in an area the index names.

## Save memory

Use `tools.memory.write`, `tools.memory.edit` or `tools.memory.delete`. Each call commits. Keep one fact in one place, with a source and date, and update or remove stale entries instead of adding contradictions. Never store credentials.

`tools.memory.flag({ note })` marks a moment for the next nightly dream without writing a full note; use it when something may matter but writing it now would interrupt the task.

## When Honcho tools really are present

In a session that has `honcho_search`, `honcho_chat` and `honcho_create_conclusion`, those still reach the old workspace, but they are not this user's primary memory. Skip memory for throwaway or mechanical work; don't narrate that you checked it.

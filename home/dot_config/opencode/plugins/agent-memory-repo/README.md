# Agent memory repo

Keeps agent memory in git repos that follow the
[Agent Memory Repo spec](https://github.com/AgentMemoryRepo/agentmemoryrepo).
OpenCode loads it from the global plugins directory.

## What it does

- Adds the spec's rules and each repo's `MEMORY.md` to every session as two
  session instruction entries, `agent-memory-guide` and `agent-memory`. OpenCode
  loads them with the core instructions on the first turn; when memory or the
  date changes, the model gets an update notice instead of a new system prompt,
  so the prompt cache survives.
- The guide follows Anthropic's
  [components of agent memory](https://www.anthropic.com/research/components-of-agent-memory):
  it says what memory is for and leaves what to save to the model's judgment,
  tells agents to read a topic file before working on anything the Index names,
  and to save notes when they learn something rather than at the end.
- Adds Code Mode tools in the `memory` namespace: `tools.memory.read`,
  `search`, `flag`, `write`, `edit`, and `delete`. Agents call them inside
  `execute`, so one call can batch many reads. Each write makes one commit.
- `tools.memory.flag({ note })` marks a moment as worth remembering without
  writing a note. Flags go to
  `~/.local/state/agent-memory/flags/<session>.jsonl` (up to 50 per session,
  removed after 30 days). The dream sees them at the top of each transcript
  and a flag count in its session list.
- Adds `/dream`, which lints the repos and asks the agent to add missing
  entries, merge duplicates, drop stale ones, and fix links.
- Creates `~/agent-memory` with a starter `MEMORY.md` if the folder is missing
  or empty.

## Inspect memory

### In OpenCode

Type `/memory`, or press `Ctrl+P` and pick **Browse agent memory**. It reads
the files without calling a model.

- The list shows every memory file with its first entry and the date it last
  changed. Typing searches file names first, then file contents.
- `Enter` opens a file and shows its raw text, including `[[links]]` and
  `[key: value]` metadata.
- In a file: `l` lists its links and backlinks, `h` shows the commits that
  changed it, and `Enter` on a commit shows the diff. `o` opens the file in
  Obsidian, and `b` goes back.
- In the list: `Ctrl+H` shows the repo's full history, and `Ctrl+O` opens the
  selected file in Obsidian.

The server plugin serves this data over the `agent-memory` RPC (`rpc.ts`):
`snapshot` returns every file and the last 200 commits, and `diff` returns
one commit.

### In Obsidian

`~/agent-memory` is registered as an Obsidian vault named `agent-memory`.
Obsidian reads `[[path]]` links as the spec writes them, and adds a graph view,
backlinks, and search. Its settings live in `.obsidian/`, which the repo's
`.gitignore` excludes.

Edits made in Obsidian are not committed for you. Commit them with git, or the
plugin will refuse memory writes until the repo is clean.

## Scheduled dream

OpenCode's native automation runs the dream every four hours: 03:00, 07:00,
11:00, 15:00, 19:00, and 23:00, in local time. The plugin does not register it
when it loads, so only the machine where you run `enable` gets the schedule.

The automation is a shell action that calls the runner bundled with this
plugin. The runner lives in this folder as `dream.ts`; nothing depends on
`~/.local/bin/agent-memory-dream` or a launchd job. A run with no new sessions
exits without calling a model. The automation needs a session to own it; the
runner creates one, as described below. A run:

1. Lists root sessions updated since the last successful run (24 hours on the
   first run), oldest first, up to 30. It follows `cursor.next` until it reaches
   the checkpoint, so an old checkpoint cannot hide sessions behind the newest
   page. If the history does not reach the checkpoint after 100 pages, the run
   fails and leaves the checkpoint unchanged. Sessions with the metadata
   `agentMemoryDream: true` are skipped.
2. Runs `/dream` with the session list in one long-lived dream session, whose ID
   is in `~/.local/state/agent-memory-dream/session-id`. It sets the session's
   agent to `memory-dream` and its model to `opencode-go/deepseek-v4.1-flash`
   with the `high` variant on each run. If the session is gone, it creates a
   new one in `~/agent-memory` with the metadata `agentMemoryDream: true` and
   saves its ID.
3. Waits for it to finish and logs the summary to
   `~/Library/Logs/agent-memory-dream.log` on macOS, or
   `~/.local/state/agent-memory-dream/dream.log` elsewhere. On success it writes
   a mark to `~/.local/state/agent-memory-dream/last-success-ms`: the run time,
   or the last reviewed session's update time when more than 30 sessions were
   waiting, so the rest are reviewed in the next run. A failure shows a
   notification and leaves the mark unchanged, so the next run covers the same
   sessions.
4. After a successful run, compacts the dream session so it stays small between
   runs. A failed compaction is logged but does not fail the run.

Set `AGENT_MEMORY_DIR` when enabling the routine or running it by hand to use a
different memory repo. The routine saves that directory in its command. The
default is `~/agent-memory`.

The automation also needs a session to own it. The runner creates one titled
`Agent memory dream schedule` in `~/agent-memory`, with the metadata
`agentMemoryDream: true`, and permissions that deny everything except the exact
shell command that starts the runner. It never receives a model prompt. The
automation record stores this owner session's ID, so no extra state file is
needed. On later `enable` runs the runner reuses the owner from the record.

The plugin defines the `memory-dream` agent at load time. The agent can use
`execute` and `memory`, and read files under `~/.local/share/opencode/tool-output/`,
where OpenCode saves tool output it cuts off. The plugin keeps only `execute`
and `read` as direct tools in dream sessions.

OpenCode cuts off tool results over 51,200 bytes by default. Dream sessions run
in `~/agent-memory`, so `~/agent-memory/.opencode/opencode.jsonc` raises the
limit to 250,000 bytes for sessions in that folder only:

```jsonc
{ "tool_output": { "max_bytes": 250000, "max_lines": 10000 } }
```

The memory repo's `.git/info/exclude` lists `.opencode/`, so the file stays out
of git and the repo stays clean. On a new machine, create both by hand. The
scheduled prompt tells the agent to keep each `execute` result under 200,000
bytes.

`tools.memory.session_transcript` works only in dream sessions. It reads a
session's title, directory, flags, user and assistant text, tool calls with
their inputs (up to 1,000 characters) and results (start and end, 600
characters), and shell commands. Results let the dream check notes against
what actually happened. Transcripts over 150,000 characters lose their middle.

### Enable

After `chezmoi apply`, load the plugin and register the schedule on this machine:

```sh
opencode reload
bun ~/.config/opencode/plugins/agent-memory-repo/dream.ts enable
```

If `bun` is a mise shim that refuses the config, run the absolute bun binary
instead: `~/.local/share/mise/installs/bun/latest/bin/bun`. The runner records
that stable bun path in the automation, so bun upgrades do not require another
`enable`.

`enable` is idempotent. It creates the owner session if needed, creates the
cron automation, resumes a paused one, and replaces one whose command,
schedule, time zone, or owner is out of date. It prints the automation ID,
status, next run, and command. An existing active automation is paused before
its replacement is created, so a failed registration leaves the old one
paused rather than firing with stale settings.

### Disable

```sh
bun ~/.config/opencode/plugins/agent-memory-repo/dream.ts disable
```

`disable` pauses the automation and keeps the record. Run `enable` to resume.
To remove it completely, delete the automation in OpenCode's automations view;
`enable` will create a fresh one.

### Inspect

```sh
bun ~/.config/opencode/plugins/agent-memory-repo/dream.ts status
opencode api get /api/experimental/automation
tail -n 100 ~/Library/Logs/agent-memory-dream.log
```

`status` prints the automation record, whether it matches this checkout's
runner and schedule, the owner session, the checkpoint, the dream session, and
the log path. On Linux the log is
`~/.local/state/agent-memory-dream/dream.log`.

Run a dream now without waiting for the schedule:

```sh
bun ~/.config/opencode/plugins/agent-memory-repo/dream.ts run
```

After you change the plugin, run `opencode reload` so the background service,
which owns the automation and runs the dream, loads the new code.

## Sync

When the branch has an upstream, the plugin runs `git fetch` and
`git merge --ff-only @{u}` on load, before each write, and at most every five
minutes during sessions. It avoids `git pull`: the plugin loads once per
project folder, and concurrent pulls corrupted `FETCH_HEAD` ("Cannot
fast-forward to multiple branches"). It pushes
after each commit. It never merges, resets, or force-pushes. Failures show as a
sync warning in the agent's context.

Writes are refused while a repo has uncommitted changes.

`~/agent-memory` syncs with the private repo
[josevelaz/agent-memory](https://github.com/josevelaz/agent-memory). On another
machine, clone it before starting OpenCode:

```sh
git clone git@github.com:josevelaz/agent-memory.git ~/agent-memory
```

## Settings

| Env var              | Option  | Default            |
| -------------------- | ------- | ------------------ |
| `AGENT_MEMORY_REPOS` | `repos` | `~/agent-memory`   |
| `AGENT_MEMORY_SYNC`  | `sync`  | `push`             |

`AGENT_MEMORY_REPOS` takes paths separated by `:`. Each repo's folder name is
its name in tools, so folder names must differ. `sync` is `push`, `pull`, or
`off`. Env vars win over options. The background service reads env vars when it
starts, so run `opencode service restart` after you change them.

## Check

```sh
bun install
bun run typecheck
```

`typecheck` covers the server plugin and the dream runner. `tui.tsx` also needs
`@opentui/core`, `@opentui/solid`, `@opencode/theme`, and `solid-js`, which
OpenCode provides at runtime.

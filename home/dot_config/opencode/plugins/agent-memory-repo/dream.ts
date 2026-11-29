import { execFile, spawn } from "node:child_process"
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises"
import { accessSync, constants } from "node:fs"
import { homedir } from "node:os"
import { delimiter, dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

const run = promisify(execFile)

const NAME = "agent-memory-dream"
const OWNER_TITLE = "Agent memory dream schedule"
const DREAM_TITLE = "Nightly memory dream"
const SCHEDULE = "0 3,7,11,15,19,23 * * *"
const MAX_SESSIONS = 30
const MAX_PAGES = 100
const MODEL = { providerID: "opencode-go", id: "deepseek-v4.1-flash", variant: "high" }
const AGENT = "memory-dream"
const API_TIMEOUT_MS = 30 * 60_000
const METADATA_KEY = "agentMemoryDream"

const verb = process.argv[2] ?? "run"
const defaultMemoryDir = join(homedir(), "agent-memory")
const memoryDir = resolve((verb === "run" && process.argv[3]) || process.env.AGENT_MEMORY_DIR?.trim() || defaultMemoryDir)
const stateDir = join(homedir(), ".local", "state", "agent-memory-dream")
const sinceFile = join(stateDir, "last-success-ms")
const dreamSessionFile = join(stateDir, "session-id")
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

const here = dirname(fileURLToPath(import.meta.url))
const runner = join(here, "dream.ts")

type Session = {
  id: string
  title?: string
  metadata?: Record<string, unknown>
  location?: { directory?: string }
  time?: { updated?: number }
}

type Automation = {
  id: string
  name: string
  sessionID?: string
  status: string
  tz: string
  trigger: { type: string; cron?: string; tz?: string }
  action: { type: string; command?: string }
  nextDueAt?: number
  lastRunAt?: number
  lastOutcome?: string
  runCount?: number
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`
}

function isExecutable(path: string): boolean {
  try {
    accessSync(path, constants.X_OK)
    return true
  } catch {
    return false
  }
}

function findBin(bin: string, fixed: string[], fallback: string): string {
  return [...fixed, ...(process.env.PATH ?? "").split(delimiter).filter(Boolean).map((dir) => join(dir, bin))]
    .find(isExecutable) ?? fallback
}

function commandLine(): string {
  const runtime = findBin("bun", [
    join(homedir(), ".local", "share", "mise", "installs", "bun", "latest", "bin", "bun"),
    join(homedir(), ".local", "share", "mise", "shims", "bun"),
    "/opt/homebrew/bin/bun",
    "/usr/local/bin/bun",
  ], process.execPath)
  return `${shellQuote(runtime)} ${shellQuote(runner)} run ${shellQuote(memoryDir)}`
}

function ownerPermissions() {
  return [
    { action: "*", resource: "*", effect: "deny" },
    { action: "shell", resource: commandLine(), effect: "allow" },
  ]
}

const opencode = findBin("opencode", [
  join(homedir(), ".opencode", "bin", "opencode"),
  "/opt/homebrew/bin/opencode",
  "/usr/local/bin/opencode",
  "/usr/bin/opencode",
], "opencode")

function envPath(): string {
  return [
    join(homedir(), ".opencode", "bin"),
    join(homedir(), ".local", "share", "mise", "shims"),
    join(homedir(), ".local", "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    "/usr/bin",
    "/bin",
    "/usr/sbin",
    "/sbin",
    process.env.PATH ?? "",
  ].filter(Boolean).join(":")
}

async function api(method: string, path: string, body?: unknown, timeout = API_TIMEOUT_MS): Promise<any> {
  const args = ["api", method, path]
  if (body !== undefined) args.push("--data", JSON.stringify(body))
  const { stdout } = await run(opencode, args, {
    timeout,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, PATH: envPath(), GIT_TERMINAL_PROMPT: "0" },
  })
  const text = stdout.trim()
  return text ? JSON.parse(text) : undefined
}

function isNotFound(error: unknown): boolean {
  const failure = error as { stdout?: string; stderr?: string; message?: string }
  return [failure.stdout, failure.stderr, failure.message].some((text) => typeof text === "string" && /\b404\b|not found/i.test(text))
}

function logPath(): string {
  return process.platform === "darwin"
    ? join(homedir(), "Library", "Logs", "agent-memory-dream.log")
    : join(stateDir, "dream.log")
}

async function log(message: string): Promise<void> {
  const line = `${new Date().toISOString()} ${message}\n`
  await mkdir(dirname(logPath()), { recursive: true })
  await appendFile(logPath(), line)
  process.stdout.write(line)
}

function notify(body: string): void {
  const title = "Agent memory dream failed"
  const command = process.platform === "darwin"
    ? ["osascript", ["-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run", "--", title, body]]
    : ["notify-send", ["--app-name=OpenCode", title, body]]
  try {
    const child = spawn(command[0] as string, command[1] as string[], { stdio: "ignore", detached: true })
    child.on("error", () => {})
    child.unref()
  } catch {}
}

async function readNumber(path: string): Promise<number | undefined> {
  try {
    const value = Number((await readFile(path, "utf8")).trim())
    return Number.isFinite(value) && value > 0 ? value : undefined
  } catch {
    return undefined
  }
}

async function readText(path: string): Promise<string | undefined> {
  try {
    return (await readFile(path, "utf8")).trim() || undefined
  } catch {
    return undefined
  }
}

async function session(id: string | undefined): Promise<Session | undefined> {
  if (!id) return undefined
  try {
    return (await api("get", `/api/session/${encodeURIComponent(id)}`, undefined, 60_000))?.data as Session | undefined
  } catch (error) {
    if (isNotFound(error)) return undefined
    throw error
  }
}

async function listAutomations(): Promise<Automation[]> {
  const result = await api("get", "/api/experimental/automation", undefined, 60_000)
  return ((result?.data ?? []) as Automation[]).filter((automation) => automation.name === NAME)
}

function matches(automation: Automation): boolean {
  return automation.action?.type === "shell"
    && automation.action.command === commandLine()
    && automation.trigger?.type === "cron"
    && automation.trigger.cron === SCHEDULE
    && (automation.trigger.tz ?? automation.tz) === timeZone
}

function isOwner(candidate: Session | undefined): boolean {
  return candidate?.title === OWNER_TITLE && candidate.metadata?.[METADATA_KEY] === true
}

async function ownerSessions(): Promise<Session[]> {
  const search = encodeURIComponent(OWNER_TITLE)
  return ((await api("get", `/api/session?parentID=null&order=desc&limit=50&search=${search}`, undefined, 60_000))?.data ?? []) as Session[]
}

async function verifyOwner(id: string): Promise<Session> {
  const owner = await session(id)
  if (!isOwner(owner) || owner?.location?.directory !== memoryDir) throw new Error(`owner session ${id} is missing, moved, or no longer marked ${METADATA_KEY}`)
  return owner
}

async function ensureOwner(sessions: Session[]): Promise<Session> {
  const found = sessions.find((candidate) => isOwner(candidate) && candidate.location?.directory === memoryDir)
  const owner = found ?? (await api("post", "/api/session", {
    title: OWNER_TITLE,
    location: { directory: memoryDir },
    metadata: { [METADATA_KEY]: true },
    permissions: ownerPermissions(),
  })).data as Session
  await api("patch", `/api/session/${owner.id}`, { permissions: ownerPermissions() })
  return verifyOwner(owner.id)
}

function describe(automation: Automation): string {
  const next = automation.nextDueAt ? new Date(automation.nextDueAt).toISOString() : "none"
  const last = automation.lastRunAt ? new Date(automation.lastRunAt).toISOString() : "never"
  return [
    `id: ${automation.id}`,
    `status: ${automation.status}`,
    `trigger: ${automation.trigger?.type} ${automation.trigger?.cron ?? ""} ${automation.trigger?.tz ?? automation.tz}`.trim(),
    `command: ${automation.action?.command ?? automation.action?.type}`,
    `session: ${automation.sessionID ?? "none"}`,
    `next: ${next}`,
    `last run: ${last}`,
    `last outcome: ${automation.lastOutcome ?? "none"}`,
    `runs: ${automation.runCount ?? 0}`,
  ].join("\n")
}

async function enable(): Promise<void> {
  await mkdir(memoryDir, { recursive: true })
  await mkdir(stateDir, { recursive: true })
  try {
    await api("get", `/api/agent/${AGENT}`, undefined, 30_000)
  } catch {
    throw new Error(`agent ${AGENT} is not loaded; run opencode reload first`)
  }
  const automations = await listAutomations()
  if (automations.length > 1) {
    throw new Error(`found ${automations.length} automations named ${NAME}: ${automations.map((automation) => automation.id).join(", ")}. Remove all but one, then run enable again.`)
  }
  const existing = automations[0]
  if (existing && matches(existing)) {
    const owner = await session(existing.sessionID)
    if (isOwner(owner) && owner?.location?.directory === memoryDir) {
      await api("patch", `/api/session/${owner.id}`, { permissions: ownerPermissions() })
      if (existing.status === "paused") {
        const resumed = (await api("post", `/api/experimental/automation/${existing.id}/resume`, {}, 60_000)).data as Automation
        await log(`enabled ${NAME}: resumed ${existing.id}`)
        process.stdout.write(`${describe(resumed)}\n`)
        return
      }
      if (existing.status === "active") {
        await log(`enabled ${NAME}: ${existing.id} already matches the schedule and command`)
        process.stdout.write(`${describe(existing)}\n`)
        return
      }
    }
    await log(`existing automation ${existing.id} is unusable (owner ${existing.sessionID ?? "none"}); replacing it`)
  }
  if (existing && existing.status === "active") {
    await api("post", `/api/experimental/automation/${existing.id}/pause`, {}, 60_000)
    await log(`paused ${existing.id} before replacing it`)
  }
  const owner = await ensureOwner(await ownerSessions())
  const created = (await api("post", "/api/experimental/automation", {
    sessionID: owner.id,
    name: NAME,
    trigger: { type: "cron", cron: SCHEDULE, tz: timeZone },
    action: { type: "shell", command: commandLine() },
  }, 60_000)).data as Automation
  if (existing) {
    await api("delete", `/api/experimental/automation/${existing.id}`, undefined, 60_000)
    await log(`removed replaced automation ${existing.id}`)
  }
  await log(`enabled ${NAME}: created ${created.id} on owner session ${owner.id}`)
  process.stdout.write(`${describe(created)}\n`)
}

async function disable(): Promise<void> {
  const automations = await listAutomations()
  if (automations.length === 0) {
    process.stdout.write(`${NAME} is not scheduled.\n`)
    return
  }
  for (const automation of automations) {
    if (automation.status === "paused") {
      process.stdout.write(`${automation.id} is already paused.\n`)
      continue
    }
    await api("post", `/api/experimental/automation/${automation.id}/pause`, {}, 60_000)
    await log(`disabled ${NAME}: paused ${automation.id}`)
    process.stdout.write(`${automation.id} paused.\n`)
  }
}

async function status(): Promise<void> {
  const automations = await listAutomations()
  if (automations.length === 0) {
    process.stdout.write(`${NAME} is not scheduled.\n`)
  }
  for (const automation of automations) {
    process.stdout.write(`${describe(automation)}\n`)
    process.stdout.write(`matches this checkout: ${matches(automation) ? "yes" : "no"}\n`)
    const owner = await session(automation.sessionID)
    process.stdout.write(`owner session: ${isOwner(owner) ? owner?.id : "missing"}\n\n`)
  }
  const since = await readNumber(sinceFile)
  const dream = await readText(dreamSessionFile)
  process.stdout.write(`schedule: ${SCHEDULE} (${timeZone})\n`)
  process.stdout.write(`command: ${commandLine()}\n`)
  process.stdout.write(`memory: ${memoryDir}\n`)
  process.stdout.write(`checkpoint: ${since ? new Date(since).toISOString() : "none"}\n`)
  process.stdout.write(`dream session: ${dream ?? "none"}\n`)
  process.stdout.write(`log: ${logPath()}\n`)
}

async function sessionsSince(since: number): Promise<Session[]> {
  const all = new Map<string, Session>()
  let cursor: string | undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const path = cursor
      ? `/api/session?limit=200&cursor=${encodeURIComponent(cursor)}`
      : "/api/session?parentID=null&order=desc&limit=200"
    const result = await api("get", path, undefined, 120_000)
    const data = (result?.data ?? []) as Session[]
    for (const candidate of data) all.set(candidate.id, candidate)
    cursor = result?.cursor?.next ?? undefined
    const oldest = data.at(-1)?.time?.updated
    if (!cursor || data.length === 0 || (oldest !== undefined && oldest <= since)) {
      return [...all.values()]
        .filter((candidate) => (candidate.time?.updated ?? 0) > since)
        .filter((candidate) => candidate.metadata?.[METADATA_KEY] !== true)
        .sort((a, b) => (a.time?.updated ?? 0) - (b.time?.updated ?? 0))
    }
  }
  throw new Error(`session history did not reach the checkpoint after ${MAX_PAGES} pages; refusing to advance it`)
}

function sessionLines(sessions: Session[]): string {
  return sessions
    .map((candidate) => `- ${candidate.id} | ${candidate.title || "untitled"} | ${candidate.location?.directory ?? "unknown"}`)
    .join("\n")
}

function firstAssistantText(messages: unknown): string {
  if (!Array.isArray(messages)) return ""
  for (const message of messages as Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>) {
    if (message.type !== "assistant" || !Array.isArray(message.content)) continue
    const text = message.content.filter((part) => part.type === "text" && part.text).map((part) => part.text).join("\n").trim()
    if (text) return text
  }
  return ""
}

async function dreamSession(): Promise<string> {
  const saved = await readText(dreamSessionFile)
  const existing = await session(saved)
  if (existing?.metadata?.[METADATA_KEY] === true && existing.location?.directory === memoryDir) {
    const { id } = existing
    await api("post", `/api/session/${id}/agent`, { agent: AGENT }, 60_000)
    await api("post", `/api/session/${id}/model`, { model: MODEL }, 60_000)
    await log(`reusing dream session ${id}`)
    return id
  }
  const created = await api("post", "/api/session", {
    title: DREAM_TITLE,
    agent: AGENT,
    model: MODEL,
    location: { directory: memoryDir },
    metadata: { [METADATA_KEY]: true },
  })
  const id = created.data.id as string
  await writeFile(dreamSessionFile, `${id}\n`)
  await log(`created dream session ${id}`)
  return id
}

async function dream(): Promise<number> {
  const started = Date.now()
  await mkdir(stateDir, { recursive: true })
  await log("--- run started")
  const since = (await readNumber(sinceFile)) ?? started - 86_400_000
  const waiting = await sessionsSince(since)
  if (waiting.length === 0) {
    await writeFile(sinceFile, `${started}\n`)
    await log(`no sessions since ${new Date(since).toISOString()}; nothing to do`)
    return 0
  }
  const sessions = waiting.slice(0, MAX_SESSIONS)
  const nextSince = waiting.length > MAX_SESSIONS ? (sessions.at(-1)?.time?.updated ?? started) : started
  const list = sessionLines(sessions)
  await log(`reviewing ${sessions.length} sessions${waiting.length > MAX_SESSIONS ? " (backlog remains)" : ""}:\n${list}`)
  const id = await dreamSession()
  const submitted = Date.now()
  await api("post", `/api/session/${id}/command`, { name: "dream", text: list }, 60_000)
  await api("post", `/api/experimental/session/${id}/wait`, {}, API_TIMEOUT_MS)
  const path = `/api/session/${id}/message?order=desc&limit=1`
  const [idle, assistant] = await Promise.all([
    api("get", `${path}&type=idle`, undefined, 120_000),
    api("get", `${path}&type=assistant`, undefined, 120_000),
  ])
  const lastIdle = idle?.data?.[0]
  const outcome = lastIdle?.time?.created >= submitted ? lastIdle.outcome : "unknown"
  await log(`outcome: ${outcome}`)
  const summary = assistant?.data?.[0]?.time?.created >= submitted ? firstAssistantText(assistant.data) : ""
  if (summary) await log(`summary:\n${summary}`)
  if (outcome !== "succeeded") {
    notify(`See ${logPath()}`)
    return 1
  }
  await writeFile(sinceFile, `${nextSince}\n`)
  await log(`checkpoint: ${new Date(nextSince).toISOString()}`)
  try {
    const { stdout } = await run("git", ["-C", memoryDir, "status", "-sb"], { timeout: 30_000 })
    await log(stdout.trim())
  } catch (error) {
    await log(`git status failed: ${(error as Error).message}`)
  }
  try {
    await api("post", `/api/session/${id}/compact`, {}, 60_000)
    await api("post", `/api/experimental/session/${id}/wait`, {}, API_TIMEOUT_MS)
    await log("compacted dream session")
  } catch (error) {
    await log(`compaction failed; the next run reuses the session uncompacted: ${(error as Error).message}`)
  }
  return 0
}

async function main(): Promise<void> {
  if (verb === "run") {
    process.exitCode = await dream()
    return
  }
  if (verb === "enable") {
    await enable()
    return
  }
  if (verb === "disable") {
    await disable()
    return
  }
  if (verb === "status") {
    await status()
    return
  }
  process.stderr.write(`Usage: ${runner} [run|enable|disable|status]\n`)
  process.exitCode = 2
}

main().catch(async (error) => {
  process.exitCode = 1
  await log(`failed: ${(error as Error).message}`).catch(() => {})
  notify(`See ${logPath()}`)
})

import { execFile } from "node:child_process"
import { constants } from "node:fs"
import { access, stat } from "node:fs/promises"
import { delimiter, resolve } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { promisify } from "node:util"

export const DEFAULT_CUA_WORKSPACE = (process.env.CUA_OMNIWM_WORKSPACE ?? "10").trim() || "10"
export type OmniWmMoveResult = { moved: boolean; workspace?: string; opaqueId?: string; skipped?: string }

type OmniWindow = {
  id: string
  pid: number
  windowId: number
  workspace?: { rawName: string; displayName: string; number: number }
}

const run = promisify(execFile)

export async function findOmniWmBinary(): Promise<string | undefined> {
  const candidates = [
    process.env.OMNIWMCTL_PATH,
    "/opt/homebrew/bin/omniwmctl",
    "/usr/local/bin/omniwmctl",
    ...(process.env.PATH ?? "").split(delimiter).filter(Boolean).map((dir) => resolve(dir, "omniwmctl")),
  ]
  for (const path of candidates) {
    if (!path) continue
    try {
      await access(path, constants.X_OK)
      if ((await stat(path)).isFile()) return resolve(path)
    } catch {
      continue
    }
  }
}

async function lookup(binary: string, windowId: number, pid?: number, timeout = 2500, signal?: AbortSignal) {
  const { stdout } = await run(binary, ["query", "windows", "--fields", "id,pid,window-id,workspace", "--json"], {
    timeout,
    signal,
  })
  const windows: OmniWindow[] = JSON.parse(stdout).result.payload.windows
  const exact = windows.find((w) => w.windowId === windowId)
  if (exact || pid === undefined) return exact
  const matches = windows.filter((w) => w.pid === pid)
  return matches.length === 1 ? matches[0] : undefined
}

export async function getWindowWorkspace(windowId: number, pid?: number): Promise<string | undefined> {
  if (process.platform !== "darwin") return
  const binary = await findOmniWmBinary()
  if (binary) return (await lookup(binary, windowId, pid).catch(() => undefined))?.workspace?.rawName
}

export async function moveWindowToWorkspace(input: {
  windowId: number
  pid: number
  workspace: string
  signal?: AbortSignal
  timeoutMs?: number
}): Promise<OmniWmMoveResult> {
  const { windowId, pid, workspace, signal, timeoutMs = 2500 } = input
  const binary = process.platform === "darwin" && (await findOmniWmBinary())
  if (!binary) return { moved: false, skipped: "omniwmctl_unavailable" }
  const deadline = Date.now() + timeoutMs
  try {
    while (Date.now() < deadline) {
      signal?.throwIfAborted()
      const match = await lookup(binary, windowId, pid, Math.max(1, deadline - Date.now()), signal)
      if (match?.id) {
        const current = match.workspace
        const opaqueId = match.id
        if (current && [current.rawName, current.displayName, String(current.number)].includes(workspace))
          return { moved: false, workspace, opaqueId, skipped: "already_on_workspace" }
        await run(binary, ["window", "move-to-workspace", opaqueId, workspace], { timeout: 3000, signal })
        return { moved: true, workspace, opaqueId }
      }
      await sleep(Math.max(0, Math.min(150, deadline - Date.now())), undefined, { signal })
    }
    return { moved: false, skipped: "window_not_found" }
  } catch (error) {
    signal?.throwIfAborted()
    return { moved: false, skipped: error instanceof Error ? error.message : "omniwmctl_failed" }
  }
}

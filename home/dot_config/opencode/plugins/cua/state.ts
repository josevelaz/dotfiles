export type WindowBounds = { x: number; y: number; width: number; height: number }
export type WindowRecord = {
  id?: string
  windowId: number
  pid: number
  appName: string
  bundleId?: string
  title: string
  bounds?: WindowBounds
  isOnScreen?: boolean
  openedByAgent: boolean
  lastUsed: number
}
export type ElementFrame = { x: number; y: number; w: number; h: number }
export type SnapshotElement = {
  ref: string
  index: number
  token?: string
  role: string
  label: string
  value?: string
  frame?: ElementFrame
  parentIndex?: number
  depth: number
}
export type StoredSnapshot = {
  generation: number
  windowId: number
  pid: number
  lines: string[]
  byRef: Map<string, SnapshotElement>
  elements: SnapshotElement[]
  createdAt: number
}
export type WindowHandle = number | string
export type ParsedKey =
  | { kind: "single"; key: string; modifiers: string[] }
  | { kind: "hotkey"; keys: string[] }

export function normalizeCuaSession(sessionID: string): string {
  return `oc-${sessionID.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "default"}`
}

function modifier(name: string, platform: NodeJS.Platform): string | undefined {
  switch (name) {
    case "cmd":
    case "command":
    case "meta":
    case "super": return "cmd"
    case "controlormeta": return platform === "darwin" ? "cmd" : "ctrl"
    case "ctrl":
    case "control": return "ctrl"
    case "alt":
    case "option": return "option"
    case "shift":
    case "fn": return name
  }
}

const keyAliases = new Map([
  ["enter", "return"], ["esc", "escape"], ["backspace", "delete"], [" ", "space"],
  ["arrowup", "up"], ["arrowdown", "down"], ["arrowleft", "left"], ["arrowright", "right"],
])

export function parseKeySpec(spec: string, platform: NodeJS.Platform = process.platform): ParsedKey {
  if (spec !== " " && !spec.trim()) throw new Error("Key specification is empty")
  const parts = spec === "+" ? ["+"] : spec.split("+")
  const modifiers = new Set<string>()
  let key: string | undefined
  for (const part of parts) {
    const name = part === " " ? part : part.trim().toLowerCase()
    if (!name) throw new Error(`Empty key in shortcut: ${spec}`)
    const mod = modifier(name, platform)
    if (mod) modifiers.add(mod)
    else if (key) throw new Error(`Expected one non-modifier key in shortcut: ${spec}`)
    else key = keyAliases.get(name) ?? name
  }
  if (!key) throw new Error(`Shortcut needs a non-modifier key: ${spec}`)
  return modifiers.size ? { kind: "hotkey", keys: [...modifiers, key] } : { kind: "single", key, modifiers: [] }
}

const blocked = new Set([
  "cmd+ctrl+q", "cmd+shift+q", "cmd+option+shift+q", "cmd+option+escape", "ctrl+option+delete",
])

export function assertSafeKey(parsed: ParsedKey): void {
  const parts = parsed.kind === "single" ? [...parsed.modifiers, parsed.key] : parsed.keys
  const normalized = parseKeySpec(parts.join("+"))
  if (normalized.kind === "single") return
  const mods = normalized.keys.slice(0, -1).sort()
  const key = normalized.keys.at(-1)
  const shortcut = [...mods, key].join("+")
  const power = (key === "power" || key === "eject") && (mods.includes("cmd") || mods.includes("ctrl"))
  if (blocked.has(shortcut) || power) throw new Error(`Blocked system shortcut: ${shortcut}`)
}

export function formatDiffLines(prevLines: string[], nextLines: string[]): string[] {
  const m = prevLines.length
  const n = nextLines.length
  const changes: string[] = []
  if (Math.max(m, n) > 800) {
    for (let i = 0; i < Math.max(m, n); i++) {
      if (prevLines[i] === nextLines[i]) continue
      if (i < m) changes.push("- " + prevLines[i])
      if (i < n) changes.push("+ " + nextLines[i])
    }
    return changes
  }
  const lcs = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      lcs[i][j] = prevLines[i] === nextLines[j]
        ? 1 + lcs[i + 1][j + 1]
        : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }
  let i = 0
  let j = 0
  while (i < m || j < n) {
    if (prevLines[i] === nextLines[j]) {
      i++
      j++
    } else if (j === n || (i < m && lcs[i + 1][j] >= lcs[i][j + 1])) {
      changes.push("- " + prevLines[i++])
    } else {
      changes.push("+ " + nextLines[j++])
    }
  }
  return changes
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {}
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function readBounds(value: unknown): WindowBounds | undefined {
  const box = record(value)
  const { x, y } = box
  const width = box.width ?? box.w
  const height = box.height ?? box.h
  if (finite(x) && finite(y) && finite(width) && finite(height)) return { x, y, width, height }
}

type RawWindow = Pick<WindowRecord, "windowId" | "pid" | "appName" | "title" | "bounds" | "isOnScreen"> & { zIndex?: number }

export function normalizeRawWindows(raw: unknown): RawWindow[] {
  const content = record(raw).structuredContent ?? raw
  const rows = Array.isArray(content) ? content : record(content).windows
  if (!Array.isArray(rows)) return []
  const windows: RawWindow[] = []
  for (const row of rows) {
    const { window_id, pid, app_name, title, bounds, is_on_screen, z_index } = record(row)
    if (!finite(window_id) || !Number.isSafeInteger(window_id) || !finite(pid) || !Number.isSafeInteger(pid)) continue
    const window: RawWindow = {
      windowId: window_id,
      pid,
      appName: typeof app_name === "string" ? app_name : "",
      title: typeof title === "string" ? title : "",
    }
    const box = readBounds(bounds)
    if (box) window.bounds = box
    if (typeof is_on_screen === "boolean") window.isOnScreen = is_on_screen
    if (finite(z_index)) window.zIndex = z_index
    windows.push(window)
  }
  return windows
}

export function elementCenter(el: SnapshotElement): { x: number; y: number } {
  if (!el.frame) throw new Error(`Element ${el.ref} has no frame`)
  const { x, y, w, h } = el.frame
  return { x: Math.round(x + w / 2), y: Math.round(y + h / 2) }
}

function parseElement(raw: unknown, i: number): SnapshotElement {
  const { element_index, element_token, role, label, value, frame, parent_index, depth } = record(raw)
  const el: SnapshotElement = {
    ref: `e${i + 1}`,
    index: finite(element_index) ? element_index : i,
    role: typeof role === "string" ? role : "unknown",
    label: typeof label === "string" ? label : "",
    depth: finite(depth) ? Math.max(0, Math.trunc(depth)) : 0,
  }
  if (typeof value === "string" && value !== label) el.value = value
  if (typeof element_token === "string") el.token = element_token
  if (finite(parent_index)) el.parentIndex = parent_index
  const box = readBounds(frame)
  if (box) el.frame = { x: box.x, y: box.y, w: box.width, h: box.height }
  return el
}

function outline(el: SnapshotElement, actionable = true): string {
  const role = el.role.replace(/^AX/, "").toLowerCase()
  const label = el.label ? `${JSON.stringify(el.label)} ` : ""
  const value = el.value === undefined ? "" : `value=${JSON.stringify(el.value)} `
  return `${"  ".repeat(Math.min(el.depth, 10))}- ${role} ${label}${value}${actionable ? `[ref=${el.ref}]` : ""}`.trimEnd()
}

function validateAlias(id: string): void {
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id)) throw new Error(`Invalid window alias: ${id}`)
}

export class CuaState {
  private windowsById = new Map<number, WindowRecord>()
  private aliases = new Map<string, number>()
  private snapshots = new Map<number, StoredSnapshot>()
  private activeSessions = new Set<string>()
  private generationCounter = 0

  registerWindow(input: Omit<WindowRecord, "lastUsed">): WindowRecord {
    if (input.id !== undefined) validateAlias(input.id)
    const previous = this.getWindow(input.windowId)
    if (previous && previous.pid !== input.pid) this.removeWindow(input.windowId)
    const window = { ...this.getWindow(input.windowId), ...input, lastUsed: Date.now() }
    if (previous?.pid === input.pid && previous.id) window.id = previous.id
    this.windowsById.set(input.windowId, window)
    return input.id === undefined ? window : this.attachAlias(input.id, input.windowId)
  }

  attachAlias(id: string, windowId: number): WindowRecord {
    validateAlias(id)
    const window = this.getWindow(windowId)
    if (!window) throw new Error(`Unknown window ${windowId}`)
    const alias = id.toLowerCase()
    const oldId = this.aliases.get(alias)
    const oldWindow = oldId === undefined ? undefined : this.getWindow(oldId)
    if (oldWindow) delete oldWindow.id
    if (window.id) this.aliases.delete(window.id.toLowerCase())
    this.aliases.set(alias, windowId)
    window.id = id
    window.lastUsed = Date.now()
    return window
  }

  touchWindow(windowId: number): void {
    const window = this.getWindow(windowId)
    if (window) window.lastUsed = Date.now()
  }

  removeWindow(windowId: number): WindowRecord | undefined {
    const window = this.getWindow(windowId)
    if (window?.id) this.aliases.delete(window.id.toLowerCase())
    this.windowsById.delete(windowId)
    this.snapshots.delete(windowId)
    return window
  }

  listTracked(): WindowRecord[] {
    return [...this.windowsById.values()].sort((a, b) => b.lastUsed - a.lastUsed)
  }

  getWindow(windowId: number): WindowRecord | undefined {
    return this.windowsById.get(windowId)
  }

  findTrackedByHandle(handle: WindowHandle): WindowRecord | undefined {
    if (typeof handle === "number" || /^\d+$/.test(handle)) return this.getWindow(Number(handle))
    if (!handle) return undefined
    const name = handle.toLowerCase()
    const id = this.aliases.get(name)
    if (id !== undefined) return this.getWindow(id)
    const windows = this.listTracked()
    const exact = windows.find(w => w.bundleId === handle) ?? windows.find(w => w.appName.toLowerCase() === name)
    if (exact) return exact
    const matches = windows.filter(w => w.appName.toLowerCase().includes(name) || w.title.toLowerCase().includes(name))
    return matches.length === 1 ? matches[0] : undefined
  }

  saveSnapshot(windowId: number, pid: number, rawElements: unknown[], treeMarkdown?: string, options?: { query?: string; maxItems?: number; observations?: unknown[] }) {
    const prev = this.getSnapshot(windowId)
    const generation = ++this.generationCounter
    const elements = rawElements.map(parseElement)
    const byRef = new Map(elements.map(el => [el.ref, el]))
    const lines = elements.length ? elements.map(el => outline(el)) : treeMarkdown ? treeMarkdown.split(/\r?\n/) : []
    for (const row of options?.observations ?? []) lines.push(outline(parseElement(row, 0), false))
    const diffLines = prev ? formatDiffLines(prev.lines, lines) : null
    this.snapshots.set(windowId, { generation, windowId, pid, lines, byRef, elements, createdAt: Date.now() })
    const query = options?.query?.toLowerCase()
    const limit = Math.max(0, Math.trunc(options?.maxItems ?? 120))
    const visible: string[] = []
    const matching: SnapshotElement[] = []
    let truncated = false
    for (const [i, line] of lines.entries()) {
      if (query && !line.toLowerCase().includes(query)) continue
      if (visible.length >= limit) {
        truncated = true
        break
      }
      visible.push(line)
      if (elements[i]) matching.push(elements[i])
    }
    return { generation, elements: matching, lines: visible, diffLines, hasPrevious: Boolean(prev), truncated }
  }

  getSnapshot(windowId: number): StoredSnapshot | undefined {
    return this.snapshots.get(windowId)
  }

  resolveRef(windowId: number, ref: string): SnapshotElement {
    const snapshot = this.getSnapshot(windowId)
    const element = snapshot?.byRef.get(ref)
    if (element) return element
    const reason = snapshot ? `Ref ${ref} missing from latest snapshot` : "No snapshot"
    throw new Error(`${reason} for window ${windowId}. Run tools.cua.snapshot again.`)
  }

  markSessionActive(cuaSession: string): void {
    this.activeSessions.add(cuaSession)
  }

  hasActiveSession(cuaSession: string): boolean {
    return this.activeSessions.has(cuaSession)
  }

  clearSession(cuaSession: string): void {
    this.activeSessions.delete(cuaSession)
  }

  listActiveSessions(): string[] {
    return [...this.activeSessions]
  }
}

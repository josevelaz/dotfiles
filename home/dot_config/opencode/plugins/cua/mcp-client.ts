import { execFile, spawn, type ChildProcessWithoutNullStreams } from "node:child_process"
import { constants, access } from "node:fs/promises"
import { homedir } from "node:os"
import { delimiter, join, resolve } from "node:path"
import { createInterface } from "node:readline"
import { promisify } from "node:util"

export type McpContentItem =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string }
  | { type: string; [key: string]: unknown }

export type McpToolResult = {
  content: McpContentItem[]
  structuredContent?: Record<string, unknown>
  isError: boolean
  text: string
  images: Array<{ data: string; mimeType: string }>
}

export type BinaryProbe = {
  available: boolean
  path?: string
  version?: string
  nextStep?: string
}

const run = promisify(execFile)

export async function resolveBinary(overridePath?: string): Promise<BinaryProbe> {
  const candidates = [
    overridePath,
    process.env.CUA_DRIVER_PATH,
    join(homedir(), ".local/bin/cua-driver"),
    "/opt/homebrew/bin/cua-driver",
    "/usr/local/bin/cua-driver",
    "/Applications/CuaDriver.app/Contents/MacOS/cua-driver",
    ...(process.env.PATH ?? "").split(delimiter).filter(Boolean).map(dir => join(dir, "cua-driver")),
  ]
  for (const candidate of new Set(candidates)) {
    if (!candidate) continue
    const path = resolve(candidate)
    try {
      await access(path, constants.X_OK)
      const { stdout, stderr } = await run(path, ["--version"], { timeout: 5000 })
      const version = `${stdout}\n${stderr}`.match(/\b\d+\.\d+\.\d+\b/)?.[0]
      return { available: true, path, version }
    } catch {
      continue
    }
  }
  return {
    available: false,
    nextStep: "Install cua-driver: curl -fsSL https://raw.githubusercontent.com/trycua/cua/main/libs/cua-driver/scripts/install.sh | bash",
  }
}

type JsonObject = Record<string, unknown>

function object(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parseResult(result: JsonObject): McpToolResult {
  const content = Array.isArray(result.content)
    ? result.content.filter((item): item is McpContentItem => object(item) && typeof item.type === "string")
    : []
  const texts: string[] = []
  const images: McpToolResult["images"] = []
  for (const item of content) {
    if (item.type === "text" && typeof item.text === "string") texts.push(item.text)
    if (item.type === "image" && typeof item.data === "string" && typeof item.mimeType === "string") {
      images.push({ data: item.data, mimeType: item.mimeType })
    }
  }
  return {
    content,
    structuredContent: object(result.structuredContent) ? result.structuredContent : undefined,
    isError: result.isError === true,
    text: texts.join("\n"),
    images,
  }
}

type Pending = {
  resolve: (result: JsonObject) => void
  reject: (error: Error) => void
}

class Connection {
  private nextId = 1
  private pending = new Map<number, Pending>()
  private stderr: string[] = []
  private stopped = false
  private shutdown?: Promise<void>
  private exited: Promise<void>

  constructor(private child: ChildProcessWithoutNullStreams, private disconnect: () => void) {
    const fail = (error: Error) => void this.close(error.message)
    this.exited = new Promise(done => {
      child.once("exit", (code, signal) => {
        done()
        void this.close(`cua-driver exited (${signal ?? code})`)
      })
      child.once("close", () => done())
    })
    child.on("error", fail)
    child.stdin.on("error", fail)
    const stdout = createInterface({ input: child.stdout, crlfDelay: Infinity })
    const stderr = createInterface({ input: child.stderr, crlfDelay: Infinity })
    stdout.on("error", fail)
    stderr.on("error", fail)
    stdout.on("line", line => this.receive(line))
    stdout.on("close", () => void this.close("cua-driver closed stdout"))
    stderr.on("line", line => {
      this.stderr.push(line)
      if (this.stderr.length > 20) this.stderr.shift()
    })
  }

  private receive(line: string) {
    let message: unknown
    try {
      message = JSON.parse(line)
    } catch {
      return
    }
    if (!object(message) || message.jsonrpc !== "2.0") return
    if ("method" in message) {
      if (message.method === "ping" && "id" in message && !this.stopped) {
        this.send({ id: message.id, result: {} })
      }
      return
    }
    if (typeof message.id !== "number") return
    const pending = this.pending.get(message.id)
    if (!pending) return
    this.pending.delete(message.id)
    if (object(message.error)) {
      pending.reject(new Error(String(message.error.message ?? JSON.stringify(message.error))))
    } else if (object(message.result)) {
      pending.resolve(message.result)
    } else {
      pending.reject(new Error("Invalid JSON-RPC response"))
    }
  }

  send(message: JsonObject) {
    if (this.stopped) throw new Error("cua-driver disconnected")
    this.child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n")
  }

  async request(method: string, params: JsonObject, signal: AbortSignal): Promise<JsonObject> {
    signal.throwIfAborted()
    const id = this.nextId++
    const abort = () => {
      if (this.pending.delete(id)) {
        rejectRequest(signal.reason)
        if (!this.stopped && method !== "initialize") {
          this.send({ method: "notifications/cancelled", params: { requestId: id } })
        }
      }
    }
    let rejectRequest: Pending["reject"]
    try {
      return await new Promise<JsonObject>((resolve, reject) => {
        rejectRequest = reject
        this.pending.set(id, { resolve, reject })
        signal.addEventListener("abort", abort, { once: true })
        this.send({ id, method, params })
      })
    } finally {
      signal.removeEventListener("abort", abort)
      this.pending.delete(id)
    }
  }

  close(reason = "cua-driver connection closed"): Promise<void> {
    if (this.shutdown) return this.shutdown
    this.stopped = true
    this.disconnect()
    const error = new Error([reason, ...this.stderr].join("\n"))
    for (const request of this.pending.values()) request.reject(error)
    this.pending.clear()
    this.child.stdin.end()
    const term = setTimeout(() => this.child.kill("SIGTERM"), 1500)
    const kill = setTimeout(() => this.child.kill("SIGKILL"), 2000)
    this.shutdown = this.exited.finally(() => {
      clearTimeout(term)
      clearTimeout(kill)
    })
    return this.shutdown
  }
}

type CallOptions = { signal?: AbortSignal; timeoutMs?: number; allowErrorResult?: boolean }

export class CuaMcpClient {
  private connection?: Connection
  private connectPromise?: Promise<Connection>
  private ready = false
  private lifetime = new AbortController()

  constructor(private options: { binaryPath?: string; defaultTimeoutMs?: number } = {}) {}

  isConnected(): boolean {
    return this.ready
  }

  async probe(): Promise<BinaryProbe> {
    return resolveBinary(this.options.binaryPath)
  }

  private async connect(signal: AbortSignal): Promise<Connection> {
    const binary = await this.probe()
    signal.throwIfAborted()
    if (!binary.path) throw new Error(binary.nextStep)
    const child = spawn(binary.path, ["mcp"], { stdio: ["pipe", "pipe", "pipe"] })
    const connection = new Connection(child, () => {
      if (this.connection === connection) {
        this.connection = undefined
        this.ready = false
        this.connectPromise = undefined
      }
    })
    this.connection = connection
    try {
      await connection.request("initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "opencode-local-cua", version: "1.0.0" },
      }, AbortSignal.timeout(this.options.defaultTimeoutMs ?? 60_000))
      connection.send({ method: "notifications/initialized" })
      this.ready = true
      return connection
    } catch (error) {
      void connection.close()
      throw error
    }
  }

  async callTool(name: string, args: JsonObject = {}, options: CallOptions = {}): Promise<McpToolResult> {
    const lifetime = this.lifetime.signal
    const timeout = AbortSignal.timeout(options.timeoutMs ?? this.options.defaultTimeoutMs ?? 60_000)
    const signal = AbortSignal.any(options.signal ? [lifetime, timeout, options.signal] : [lifetime, timeout])
    let abort: () => void = () => {}
    try {
      signal.throwIfAborted()
      const connecting = this.connectPromise ??= this.connect(lifetime).catch(error => {
        if (this.connectPromise === connecting) this.connectPromise = undefined
        throw error
      })
      const cancelled = new Promise<never>((_, reject) => {
        abort = () => reject(signal.reason)
        signal.addEventListener("abort", abort, { once: true })
      })
      const connection = await Promise.race([connecting, cancelled])
      const result = parseResult(await connection.request("tools/call", { name, arguments: args }, signal))
      if (result.isError && !options.allowErrorResult) {
        throw new Error(result.text || JSON.stringify(result.structuredContent ?? result.content))
      }
      return result
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(`${name}: ${message}`, { cause: error })
    } finally {
      signal.removeEventListener("abort", abort)
    }
  }

  async close(): Promise<void> {
    this.lifetime.abort(new Error("cua-driver connection closed"))
    this.lifetime = new AbortController()
    this.connectPromise = undefined
    await this.connection?.close()
  }
}

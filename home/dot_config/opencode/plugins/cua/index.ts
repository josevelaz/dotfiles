import { Plugin } from "@opencode/plugin"
import { writeFile } from "node:fs/promises"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath } from "node:url"
import { DEFAULT_CUA_WORKSPACE, moveWindowToWorkspace } from "./omniwm"
import { CuaMcpClient, type McpToolResult } from "./mcp-client"
import {
  CuaState,
  assertSafeKey,
  elementCenter,
  normalizeCuaSession,
  normalizeRawWindows,
  parseKeySpec,
  type WindowHandle,
  type WindowRecord,
} from "./state"
import { CUA_SKILL_ID, CUA_SKILL_NAME, CUA_SKILL_DESCRIPTION, CUA_SKILL_CONTENT } from "./skill"

type Data = Record<string, unknown>
type Target = { window: WindowHandle }
type Point = { ref?: string; x?: number; y?: number }
type Field = { ref: string; value: string }
type Context = { signal: AbortSignal; sessionID: string }
const str = { type: "string" }
const num = { type: "number" }
const bool = { type: "boolean" }
const positive = { type: "integer", minimum: 1 }
const ms = { type: "integer", minimum: 0 }
const choice = (...values: string[]) => ({ type: "string", enum: values })
const array = (items: Data) => ({ type: "array", items, minItems: 1 })
const strings = array(str)
const object = (properties: Data, required: string[] = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
})
const windowSchema = { anyOf: [positive, { type: "string", minLength: 1 }] }
const targeted = (props: Data, ...required: string[]) =>
  object({ window: windowSchema, ...props }, ["window", ...required])
const point = { anyOf: [str, object({ ref: str, x: num, y: num })] }
const button = choice("left", "middle", "right")
const command = process.platform === "darwin" ? "cmd" : "ctrl"

function result(output: Data, images: McpToolResult["images"] = [], base = "cua") {
  const text = JSON.stringify(output)
  return {
    output: JSON.parse(text) as Data,
    content: [
      { type: "text" as const, text },
      ...images.map(({ mimeType: mime, data }, i) => ({
        type: "file" as const,
        uri: `data:${mime};base64,${data}`,
        mime,
        name: `${base}${i ? `-${i + 1}` : ""}.${mime === "image/jpeg" ? "jpg" : mime.split("/")[1]}`,
      })),
    ],
  }
}
function data(r: McpToolResult): Data {
  return r.structuredContent ?? { text: r.text }
}
function rows(value: unknown): Data[] {
  return Array.isArray(value) ? value.filter((row) => row && typeof row === "object") : []
}
function location(win: WindowRecord) {
  return { pid: win.pid, window_id: win.windowId }
}
function handle({ id, windowId, pid, appName, bundleId, title }: WindowRecord) {
  return { window: id ?? windowId, windowId, pid, appName, bundleId, title }
}

export default Plugin.define({
  id: "local.cua",
  async setup(ctx) {
    const client = new CuaMcpClient()
    const state = new CuaState()
    const starting = new Map<string, Promise<void>>()

    function driver({ signal, sessionID }: Context) {
      const session = normalizeCuaSession(sessionID)
      const call = (name: string, args: Data = {}, timeoutMs?: number) =>
        client.callTool(name, { ...args, session }, { signal, timeoutMs })
      async function start() {
        if (state.hasActiveSession(session)) return
        let pending = starting.get(session)
        if (!pending) {
          const badge = { show_session_label: true }
          pending = call("start_session", {
            cursor_badge: badge,
            cursor_motion: {
              style: "signature_arc",
              timing: "steady",
              idle_hide_ms: 0,
              effects: { glow: "on", ripple: "on", trail: "on", squish: "on" },
            },
          })
            .catch((error) => {
              signal.throwIfAborted()
              if (!/invalid params|cursor_motion|cursor_badge|unknown field/i.test(String(error))) throw error
              return call("start_session")
            })
            .then(async () => {
              await call("set_agent_cursor_enabled", { enabled: true }, 5000).catch(() => {})
              await call("set_agent_cursor_badge", badge, 5000).catch(() => {})
              state.markSessionActive(session)
            })
            .finally(() => starting.delete(session))
          starting.set(session, pending)
        }
        await pending
        signal.throwIfAborted()
      }
      async function glide(win: WindowRecord, point?: { x: number; y: number }, ref?: string) {
        if (!point && ref) {
          try {
            point = elementCenter(state.resolveRef(win.windowId, ref))
          } catch {
            return
          }
        }
        if (!point) return
        await start()
        await call("move_cursor", { target: { kind: "window", ...location(win) }, ...point }, 5000).catch(() => {})
        signal.throwIfAborted()
      }
      async function list(pid?: number, on_screen_only?: boolean, timeoutMs?: number) {
        return normalizeRawWindows(data(await call("list_windows", { pid, on_screen_only }, timeoutMs)))
      }
      async function resolve(window: WindowHandle | undefined, pid?: number, id?: string, attach = false) {
        if (window === undefined && !pid) throw new Error("Provide window or pid")
        const tracked = window === undefined ? undefined : state.findTrackedByHandle(window)
        if (!attach && tracked) {
          state.touchWindow(tracked.windowId)
          return tracked
        }
        const all = await list(pid)
        const query = String(window ?? "")
          .trim()
          .toLowerCase()
        const number = tracked?.windowId ?? (/^\d+$/.test(query) ? Number(query) : undefined)
        const matches = all.filter(
          (w) =>
            (!pid || w.pid === pid) &&
            (number !== undefined
              ? w.windowId === number
              : window === undefined ||
                (query && (w.appName.toLowerCase().includes(query) || w.title.toLowerCase().includes(query)))),
        )
        if (!matches.length) throw new Error(`Window not found: ${window ?? pid}`)
        if (window !== undefined && matches.length > 1)
          throw new Error("Multiple matching windows; use a numeric window ID")
        return state.registerWindow({ ...matches[0], id, openedByAgent: false })
      }
      function target(win: WindowRecord, ref?: string) {
        if (ref === undefined) return location(win)
        const element_token = state.resolveRef(win.windowId, ref).token
        if (!element_token) throw new Error(`Missing element_token for ${ref}. Take a fresh AX snapshot.`)
        return { element_token }
      }
      async function input(name: string, args: Data) {
        await start()
        return data(await call(name, args))
      }
      function save(win: WindowRecord, body: Data, maxItems?: number) {
        const snapshot = state.saveSnapshot(
          win.windowId,
          win.pid,
          rows(body.elements),
          typeof body.tree_markdown === "string" ? body.tree_markdown : undefined,
          { maxItems, observations: rows(body.observations) },
        )

        return {
          ...snapshot,
          truncated: snapshot.truncated || body.truncated === true,
        }
      }
      return { session, signal, call, start, glide, list, resolve, target, input, save }
    }

    ctx.skill.transform((editor) => {
      type Info = Parameters<typeof editor.add>[0]
      editor.add({
        id: CUA_SKILL_ID as Info["id"],
        name: CUA_SKILL_NAME as Info["name"],
        description: CUA_SKILL_DESCRIPTION,
        path: fileURLToPath(new URL("./skill.ts", import.meta.url)) as Info["path"],
        content: CUA_SKILL_CONTENT,
      })
    })
    ctx.tool.transform((editor) => {
      editor.namespace({
        name: "cua",
        description:
          "Control native desktop apps. Load the cua skill, choose a window, snapshot it and use current refs.",
      })
      function add<A>(
        name: string,
        description: string,
        input: Data,
        run: (a: A, d: ReturnType<typeof driver>) => Promise<ReturnType<typeof result>>,
      ) {
        editor.add({
          name,
          description,
          input,
          output: { type: "object", additionalProperties: true },
          options: { namespace: "cua", codemode: true },
          async execute(raw, context) {
            return run(raw as A, driver(context))
          },
        })
      }
      add("status", "Check driver availability, health, permissions and tracked windows.", object({}), async (_, d) => {
        const probe = await client.probe()
        if (!probe.available)
          return result({ available: false, connected: false, nextStep: probe.nextStep, windows: [] })
        const errors: string[] = []
        async function check(name: string, args: Data = {}) {
          try {
            return data(await d.call(name, args))
          } catch (e) {
            d.signal.throwIfAborted()
            errors.push(String(e))
            return { error: String(e) }
          }
        }
        const health = await check("health_report")
        const permissions = await check("check_permissions", { prompt: false })
        return result({
          available: true,
          connected: client.isConnected(),
          version: probe.version,
          binaryPath: probe.path,
          health,
          permissions,
          windows: state.listTracked(),
          activeSessions: state.listActiveSessions(),
          nextStep: errors.join("; ") || permissions.next_step || health.next_step || probe.nextStep || null,
        })
      })
      add(
        "windows",
        "List windows and optionally apps, open an app, attach, move or close a window. Open and attach use OmniWM workspace 10 by default; workspace: false opts out. quit and force affect the entire app.",
        object({
          action: choice("list", "open", "attach", "move", "close"),
          workspace: { anyOf: [{ type: "string", minLength: 1 }, { type: "boolean", const: false }] },
          window: windowSchema,
          id: str,
          pid: positive,
          onScreenOnly: bool,
          apps: bool,
          app: str,
          bundleId: str,
          name: str,
          urls: strings,
          args: { type: "array", items: str },
          newInstance: bool,
          force: bool,
          quit: bool,
        }),
        async (
          a: {
            action?: string
            workspace?: string | false
            window?: WindowHandle
            id?: string
            pid?: number
            onScreenOnly?: boolean
            apps?: boolean
            app?: string
            bundleId?: string
            name?: string
            urls?: string[]
            args?: string[]
            newInstance?: boolean
            force?: boolean
            quit?: boolean
          },
          d,
        ) => {
          async function place(win: WindowRecord, windows?: ReturnType<typeof normalizeRawWindows>) {
            const { windowId, pid } = win
            const workspace = a.workspace === false ? false : a.workspace?.trim() || DEFAULT_CUA_WORKSPACE
            const omniwm = workspace === false
              ? { moved: false, skipped: "disabled" }
              : await moveWindowToWorkspace({ windowId, pid, workspace, signal: d.signal })
            if (omniwm.moved || !win.bounds) {
              const fresh = await d.list(pid, false, 2500).catch(() => [])
              d.signal.throwIfAborted()
              const updated = fresh.find((w) => w.windowId === windowId && w.pid === pid)
              if (updated) {
                win = state.registerWindow({ ...win, ...updated })
                if (windows) windows[0] = updated
              }
            }
            const { bounds } = win
            if (bounds && a.action !== "move")
              await d.glide(win, { x: Math.round(bounds.width / 2), y: Math.round(bounds.height / 2) })
            return result({ ...handle(win), bounds, windows, workspace, omniwm })
          }
          if (a.action === "open") {
            const bundle_id = a.bundleId ?? (!a.name && a.app?.includes(".") ? a.app : undefined)
            const name = bundle_id ? undefined : (a.name ?? a.app)
            if (!bundle_id && !name) throw new Error("Provide app, bundleId or name")
            await d.start()
            const launched = data(
              await d.call("launch_app", {
                bundle_id,
                name,
                urls: a.urls,
                additional_arguments: a.args,
                creates_new_application_instance: a.newInstance,
              }),
            )
            const { pid, app_name = launched.name } = launched
            let windows = normalizeRawWindows(rows(launched.windows).map((w) => ({ pid, app_name, ...w })))
            const until = Date.now() + 3000
            while (!windows.length && typeof pid === "number" && Date.now() < until) {
              windows = await d.list(pid, undefined, Math.max(1, until - Date.now()))
              if (!windows.length)
                await sleep(Math.max(0, Math.min(150, until - Date.now())), undefined, { signal: d.signal })
            }
            if (!windows.length) throw new Error(`No window appeared for ${bundle_id ?? name} (pid ${pid})`)
            const win = state.registerWindow({
              ...windows[0],
              id: a.id,
              bundleId: typeof launched.bundle_id === "string" ? launched.bundle_id : bundle_id,
              openedByAgent: true,
            })
            return place(win, windows)
          }
          if (a.action === "attach") {
            const win = await d.resolve(a.window, a.pid, a.id, true)
            await d.start()
            return place(win)
          }
          if (a.action === "move") return place(await d.resolve(a.window))
          if (a.action === "close") {
            const win = await d.resolve(a.window)
            if (a.force) await d.input("kill_app", { pid: win.pid })
            else await d.input("hotkey", { ...location(win), keys: [command, a.quit ? "q" : "w"] })
            for (const w of state.listTracked())
              if (w.windowId === win.windowId || ((a.force || a.quit) && w.pid === win.pid))
                state.removeWindow(w.windowId)
            return result({ closed: true, windowId: win.windowId, pid: win.pid, appName: win.appName })
          }
          const windows = (await d.list(a.pid, a.onScreenOnly)).map((w) => {
            const tracked = state.getWindow(w.windowId)
            return tracked?.pid === w.pid
              ? { ...w, id: tracked.id, openedByAgent: tracked.openedByAgent }
              : { ...w, openedByAgent: false }
          })
          const apps = a.apps ? data(await d.call("list_apps")) : undefined
          return result({ windows, apps: apps?.apps ?? apps })
        },
      )
      add(
        "snapshot",
        "Read a fresh AX outline and refs. vision includes an image. delta shows changes after the first read.",
        targeted({
          mode: choice("ax", "vision"),
          query: str,
          maxElements: positive,
          maxDepth: ms,
          maxItems: positive,
          diff: bool,
          delta: bool,
          screenshotPath: str,
        }),
        async (
          a: Target & {
            mode?: string
            query?: string
            maxElements?: number
            maxDepth?: number
            maxItems?: number
            diff?: boolean
            delta?: boolean
            screenshotPath?: string
          },
          d,
        ) => {
          const win = await d.resolve(a.window)
          const vision = a.mode === "vision"
          const r = await d.call("get_window_state", {
            ...location(win),
            tree_format: "elements",
            capture_mode: a.mode ?? "ax",
            include_screenshot: vision || !!a.screenshotPath,
            query: a.query,
            max_elements: a.maxElements,
            max_depth: a.maxDepth,
            screenshot_out_file: a.screenshotPath,
          })
          const { diffLines, hasPrevious, ...view } = d.save(win, data(r), a.maxItems)
          const output =
            a.diff || (a.delta && hasPrevious)
              ? { lines: diffLines ?? [], note: hasPrevious ? undefined : "No previous snapshot" }
              : { ...handle(win), ...view, screenshotPath: a.screenshotPath }
          return result(output, vision && !a.screenshotPath ? r.images : [], `cua-window-${win.windowId}`)
        },
      )
      add(
        "click",
        "Click a ref or window-local pixel pair. Double clicks support only the primary button without modifiers or zoom.",
        targeted({
          ref: str,
          x: num,
          y: num,
          button,
          clickCount: { type: "integer", enum: [1, 2] },
          modifiers: strings,
          action: str,
          fromZoom: bool,
        }),
        async (
          a: Target &
            Point & { button?: string; clickCount?: number; modifiers?: string[]; action?: string; fromZoom?: boolean },
          d,
        ) => {
          if (a.ref === undefined ? a.x === undefined || a.y === undefined : a.x !== undefined || a.y !== undefined)
            throw new Error("Provide either ref or both x and y")
          const win = await d.resolve(a.window)
          const args = { ...d.target(win, a.ref), x: a.x, y: a.y }
          if (a.clickCount === 2 && ((a.button && a.button !== "left") || a.modifiers?.length || a.action || a.fromZoom))
            throw new Error("double_click does not support custom buttons, modifiers, actions or zoom")
          if (!a.fromZoom)
            await d.glide(win, a.x !== undefined && a.y !== undefined ? { x: a.x, y: a.y } : undefined, a.ref)
          if (a.clickCount === 2) return result(await d.input("double_click", args))
          return result(
            await d.input("click", {
              ...args,
              button: a.button,
              modifier: a.modifiers,
              action: a.action,
              from_zoom: a.fromZoom,
            }),
          )
        },
      )
      add(
        "fill",
        "Replace one field or ordered fields by ref. auto falls back to select-all and type.",
        targeted({
          ref: str,
          value: str,
          fields: array(object({ ref: str, value: str }, ["ref", "value"])),
          submit: bool,
          method: choice("auto", "set_value", "type"),
        }),
        async (a: Target & Partial<Field> & { fields?: Field[]; submit?: boolean; method?: string }, d) => {
          const fields = a.fields ?? (a.ref && a.value !== undefined ? [{ ref: a.ref, value: a.value }] : [])
          if (!fields.length || (a.fields && (a.ref !== undefined || a.value !== undefined)))
            throw new Error("Provide ref and value or a nonempty fields array")
          const win = await d.resolve(a.window)
          for (const { ref, value } of fields) {
            const target = d.target(win, ref)
            await d.glide(win, undefined, ref)
            if (a.method !== "type") {
              await d.start()
              try {
                await d.call("set_value", { ...target, value })
                continue
              } catch (e) {
                d.signal.throwIfAborted()
                if (a.method === "set_value") throw e
              }
            }
            await d.input("click", target)
            await d.input("hotkey", { pid: win.pid, keys: [command, "a"] })
            await d.input("type_text", { ...location(win), text: value })
          }
          if (a.submit) await d.input("press_key", { ...d.target(win, fields[fields.length - 1].ref), key: "return" })
          return result({ filled: fields.map((f) => f.ref), submitted: !!a.submit })
        },
      )
      add(
        "type",
        "Type text into a ref or the focused control.",
        targeted({ text: str, ref: str, delayMs: ms, submit: bool }, "text"),
        async (a: Target & { text: string; ref?: string; delayMs?: number; submit?: boolean }, d) => {
          const win = await d.resolve(a.window)
          const target = d.target(win, a.ref)
          if (a.ref) await d.glide(win, undefined, a.ref)
          const response = await d.input("type_text", { ...target, text: a.text, delay_ms: a.delayMs })
          if (a.submit) await d.input("press_key", { ...target, key: "return" })
          return result(response)
        },
      )
      add(
        "press",
        "Send a key, shortcut such as Cmd+S, or sequence. count repeats the sequence.",
        targeted({ key: { anyOf: [str, strings] }, ref: str, count: positive, menuPath: bool }, "key"),
        async (a: Target & { key: string | string[]; ref?: string; count?: number; menuPath?: boolean }, d) => {
          const keys = [a.key].flat().map((spec) => {
            const key = parseKeySpec(spec)
            assertSafeKey(key)
            return key
          })
          const win = await d.resolve(a.window)
          const target = d.target(win, a.ref)
          for (let i = 0; i < (a.count ?? 1); i++)
            for (const key of keys) {
              if (key.kind === "single") await d.input("press_key", { ...target, key: key.key })
              else
                await d.input("hotkey", {
                  ...(a.ref ? target : { pid: win.pid }),
                  window_id: a.menuPath ? win.windowId : undefined,
                  keys: key.keys,
                })
            }
          return result({ pressed: a.key, count: a.count ?? 1 })
        },
      )
      add(
        "scroll",
        "Scroll a window or ref by lines or pages.",
        targeted(
          { direction: choice("up", "down", "left", "right"), amount: positive, by: choice("line", "page"), ref: str },
          "direction",
        ),
        async (a: Target & { direction: string; amount?: number; by?: string; ref?: string }, d) => {
          const win = await d.resolve(a.window)
          const target = d.target(win, a.ref)
          if (a.ref) await d.glide(win, undefined, a.ref)
          return result(
            await d.input("scroll", {
              ...target,
              direction: a.direction,
              amount: a.amount,
              by: a.by,
            }),
          )
        },
      )
      add(
        "drag",
        "Drag between refs or pixel coordinates.",
        targeted(
          { from: point, to: point, button, steps: positive, durationMs: ms, modifiers: strings, fromZoom: bool },
          "from",
          "to",
        ),
        async (
          a: Target & {
            from: Point | string
            to: Point | string
            button?: string
            steps?: number
            durationMs?: number
            modifiers?: string[]
            fromZoom?: boolean
          },
          d,
        ) => {
          const win = await d.resolve(a.window)
          function center(p: Point | string) {
            const { ref, x, y } = typeof p === "string" ? { ref: p } : p
            if (ref) return elementCenter(state.resolveRef(win.windowId, ref))
            if (x === undefined || y === undefined) throw new Error("Drag endpoints require ref or x and y")
            return { x, y }
          }
          const from = center(a.from),
            to = center(a.to)
          return result(
            await d.input("drag", {
              ...location(win),
              from_x: from.x,
              from_y: from.y,
              to_x: to.x,
              to_y: to.y,
              button: a.button,
              steps: a.steps,
              duration_ms: a.durationMs,
              modifier: a.modifiers,
              from_zoom: a.fromZoom,
            }),
          )
        },
      )
      add(
        "menu",
        "Invoke a native menu path.",
        targeted({ path: strings }, "path"),
        async (a: Target & { path: string[] }, d) =>
          result(await d.input("invoke_menu", { ...location(await d.resolve(a.window)), path: a.path })),
      )
      add(
        "screenshot",
        "Capture a window or zoom a pixel rectangle. Provide path to save instead of attaching.",
        targeted({
          clip: object({ x1: num, y1: num, x2: num, y2: num }, ["x1", "y1", "x2", "y2"]),
          path: str,
          inline: bool,
        }),
        async (
          a: Target & { clip?: { x1: number; y1: number; x2: number; y2: number }; path?: string; inline?: boolean },
          d,
        ) => {
          const win = await d.resolve(a.window)
          const r = a.clip
            ? await d.call("zoom", { ...location(win), ...a.clip })
            : await d.call("get_window_state", {
                ...location(win),
                capture_mode: "vision",
                include_accessibility_tree: false,
                include_screenshot: true,
                screenshot_out_file: a.path,
              })
          if (a.clip && a.path) {
            if (!r.images.length) throw new Error("Zoom returned no image to save")
            await writeFile(a.path, Buffer.from(r.images[0].data, "base64"))
          }
          return result(
            { ...handle(win), path: a.path, imageCount: r.images.length },
            !a.path && a.inline !== false ? r.images : [],
            `cua-window-${win.windowId}`,
          )
        },
      )
      add(
        "wait_for",
        "Delay by ms, then poll AX for text, missing text and role. timeout and intervalMs are milliseconds. Returns fresh refs.",
        targeted({ text: str, textGone: str, role: str, exact: bool, ms, timeout: ms, intervalMs: positive }),
        async (
          a: Target & {
            text?: string
            textGone?: string
            role?: string
            exact?: boolean
            ms?: number
            timeout?: number
            intervalMs?: number
          },
          d,
        ) => {
          const win = await d.resolve(a.window)
          const pause = (delay: number) => sleep(delay, undefined, { signal: d.signal })
          if (a.ms) await pause(a.ms)
          const { text, textGone, role } = a
          const timeout = a.timeout ?? 10000
          const deadline = Date.now() + timeout
          const failure = () =>
            new Error(
              `Timed out after ${timeout}ms waiting for ${JSON.stringify({ text, textGone, role, exact: a.exact })} in window ${win.windowId}`,
            )
          while (true) {
            d.signal.throwIfAborted()
            let body: Data
            try {
              body = data(
                await d.call(
                  "get_window_state",
                  { ...location(win), capture_mode: "ax", include_screenshot: false, tree_format: "elements" },
                  Math.max(1, deadline - Date.now()),
                ),
              )
            } catch (e) {
              d.signal.throwIfAborted()
              if (Date.now() >= deadline || (e instanceof Error && e.name === "TimeoutError")) throw failure()
              throw e
            }
            const elements = [...rows(body.elements), ...rows(body.observations)]
            const has = (needle: string) =>
              elements.some((el) =>
                [el.label, el.value].some(
                  (value) =>
                    typeof value === "string" &&
                    (a.exact ? value === needle : value.toLowerCase().includes(needle.toLowerCase())),
                ),
              )
            const normalize = (value: unknown) => String(value).replace(/^AX/i, "").toLowerCase()
            const matched =
              (text === undefined || has(text)) &&
              (textGone === undefined || !has(textGone)) &&
              (!role || elements.some((el) => normalize(el.role) === normalize(role)))
            const remaining = deadline - Date.now()
            if (matched || remaining <= 0) {
              const view = d.save(win, body)
              if (!matched) throw failure()
              return result({ ...handle(win), ...view })
            }
            await pause(Math.min(remaining, a.intervalMs ?? 250))
            if (Date.now() >= deadline) {
              d.save(win, body)
              throw failure()
            }
          }
        },
      )
      add(
        "page",
        "Read web page text or query the DOM by CSS selector.",
        targeted({ action: choice("get_text", "query_dom"), cssSelector: str, attributes: strings }, "action"),
        async (a: Target & { action: string; cssSelector?: string; attributes?: string[] }, d) =>
          result(
            data(
              await d.call("page", {
                ...location(await d.resolve(a.window)),
                action: a.action,
                css_selector: a.cssSelector,
                attributes: a.attributes,
              }),
            ),
          ),
      )
      add(
        "recording",
        "Start recording to outputDir, stop or check recording status.",
        object({ action: choice("start", "stop", "status"), outputDir: str, recordVideo: bool }, ["action"]),
        async (a: { action: string; outputDir?: string; recordVideo?: boolean }, d) => {
          if (a.action === "start") {
            if (!a.outputDir) throw new Error("Starting a recording requires outputDir")
            await d.start()
            return result(
              data(await d.call("start_recording", { output_dir: a.outputDir, record_video: a.recordVideo })),
            )
          }
          return result(data(await d.call(a.action === "stop" ? "stop_recording" : "get_recording_state")))
        },
      )
      add(
        "session",
        "Start or adjust the cursor with start, inspect it with status, or end the driver session.",
        object({
          action: choice("start", "end", "status"),
          cursor: bool,
          showBadge: bool,
          style: choice("signature_arc", "spring_settle", "magnetic", "comet_swoop", "adaptive", "classic"),
          timing: choice("native", "fitts", "fixed", "relaxed", "steady", "calm", "deliberate"),
          idleHideMs: ms,
        }, ["action"]),
        async (a: {
          action: string
          cursor?: boolean
          showBadge?: boolean
          style?: string
          timing?: string
          idleHideMs?: number
        }, d) => {
          if (a.action === "start") {
            await d.start()
            if (a.cursor !== undefined) await d.call("set_agent_cursor_enabled", { enabled: a.cursor })
            if (a.showBadge !== undefined)
              await d.call("set_agent_cursor_badge", { show_session_label: a.showBadge })
            if (a.style || a.timing || a.idleHideMs !== undefined)
              await d.call("set_agent_cursor_motion", { style: a.style, timing: a.timing, idle_hide_ms: a.idleHideMs })
          }
          if (a.action === "end") {
            await starting.get(d.session)
            await d.call("end_session")
            state.clearSession(d.session)
          }
          const active = state.hasActiveSession(d.session)
          const cursorState = active && a.action === "status"
            ? await d.call("get_agent_cursor_state", {}, 5000).then(data).catch(() => null)
            : undefined
          d.signal.throwIfAborted()
          return result({
            session: d.session,
            active,
            cursorState,
            activeSessions: state.listActiveSessions(),
          })
        },
      )
      add(
        "raw",
        "Call a cua-driver MCP tool with its original arguments.",
        object({ tool: str, args: { type: "object", additionalProperties: true } }, ["tool"]),
        async (a: { tool: string; args?: Data }, d) => {
          const r = await client.callTool(a.tool, a.args, { signal: d.signal })
          return result(
            { tool: a.tool, text: r.text, structuredContent: r.structuredContent, imageCount: r.images.length },
            r.images,
          )
        },
      )
    })
    return async () => {
      await Promise.allSettled(
        state.listActiveSessions().map((session) => client.callTool("end_session", { session }, { timeoutMs: 1500 })),
      )
      await client.close()
    }
  },
})

import { readFile } from "node:fs/promises"

import { Plugin } from "@opencode/plugin"

const DEFAULT_AGENT = "build"

type ModelRef = { readonly id: string; readonly providerID: string }

type Rule = {
  readonly key: string
  readonly path: URL
  readonly applies: (agent: string, model: ModelRef | undefined) => boolean
}

const RULES: ReadonlyArray<Rule> = [
  {
    key: "build-instructions",
    path: new URL("../../BUILD.md", import.meta.url),
    applies: (agent) => agent === "build",
  },
  {
    key: "deepseek-codemode",
    path: new URL("../../CODEMODE-DEEPSEEK.md", import.meta.url),
    applies: (_agent, model) => model?.id.toLowerCase().includes("deepseek") ?? false,
  },
]

async function readRules(path: URL): Promise<string> {
  try {
    return (await readFile(path, "utf8")).trim()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return ""
    throw error
  }
}

export default Plugin.define({
  id: "local.build-instructions",
  async setup(ctx) {
    const entries = ctx.session.instructions.entry

    const sync = async (sessionID: string, agent: string, model: ModelRef | undefined): Promise<void> => {
      const existing = await entries.list({ sessionID })
      for (const rule of RULES) {
        const text = rule.applies(agent, model) ? await readRules(rule.path) : ""
        const current = existing.find((entry) => entry.key === rule.key)
        if (text) {
          if (current?.value !== text) await entries.put({ sessionID, key: rule.key, value: text })
          continue
        }
        if (current) await entries.remove({ sessionID, key: rule.key })
      }
    }

    await ctx.session.hook("prompt", async (event) => {
      const session = await ctx.session.get({ sessionID: event.sessionID })
      await sync(event.sessionID, session.agent ?? DEFAULT_AGENT, session.model)
    })

    await ctx.session.hook("context", (event) => sync(event.sessionID, event.agent, event.model))
  },
})
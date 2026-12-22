import { Plugin } from "@opencode/plugin"
import { type Account, chatgpt, chatgptAccountID, claude, codexCredential, google, grok, type OAuthValue } from "./providers.ts"
import { Quotas } from "./rpc.ts"

type Connection = Parameters<Parameters<typeof Plugin.define>[0]["setup"]>[0]["integration"]["connection"]["resolve"] extends (
  connection: infer C,
) => unknown
  ? C
  : never

const cacheMs = 60_000

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export default Plugin.define({
  id: "local.quotas",
  async setup(ctx) {
    let cache: { at: number; value: { accounts: Account[]; fetchedAt: number } } | undefined
    let pending: Promise<{ accounts: Account[]; fetchedAt: number }> | undefined

    const connections = async (integrationID: string) => {
      const info = await ctx.integration.get({ integrationID }).catch(() => undefined)
      const data = (info as { data?: { connections?: Connection[] } } | undefined)?.data
      return (data?.connections ?? (info as { connections?: Connection[] } | undefined)?.connections ?? []).filter(
        (c) => (c as { type?: string }).type === "credential",
      )
    }

    const goBodies = new WeakMap<Request, string>()
    await ctx.session.hook("http.request", async ({ agent, model, request }) => {
      if (agent !== "general" || model.providerID !== "opencode-go" || model.id !== "deepseek-v4.1-flash-fast") return
      if (new URL(request.url).pathname.endsWith("/chat/completions")) {
        goBodies.set(request, await request.clone().text())
      }
    })

    await ctx.session.hook("http.response", async (event) => {
      const body = goBodies.get(event.request)
      if (!body || ![402, 403, 429].includes(event.response.status)) return
      const error = await event.response.clone().text()
      if (!/quota|usage limit|(?:weekly|monthly|daily|session|\d+[- ]hour|subscription) (?:usage )?limit|reached your (?:OpenCode )?Go limit|credits? exhausted|GoLimitReached/i.test(error)) return

      const [connection] = await connections("vercel")
      if (!connection) return
      const credential = await ctx.integration.connection.resolve(connection)
      if (credential?.type !== "key") return

      const payload = JSON.parse(body)
      payload.model = "deepseek/deepseek-v4.1-flash-1214-fast"
      event.response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${credential.key}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: event.request.signal,
      })
    })

    const oauth = async (
      integrationID: string,
      fetcher: (id: string, label: string, value: OAuthValue) => Promise<Account>,
      fallback: Omit<Account, "meters" | "facts">,
    ) =>
      Promise.all(
        (await connections(integrationID)).map(async (connection) => {
          const { id, label } = connection as unknown as { id: string; label: string }
          try {
            const value = (await ctx.integration.connection.resolve(connection)) as OAuthValue | undefined
            if (value?.type !== "oauth") throw new Error("not an OAuth sign-in")
            return await fetcher(id, label, value)
          } catch (error) {
            return { ...fallback, id: `${fallback.id}:${id}`, account: label, meters: [], facts: [], error: message(error) }
          }
        }),
      )

    const chatgptAccounts = async () => {
      const seen = new Set<string>()
      const working: Account[] = []
      const failed: Account[] = []
      const attempt = async (id: string, label: string, value: OAuthValue) => {
        const key = chatgptAccountID(value) ?? id
        if (seen.has(key)) return
        seen.add(key)
        const account = await chatgpt(id, label, value).catch(
          (error): Account => ({ id: `openai:${id}`, provider: "openai", name: "ChatGPT", account: label, meters: [], facts: [], error: message(error) }),
        )
        if (account.error) {
          seen.delete(key)
          failed.push(account)
        } else working.push(account)
      }
      for (const connection of await connections("openai")) {
        const { id, label } = connection as unknown as { id: string; label: string }
        const value = await ctx.integration.connection.resolve(connection).catch((error: unknown) => error)
        if ((value as OAuthValue | undefined)?.type === "oauth") await attempt(id, label, value as OAuthValue)
        else failed.push({ id: `openai:${id}`, provider: "openai", name: "ChatGPT", account: label, meters: [], facts: [], error: message(value) })
      }
      const codex = await codexCredential().catch(() => undefined)
      if (codex) await attempt("codex-cli", "Codex CLI", codex)
      return working.length > 0 ? working : failed
    }

    const collect = async () => {
      const groups = await Promise.all([
        connections("claude-agent").then(async (found) => {
          if (found.length === 0) return []
          const label = (found[0] as unknown as { label: string }).label
          return [
            await claude(label).catch((error): Account => ({
              id: "claude-agent",
              provider: "claude-agent",
              name: "Claude",
              account: label,
              meters: [],
              facts: [],
              error: message(error),
            })),
          ]
        }),
        chatgptAccounts(),
        oauth("google-ai-plan", google, { id: "google-ai-plan", provider: "google-ai-plan", name: "Google AI Ultra" }),
        grok()
          .then((account) => (account ? [account] : []))
          .catch((error): Account[] => [{ id: "grok", provider: "xai", name: "Grok", meters: [], facts: [], error: message(error) }]),
      ])
      return { accounts: groups.flat(), fetchedAt: Date.now() }
    }

    const list = async (force: boolean) => {
      if (!force && cache && Date.now() - cache.at < cacheMs) return cache.value
      pending ??= collect().finally(() => {
        pending = undefined
      })
      const value = await pending
      cache = { at: Date.now(), value }
      return value
    }

    await ctx.rpc.register(Quotas, {
      list: async (input) => list((input as { force?: unknown }).force === true),
    })
  },
})
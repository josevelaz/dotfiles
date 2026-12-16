import { execFile } from "node:child_process"
import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"

const run = promisify(execFile)

export interface Meter {
  label: string
  usedPercent: number | null
  resetsAt: number | null
  windowMs: number | null
  detail?: string
}

export interface Fact {
  label: string
  value: string
  until?: number
}

export interface Account {
  id: string
  provider: string
  name: string
  account?: string
  plan?: string
  meters: Meter[]
  facts: Fact[]
  shares?: Share[]
  error?: string
}

export interface Share {
  label: string
  percent: number
}

export interface OAuthValue {
  type: "oauth"
  methodID: string
  access: string
  refresh?: string
  expires?: number
  metadata?: Record<string, unknown>
}

const timeout = (ms: number) => AbortSignal.timeout(ms)

const time = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value < 1e12 ? value * 1000 : value
  if (typeof value !== "string" || !value) return null
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? null : parsed
}

const percent = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {}

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)

const hour = 3_600_000
const day = 24 * hour

const titleCase = (value: string) => value.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())

async function json(url: string, init: RequestInit, ms = 15_000): Promise<unknown> {
  const response = await fetch(url, { ...init, signal: timeout(ms) })
  const body = await response.text()
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("Sign-in expired or rejected")
    if (response.status === 429) throw new Error("Rate limited; try again shortly")
    throw new Error(response.status >= 500 ? `Service unavailable (HTTP ${response.status})` : `Request failed (HTTP ${response.status})`)
  }
  return body ? JSON.parse(body) : {}
}

const soonest = (dates: (number | null)[]) => dates.filter((d): d is number => d !== null).sort((a, b) => a - b)[0]

async function claudeToken(): Promise<{ token: string; plan?: string }> {
  const parse = (raw: string) => {
    const oauth = record(record(JSON.parse(raw)).claudeAiOauth)
    const token = text(oauth.accessToken)
    if (!token) throw new Error("no Claude Code access token")
    const expires = time(oauth.expiresAt)
    if (expires !== null && expires <= Date.now()) throw new Error("Claude Code token expired; run `claude` once to refresh it")
    const tier = text(oauth.rateLimitTier)?.match(/max_(\d+x)/)?.[1]
    const kind = text(oauth.subscriptionType)
    return { token, plan: kind ? `${titleCase(kind)}${tier ? ` ${tier}` : ""}` : undefined }
  }
  if (process.platform === "darwin") {
    const keychain = await run("/usr/bin/security", ["find-generic-password", "-s", "Claude Code-credentials", "-w"], { timeout: 5000 })
      .then((r) => r.stdout.trim())
      .catch(() => "")
    if (keychain) return parse(keychain)
  }
  return parse(await readFile(join(homedir(), ".claude", ".credentials.json"), "utf8"))
}

export async function claude(label: string): Promise<Account> {
  const account: Account = { id: "claude-agent", provider: "claude-agent", name: "Claude", account: label, meters: [], facts: [] }
  const { token, plan } = await claudeToken()
  account.plan = plan
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    "anthropic-beta": "oauth-2025-04-20",
    "User-Agent": "claude-code/2.1.0",
  }
  const [usage, profile] = await Promise.all([
    json("https://api.anthropic.com/api/oauth/usage?cedar_ember=1", { headers }).catch(() =>
      json("https://api.anthropic.com/api/oauth/usage", { headers }),
    ),
    json("https://api.anthropic.com/api/oauth/profile", { headers: { Authorization: headers.Authorization, Accept: "application/json" } }, 8000).catch(
      () => ({}),
    ),
  ])
  const data = record(usage)
  const owner = record(record(profile).account)
  account.account = text(owner.email_address) ?? text(owner.email) ?? account.account
  const limits = list(data.limits).map(record)
  if (limits.length > 0) {
    for (const limit of limits) {
      const kind = text(limit.kind) ?? "limit"
      const scope = text(record(record(record(limit.scope).model)).display_name)
      const windowMs = kind === "session" ? 5 * hour : kind.startsWith("weekly") ? 7 * day : null
      const name =
        kind === "session" ? "Session (5h)" : kind === "weekly_all" ? "Weekly" : scope ? `Weekly · ${scope}` : titleCase(kind)
      account.meters.push({
        label: name,
        usedPercent: percent(limit.percent_precise ?? limit.percent),
        resetsAt: time(limit.resets_at),
        windowMs,
      })
    }
  } else {
    for (const [key, name, windowMs] of [
      ["five_hour", "Session (5h)", 5 * hour],
      ["seven_day", "Weekly", 7 * day],
      ["seven_day_opus", "Weekly · Opus", 7 * day],
      ["seven_day_sonnet", "Weekly · Sonnet", 7 * day],
    ] as const) {
      const window = record(data[key])
      if (Object.keys(window).length === 0) continue
      account.meters.push({ label: name, usedPercent: percent(window.utilization), resetsAt: time(window.resets_at), windowMs })
    }
  }
  const extra = record(data.extra_usage)
  if (extra.is_enabled === true) {
    const used = typeof extra.used_credits === "number" ? extra.used_credits : null
    const cap = typeof extra.monthly_limit === "number" ? extra.monthly_limit : null
    account.meters.push({
      label: "Extra usage",
      usedPercent: percent(extra.utilization),
      resetsAt: null,
      windowMs: null,
      detail: used !== null && cap !== null ? `${used} / ${cap} ${text(extra.currency) ?? ""}`.trim() : undefined,
    })
  }
  const resets = record(data.cedar_ember)
  if (resets.eligible === true) {
    const now = Date.now()
    const grants = list(resets.grants)
      .map(record)
      .filter((g) => g.paused !== true && Number(g.resets_left) > 0)
      .filter((g) => (time(g.starts_at) ?? 0) <= now && (time(g.ends_at) ?? Infinity) > now)
    const count = grants.reduce((sum, g) => sum + Number(g.resets_left), 0)
    account.facts.push({ label: "Limit resets", value: `${count} available`, until: soonest(grants.map((g) => time(g.ends_at))) })
  }
  return account
}

const jwtClaims = (token: string): Record<string, unknown> => {
  try {
    return record(JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()))
  } catch {
    return {}
  }
}

export async function codexCredential(): Promise<OAuthValue | undefined> {
  const home = process.env.CODEX_HOME?.trim() || join(homedir(), ".codex")
  const raw = await readFile(join(home, "auth.json"), "utf8").catch(() => "")
  if (!raw) return undefined
  const tokens = record(record(JSON.parse(raw)).tokens)
  const access = text(tokens.access_token)
  if (!access) return undefined
  const expires = Number(jwtClaims(access).exp) * 1000
  if (Number.isFinite(expires) && expires <= Date.now()) return undefined
  return { type: "oauth", methodID: "codex-cli", access, metadata: { accountID: text(tokens.account_id) } }
}

export const chatgptAccountID = (value: OAuthValue) =>
  text(value.metadata?.accountID) ?? text(record(jwtClaims(value.access)["https://api.openai.com/auth"]).chatgpt_account_id)

export async function chatgpt(credentialID: string, label: string, value: OAuthValue): Promise<Account> {
  const claims = jwtClaims(value.access)
  const auth = record(claims["https://api.openai.com/auth"])
  const email = text(value.metadata?.email) ?? text(record(claims["https://api.openai.com/profile"]).email)
  const accountID = chatgptAccountID(value) ?? text(auth.chatgpt_account_id)
  const account: Account = {
    id: `openai:${credentialID}`,
    provider: "openai",
    name: "ChatGPT",
    account: email ?? label,
    meters: [],
    facts: [],
  }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${value.access}`,
    Accept: "application/json",
    "User-Agent": "opencode-quotas",
    ...(accountID ? { "ChatGPT-Account-Id": accountID } : {}),
  }
  const [usage, credits] = await Promise.all([
    json("https://chatgpt.com/backend-api/wham/usage", { headers }).then(record),
    json(
      "https://chatgpt.com/backend-api/wham/rate-limit-reset-credits",
      { headers: { ...headers, "OpenAI-Beta": "codex-1", originator: "Codex Desktop" } },
      8000,
    )
      .then(record)
      .catch(() => null),
  ])
  const plan = text(usage.plan_type)
  account.plan = plan ? titleCase(plan.replace(/^prolite$/, "pro lite")) : undefined
  account.account = text(usage.email) ?? account.account
  const windowName = (seconds: unknown, fallback: string) => {
    const minutes = Number(seconds) / 60
    if (!Number.isFinite(minutes) || minutes <= 0) return fallback
    if (minutes <= 360) return `Session (${Math.round(minutes / 60)}h)`
    if (minutes >= 8640 && minutes <= 10080) return "Weekly"
    return `${Math.round(minutes / 1440)}-day`
  }
  const addWindow = (window: Record<string, unknown>, fallback: string, prefix = "") => {
    if (Object.keys(window).length === 0) return
    account.meters.push({
      label: `${prefix}${windowName(window.limit_window_seconds, fallback)}`,
      usedPercent: percent(window.used_percent),
      resetsAt: time(window.reset_at),
      windowMs: Number(window.limit_window_seconds) > 0 ? Number(window.limit_window_seconds) * 1000 : null,
    })
  }
  const limits = record(usage.rate_limit)
  addWindow(record(limits.primary_window), "Session")
  addWindow(record(limits.secondary_window), "Weekly")
  for (const extra of list(usage.additional_rate_limits).map(record)) {
    const name = text(extra.limit_name) ?? text(extra.metered_feature)
    if (!name) continue
    const windows = record(extra.rate_limit)
    addWindow(record(windows.primary_window), "Session", `${name} · `)
    addWindow(record(windows.secondary_window), "Weekly", `${name} · `)
  }
  const balance = record(usage.credits)
  if (balance.unlimited === true) account.facts.push({ label: "Credits", value: "Unlimited" })
  else if (balance.has_credits === true || balance.balance !== undefined) {
    const amount = Number(balance.balance)
    account.facts.push({ label: "Credits", value: Number.isFinite(amount) ? amount.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "0" })
  }
  if (credits) {
    const now = Date.now()
    const available = list(credits.credits)
      .map(record)
      .filter((c) => c.status === "available" && (time(c.expires_at) ?? Infinity) > now)
    account.facts.push({
      label: "Limit resets",
      value: `${available.length} available`,
      until: soonest(available.map((c) => time(c.expires_at))),
    })
  }
  return account
}

export async function google(credentialID: string, label: string, value: OAuthValue): Promise<Account> {
  const account: Account = {
    id: `google-ai-plan:${credentialID}`,
    provider: "google-ai-plan",
    name: "Google AI Ultra",
    account: text(value.metadata?.email) ?? label,
    plan: "AI Ultra",
    meters: [],
    facts: [],
  }
  const data = record(
    await json("https://generativelanguage.googleapis.com/v1alpha:getUsagePerUserQuota", {
      headers: { Authorization: `Bearer ${value.access}`, Accept: "application/json" },
    }),
  )
  const remaining = typeof data.remainingPercentage === "number" ? data.remainingPercentage : 0
  const resetsAt = time(data.resetTime)
  const monthStart = resetsAt === null ? null : new Date(resetsAt)
  monthStart?.setUTCMonth(monthStart.getUTCMonth() - 1)
  account.meters.push({
    label: "Monthly allowance",
    usedPercent: percent(100 - remaining),
    resetsAt,
    windowMs: resetsAt !== null && monthStart ? resetsAt - monthStart.getTime() : null,
  })
  const shares = list(data.modelUsages)
    .map(record)
    .flatMap((m) => {
      const id = text(m.modelId)
      const share = percent(m.usedPercentage ?? 0)
      return id && share !== null ? [{ label: titleCase(id.replace(/^gemini-/, "Gemini ")), percent: share }] : []
    })
    .sort((a, b) => b.percent - a.percent)
  if (shares.length > 0) account.shares = shares
  return account
}

export async function grok(): Promise<Account | undefined> {
  const home = process.env.GROK_HOME?.trim() || join(homedir(), ".grok")
  const raw = await readFile(join(home, "auth.json"), "utf8").catch(() => "")
  if (!raw) return undefined
  const entries = Object.entries(record(JSON.parse(raw))).map(([scope, v]) => [scope, record(v)] as const)
  const entry =
    entries.find(([scope]) => scope.startsWith("https://auth.x.ai::")) ?? entries.find(([scope]) => scope.includes("/sign-in"))
  const token = entry ? text(entry[1].key) : undefined
  const account: Account = {
    id: "grok",
    provider: "xai",
    name: "Grok",
    account: entry ? text(entry[1].email) : undefined,
    meters: [],
    facts: [],
  }
  if (!token) return { ...account, error: "No Grok CLI sign-in; run `grok login`" }
  const expires = time(entry?.[1].expires_at)
  if (expires !== null && expires <= Date.now()) return { ...account, error: "Grok sign-in expired; run `grok login`" }
  const headers = {
    Authorization: `Bearer ${token}`,
    "x-xai-token-auth": "xai-grok-cli",
    Accept: "application/json",
    "User-Agent": "opencode-quotas",
  }
  const [billing, settings] = await Promise.all([
    json("https://cli-chat-proxy.grok.com/v1/billing?format=credits", { headers }).then(record),
    json("https://cli-chat-proxy.grok.com/v1/settings", { headers }, 4000).then(record).catch(() => ({}) as Record<string, unknown>),
  ])
  const config = record(billing.config)
  account.plan = text(record(settings).subscription_tier_display) ?? text(config.subscriptionTier) ?? text(billing.subscriptionTier)
  const used =
    typeof config.creditUsagePercent === "number"
      ? config.creditUsagePercent
      : Number(record(config.onDemandCap).val) > 0
        ? (Number(record(config.onDemandUsed).val) / Number(record(config.onDemandCap).val)) * 100
        : time(record(config.currentPeriod).end) !== null || time(config.billingPeriodEnd) !== null
          ? 0
          : null
  const periodEnd = time(record(config.currentPeriod).end)
  const end = periodEnd ?? time(config.billingPeriodEnd)
  const start = periodEnd !== null ? time(record(config.currentPeriod).start) : time(config.billingPeriodStart)
  account.meters.push({
    label: "Credits",
    usedPercent: percent(used),
    resetsAt: end,
    windowMs: end !== null && start !== null && end > start ? end - start : null,
  })
  const cents = Number(record(config.prepaidBalance).val ?? (config.prepaidBalance ? 0 : NaN))
  if (Number.isFinite(cents) && cents >= 0) account.facts.push({ label: "Prepaid balance", value: `$${(cents / 100).toFixed(2)}` })
  return account
}
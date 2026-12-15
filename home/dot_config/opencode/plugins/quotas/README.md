# local.quotas

Fetches plan quotas for the connected AI subscriptions and serves them over the `quotas` RPC (`POST /api/rpc/quotas/list`, body `{"input":{"force":false}}`). The OpenCode (Rune) plugin `quotas` draws them.

- **Claude**: Claude Code's sign-in (macOS Keychain `Claude Code-credentials`, else `~/.claude/.credentials.json`), `api.anthropic.com/api/oauth/usage`.
- **ChatGPT**: each OpenCode `openai` sign-in, then the Codex CLI's `~/.codex/auth.json`, de-duplicated by account; `chatgpt.com/backend-api/wham/usage` and `/wham/rate-limit-reset-credits`.
- **Google AI Ultra**: the OpenCode `google-ai-plan` sign-in, `generativelanguage.googleapis.com/v1alpha:getUsagePerUserQuota`.
- **Grok**: the Grok CLI's `~/.grok/auth.json`, `cli-chat-proxy.grok.com/v1/billing`.

Results are cached for 60 seconds; `force: true` skips the cache. Run `bun run typecheck` after changes.

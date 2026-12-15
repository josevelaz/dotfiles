const plugin = require("@opencode/plugin");
const quotas = require("./quotas");
const format = require("./format");
const view = require("./view");
const bottomStrip = require("./strip");

const PANEL_ID = "main";
const REFRESH_SECONDS = 300;
const CLOCK_SECONDS = 60;
const REQUEST_TIMEOUT_SECONDS = 60;

module.exports = plugin.defineWindow((ctx) => {
    const Server = ctx.GetService("Server");
    const Layout = ctx.GetService("Layout");
    const System = ctx.GetService("System");
    const I18n = ctx.GetService("I18n");
    const Theme = ctx.GetService("Theme");
    const Sessions = ctx.GetService("Sessions");
    const Composer = ctx.GetService("Composer");
    const Popover = ctx.GetService("Popover");

    const changed = ctx.CreateSignal();
    const clock = ctx.CreateSignal();
    const state = { accounts: [], fetchedAt: null, loaded: false, loading: false, failed: false };
    let inFlight = null;

    async function fetchQuotas(force) {
        state.loading = true;
        changed.Fire();
        let list = null;
        try {
            const response = await Server.RpcAsync(
                "quotas",
                "list",
                { force },
                { server: "local", timeout: REQUEST_TIMEOUT_SECONDS }
            );
            list = response.ok ? quotas.parseList(response.json) : null;
        } catch {
            list = null;
        }
        if (list != null) {
            state.accounts = list.accounts;
            state.fetchedAt = list.fetchedAt ?? System.Now();
            state.loaded = true;
        }
        state.failed = list == null;
        state.loading = false;
        changed.Fire();
    }

    function refresh(force) {
        if (inFlight == null) {
            inFlight = fetchQuotas(force).finally(() => {
                inFlight = null;
            });
        }
        return inFlight;
    }

    function isStale() {
        return state.fetchedAt == null || System.Now() - state.fetchedAt > REFRESH_SECONDS * 1000;
    }

    function togglePanel() {
        if (isStale()) refresh(false);
        Layout.TogglePanel(PANEL_ID, { transition: "default" });
    }

    function openPanel(sessionId) {
        if (isStale()) refresh(false);
        Layout.OpenPanel(PANEL_ID, sessionId ? { sessionId, transition: "default" } : { transition: "default" });
    }

    function minuteNow() {
        const now = System.Now();
        return { now, minute: Math.floor(now / format.MINUTE_MS) };
    }

    function surfaceVersion(minute, extra) {
        return `${changed.Version()}:${minute}:${extra}:${Theme.Current().id}:${I18n.Locale().id}`;
    }

    function sessionModelProvider(sessionId) {
        const routed = Sessions.Routed();
        if (routed != null && routed.id === sessionId) {
            const model = Composer.Model();
            if (model != null) return model.providerId;
        }
        const session = Sessions.Get(sessionId);
        if (session == null) return "";
        return session.providerId || session.usageProviderId || "";
    }

    function sessionAccount(sessionId) {
        if (!state.loaded) return null;
        return quotas.accountForModelProvider(state.accounts, sessionModelProvider(sessionId));
    }

    ctx.AddCommand({
        id: "toggle",
        title: "Quotas: Toggle panel",
        description: "Plan limits and when they reset",
        keywords: "quota quotas usage limits subscription plan claude chatgpt codex gemini grok",
        slash: { name: "quotas" },
        run: togglePanel,
    });

    ctx.AddTitlebarItem({
        id: "tightest",
        show: () => view.titlebar(state),
        run: togglePanel,
    });

    ctx.AddComposerPill({
        id: "session-provider",
        order: 50,
        show: (props) => {
            const account = sessionAccount(props.sessionId);
            return account == null ? null : view.composerPill(account);
        },
        renderMenu: (menuView, props) => {
            const account = sessionAccount(props.sessionId);
            if (account == null) return null;
            const { now, minute } = minuteNow();
            return menuView.Memo(`quotas-pill-${props.sessionId}`, surfaceVersion(minute, account.id), () =>
                view.pillMenu(
                    I18n,
                    account,
                    now,
                    menuView.Handler(() => {
                        Popover.Close();
                        openPanel(props.sessionId);
                    })
                )
            );
        },
    });

    ctx.AddSlot({
        id: "strip",
        at: "window.bottom",
        order: 50,
        render: (slotView, props) => {
            if (!state.loaded && !(state.failed && !state.loading)) return null;
            if (state.loaded && state.accounts.length === 0) return null;
            const { now, minute } = minuteNow();
            const mode = bottomStrip.stripMode(props.width, state.accounts.length);
            return slotView.Memo("quotas-strip", surfaceVersion(minute, mode), () =>
                bottomStrip.strip(
                    I18n,
                    state,
                    now,
                    mode,
                    slotView.Handler(() => {
                        openPanel("");
                    })
                )
            );
        },
    });

    ctx.AddPanel({
        id: PANEL_ID,
        title: "Quotas",
        description: "Plan limits and when they reset",
        icon: "window-analytics",
        order: 60,
        render: (panelView) => {
            const { now, minute } = minuteNow();
            return panelView.Memo("quotas-panel", surfaceVersion(minute, clock.Version()), () =>
                view.panel(
                    I18n,
                    state,
                    now,
                    panelView.Handler(() => {
                        refresh(true);
                    })
                )
            );
        },
    });

    task.spawn(async () => {
        while (!task.signal.aborted) {
            await refresh(false);
            await task.wait(REFRESH_SECONDS);
        }
    });

    task.spawn(async () => {
        while (!task.signal.aborted) {
            await task.wait(CLOCK_SECONDS);
            clock.Fire();
        }
    });
});
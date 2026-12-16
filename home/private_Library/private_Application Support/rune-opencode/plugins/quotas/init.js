const plugin = require("@opencode/plugin");
const quotas = require("./quotas");
const format = require("./format");
const view = require("./view");
const bottomStrip = require("./strip");

const PANEL_ID = "main";
const REFRESH_SECONDS = 300;
const CLOCK_SECONDS = 60;
const REQUEST_TIMEOUT_SECONDS = 60;
const RETRY_SECONDS = [5, 15, 30, 60];

module.exports = plugin.defineWindow((ctx) => {
    const Server = ctx.GetService("Server");
    const Layout = ctx.GetService("Layout");
    const System = ctx.GetService("System");
    const I18n = ctx.GetService("I18n");
    const Theme = ctx.GetService("Theme");
    const Sessions = ctx.GetService("Sessions");

    const instance = System.RandomId();
    const changed = ctx.CreateSignal();
    const clock = ctx.CreateSignal();
    const state = { accounts: [], fetchedAt: null, loaded: false, loading: false, failed: false };
    let inFlight = null;
    let lastDirectory;

    function candidateDirectories() {
        const local = (session) => session != null && session.serverId === "local" && session.directory;
        const routed = Sessions.Routed();
        const recent = Sessions.List({ server: "local" })
            .filter(local)
            .sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0));
        const ordered = [lastDirectory, local(routed) ? routed.directory : undefined]
            .concat(Sessions.Open().filter(local).map((session) => session.directory))
            .concat(recent.map((session) => session.directory));
        const unique = [];
        for (const directory of ordered) {
            if (directory && !unique.includes(directory)) unique.push(directory);
            if (unique.length === 5) break;
        }
        unique.push(undefined);
        return unique;
    }

    async function fetchQuotas(force) {
        state.loading = true;
        changed.Fire();
        let list = null;
        for (const directory of candidateDirectories()) {
            try {
                const response = await Server.RpcAsync(
                    "quotas",
                    "list",
                    { force },
                    { server: "local", timeout: REQUEST_TIMEOUT_SECONDS, directory }
                );
                list = response.ok ? quotas.parseList(response.json) : null;
            } catch {
                list = null;
            }
            if (list != null) {
                lastDirectory = directory;
                break;
            }
        }
        if (list != null) {
            state.accounts = list.accounts;
            state.fetchedAt = list.fetchedAt ?? System.Now();
            state.loaded = true;
        }
        state.failed = list == null;
        state.loading = false;
        changed.Fire();
        return list != null;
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

    function openPanel() {
        if (isStale()) refresh(false);
        Layout.OpenPanel(PANEL_ID, { transition: "default" });
    }

    function minuteNow() {
        const now = System.Now();
        return { now, minute: Math.floor(now / format.MINUTE_MS) };
    }

    function surfaceVersion(minute, extra) {
        return `${instance}:${changed.Version()}:${minute}:${extra}:${Theme.Current().id}:${I18n.Locale().id}`;
    }

    ctx.AddCommand({
        id: "toggle",
        title: "Quotas: Toggle panel",
        description: "Plan limits and when they reset",
        keywords: "quota quotas usage limits subscription plan pace claude chatgpt codex gemini grok",
        slash: { name: "quotas" },
        run: togglePanel,
    });

    ctx.AddSlot({
        id: "strip",
        at: "window.bottom",
        order: 50,
        render: (slotView, props) => {
            if (!state.loaded && !(state.failed && !state.loading)) return null;
            if (state.loaded && state.accounts.length === 0) return null;
            const { now, minute } = minuteNow();
            const layout = bottomStrip.stripLayout(props.width, state.accounts.length);
            return slotView.Memo(
                "quotas-strip",
                surfaceVersion(minute, `${layout.showText}:${layout.barWidth}`),
                () => bottomStrip.strip(I18n, state, now, layout, slotView.Handler(openPanel))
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

    Server.Connected.Connect((connected) => {
        if (connected && (state.failed || isStale())) refresh(false);
    });

    task.spawn(async () => {
        let failures = 0;
        while (!task.signal.aborted) {
            const ok = await refresh(false);
            failures = ok ? 0 : failures + 1;
            await task.wait(ok ? REFRESH_SECONDS : RETRY_SECONDS[Math.min(failures, RETRY_SECONDS.length) - 1]);
        }
    });

    task.spawn(async () => {
        while (!task.signal.aborted) {
            await task.wait(CLOCK_SECONDS);
            clock.Fire();
        }
    });
});
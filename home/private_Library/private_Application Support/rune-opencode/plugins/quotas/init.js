const plugin = require("@opencode/plugin");
const quotas = require("./quotas");
const format = require("./format");
const view = require("./view");
const bottomStrip = require("./strip");

const PANEL_ID = "main";
const REFRESH_SECONDS = 300;
const CLOCK_SECONDS = 60;
const REQUEST_TIMEOUT_SECONDS = 60;
const GO_TIMEOUT_SECONDS = 20;
const GO_LIMITS_PATH = "/api/experimental/usage/limits";
const RETRY_SECONDS = [5, 15, 30, 60];
const MAX_DIRECTORIES = 5;

function thrownText(error) {
    return error instanceof Error ? error.message : String(error);
}

function responseText(response) {
    const body = response.json && typeof response.json === "object" ? response.json : null;
    const message = body != null && typeof body.message === "string" ? body.message : "";
    const detail = message !== "" ? message : response.error ?? "";
    if (response.status === 0) return detail !== "" ? detail : "The server didn't answer";
    return detail !== "" ? `HTTP ${response.status}: ${detail}` : `HTTP ${response.status}`;
}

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
    const state = { accounts: [], fetchedAt: null, loaded: false, loading: false, failed: false, error: "" };
    let inFlight = null;
    let listAccounts = [];
    let goAccount = null;
    let listDirectory;
    let goDirectory;

    function candidateDirectories(preferred) {
        const local = (session) => session != null && session.serverId === "local" && session.directory;
        const routed = Sessions.Routed();
        const recent = Sessions.List({ server: "local" })
            .filter(local)
            .sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0));
        const ordered = [preferred, local(routed) ? routed.directory : undefined]
            .concat(Sessions.Open().filter(local).map((session) => session.directory))
            .concat(recent.map((session) => session.directory));
        const unique = [];
        for (const directory of ordered) {
            if (directory && !unique.includes(directory)) unique.push(directory);
            if (unique.length === MAX_DIRECTORIES) break;
        }
        unique.push(undefined);
        return unique;
    }

    async function fetchList(force) {
        let error = "";
        for (const directory of candidateDirectories(listDirectory)) {
            try {
                const response = await Server.RpcAsync(
                    "quotas",
                    "list",
                    { force },
                    { server: "local", timeout: REQUEST_TIMEOUT_SECONDS, directory }
                );
                const list = response.ok ? quotas.parseList(response.json) : null;
                if (list != null) {
                    listDirectory = directory;
                    return { list, error: "" };
                }
                if (error === "") error = response.ok ? "The quotas service sent an unexpected answer" : responseText(response);
            } catch (thrown) {
                if (error === "") error = thrownText(thrown);
            }
        }
        return { list: null, error };
    }

    async function fetchGo() {
        let error = "";
        for (const directory of candidateDirectories(goDirectory)) {
            try {
                const response = await Server.RequestAsync("GET", GO_LIMITS_PATH, undefined, {
                    server: "local",
                    timeout: GO_TIMEOUT_SECONDS,
                    directory,
                });
                if (response.ok) {
                    goDirectory = directory;
                    return { ok: true, account: quotas.parseGoLimits(response.json), error: "" };
                }
                if (error === "") error = responseText(response);
            } catch (thrown) {
                if (error === "") error = thrownText(thrown);
            }
        }
        return { ok: false, account: null, error };
    }

    async function fetchQuotas(force) {
        state.loading = true;
        changed.Fire();
        const [listResult, goResult] = await Promise.all([fetchList(force), fetchGo()]);
        if (listResult.list != null) {
            listAccounts = listResult.list.accounts;
            state.fetchedAt = listResult.list.fetchedAt ?? System.Now();
        }
        if (goResult.ok) goAccount = goResult.account;
        else if (goAccount != null) goAccount = { ...goAccount, error: goResult.error };
        state.accounts = goAccount != null ? listAccounts.concat([goAccount]) : listAccounts;
        state.loaded = state.loaded || listResult.list != null || goAccount != null;
        state.failed = listResult.list == null;
        state.error = listResult.error;
        state.loading = false;
        changed.Fire();
        return listResult.list != null;
    }

    function openConsole() {
        const url = goAccount != null ? goAccount.consoleUrl : "";
        if (url !== "") System.OpenExternal(url);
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
        keywords: "quota quotas usage limits subscription plan pace claude chatgpt codex gemini grok opencode go",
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
                view.panel(I18n, state, now, {
                    refresh: panelView.Handler(() => {
                        refresh(true);
                    }),
                    openConsole: panelView.Handler(openConsole),
                })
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
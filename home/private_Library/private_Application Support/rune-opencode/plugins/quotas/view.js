const ui = require("@opencode/ui");
const quotas = require("./quotas");
const format = require("./format");

const BAR_HEIGHT = 4;
const FULL_WIDTH = "full";
const LONG_FACT_LENGTH = 24;
const PILL_ICON_LEVELS = 4;
const NEUTRAL_PILL_ICON = "window-analytics";

const BAR_FILL = Object.freeze({ normal: "surface-inverse", warning: "status-warning", danger: "status-danger" });
const PILL_TONE = Object.freeze({ normal: undefined, warning: "warning", danger: "danger" });
const LABEL_TEXT = Object.freeze({ size: 12, weight: "medium", color: "text-base" });
const SECONDARY_TEXT = Object.freeze({ size: 11, color: "text-weaker", truncate: true, w: "full" });

function remainingBar(left, level, label, width) {
    const fraction = left / 100;
    return ui.row(
        { w: width ?? FULL_WIDTH, h: BAR_HEIGHT, radius: BAR_HEIGHT / 2, fill: "surface-3", clip: true, role: "img", label },
        [ui.box({ h: BAR_HEIGHT, grow: fraction, fill: BAR_FILL[level] }), ui.spacer({ grow: 1 - fraction })]
    );
}

function meterSubline(I18n, meter, now) {
    const parts = [];
    if (meter.resetsAt != null) parts.push(format.resetText(I18n, meter.resetsAt, now));
    if (meter.detail !== "") parts.push(meter.detail);
    return parts.join(" · ");
}

function meterRow(I18n, meter, now, index) {
    const subline = meterSubline(I18n, meter, now);
    const sublineNode = subline !== "" ? ui.text(subline, SECONDARY_TEXT) : null;
    if (meter.usedPercent == null) {
        return ui.col({ key: `meter-${index}`, w: "full", gap: 2 }, [ui.text(meter.label, LABEL_TEXT), sublineNode]);
    }
    const left = format.percentLeft(meter.usedPercent);
    const level = quotas.remainingLevel(left);
    const leftLabel = `${format.percent(left)} left`;
    return ui.col({ key: `meter-${index}`, w: "full", gap: 4 }, [
        ui.row({ w: "full", gap: 8, align: "center" }, [
            ui.text(meter.label, { ...LABEL_TEXT, grow: 1, shrink: true, minW: 0, truncate: true }),
            ui.text(leftLabel, {
                size: 12,
                weight: "medium",
                tabular: true,
                noWrap: true,
                color: level === "danger" ? "status-danger-strong" : "text-strong",
            }),
        ]),
        remainingBar(left, level, `${meter.label}: ${leftLabel}`),
        sublineNode,
    ]);
}

function factRow(fact, now, index) {
    const expiry =
        fact.until != null
            ? ui.text(format.expiryText(fact.until, now), { size: 11, color: "text-weaker", noWrap: true })
            : null;
    if (fact.value.length > LONG_FACT_LENGTH) {
        return ui.col({ key: `fact-${index}`, w: "full", gap: 2 }, [
            ui.text(fact.label, { size: 12, color: "text-weak" }),
            ui.text(fact.value, { size: 12, color: "text-base", wrap: true, w: "full" }),
            expiry,
        ]);
    }
    return ui.row({ key: `fact-${index}`, w: "full", gap: 12, align: "start" }, [
        ui.text(fact.label, { size: 12, color: "text-weak", grow: 1, shrink: true, minW: 0, truncate: true }),
        ui.col({ gap: 1, align: "end" }, [
            ui.text(fact.value, { size: 12, color: "text-base", tabular: true, noWrap: true }),
            expiry,
        ]),
    ]);
}

function errorRow(message) {
    return ui.row({ key: "error", w: "full", gap: 6, align: "start", role: "alert" }, [
        ui.icon("warning", { size: 12, tone: "danger", mt: 2 }),
        ui.text(message, { size: 12, color: "status-danger-strong", wrap: true, grow: 1, shrink: true, minW: 0 }),
    ]);
}

function identityRow(account) {
    const heading = [ui.text(account.name, { size: 13, weight: "semibold", color: "text-strong", noWrap: true })];
    if (account.plan !== "") heading.push(ui.badge({ text: account.plan }));
    return ui.col({ key: "identity", w: "full", gap: 2 }, [
        ui.row({ w: "full", gap: 6, align: "center" }, heading),
        account.account !== ""
            ? ui.text(account.account, { size: 12, color: "text-weaker", truncate: true, w: "full" })
            : null,
    ]);
}

function accountDetails(I18n, account, now) {
    const children = [identityRow(account)];
    account.meters.forEach((meter, index) => {
        children.push(meterRow(I18n, meter, now, index));
    });
    if (account.facts.length > 0) {
        children.push(
            ui.col(
                { key: "facts", w: "full", gap: 6 },
                account.facts.map((fact, index) => factRow(fact, now, index))
            )
        );
    }
    if (account.error !== "") children.push(errorRow(account.error));
    return children;
}

function accountLabel(account) {
    return account.plan !== "" ? `${account.name} ${account.plan}` : account.name;
}

function accountCard(I18n, account, now) {
    return ui.col(
        {
            key: `account-${account.id}`,
            w: "full",
            pad: 12,
            gap: 12,
            radius: 8,
            fill: "surface-1",
            border: "border-weak",
            role: "group",
            label: accountLabel(account),
        },
        accountDetails(I18n, account, now)
    );
}

function headerStatus(I18n, state, now) {
    if (state.loading) return { text: "Refreshing…", failed: false };
    const updated = state.fetchedAt != null ? format.updatedText(I18n, state.fetchedAt, now) : "";
    if (state.failed && state.loaded) return { text: `Couldn't refresh · ${updated}`, failed: true };
    return { text: updated, failed: false };
}

function header(I18n, state, now, onRefresh) {
    const status = headerStatus(I18n, state, now);
    return ui.row({ key: "header", w: "full", h: 28, gap: 6, align: "center", pl: 4 }, [
        status.failed ? ui.icon("warning", { size: 12, tone: "warning" }) : null,
        ui.text(status.text, {
            size: 12,
            color: "text-weaker",
            grow: 1,
            shrink: true,
            minW: 0,
            truncate: true,
            role: "status",
        }),
        ui.iconButton({
            key: "quotas-refresh",
            icon: "refresh",
            size: "small",
            label: "Refresh quotas",
            help: "Refresh",
            disabled: state.loading,
            onPress: onRefresh,
        }),
    ]);
}

function centered(key, children) {
    return ui.col({ key, w: "full", minH: 160, gap: 12, center: true }, children);
}

function body(I18n, state, now, onRefresh) {
    if (!state.loaded) {
        if (state.failed && !state.loading) {
            return [
                centered("failed", [
                    ui.text("Couldn't load quotas.", { size: 13, color: "text-weak" }),
                    ui.button({
                        key: "quotas-retry",
                        text: "Try again",
                        variant: "neutral",
                        size: "small",
                        onPress: onRefresh,
                    }),
                ]),
            ];
        }
        return [centered("loading", [ui.loader({ label: "Loading quotas" })])];
    }
    if (state.accounts.length === 0) {
        return [centered("empty", [ui.text("No subscriptions connected.", { size: 13, color: "text-weak" })])];
    }
    return state.accounts.map((account) => accountCard(I18n, account, now));
}

function panel(I18n, state, now, onRefresh) {
    return ui.col(
        { key: "quotas-panel", w: "full", h: "full", fill: "bg-base", scrollY: true, px: 12, pt: 8, pb: 12, gap: 8 },
        [header(I18n, state, now, onRefresh), ...body(I18n, state, now, onRefresh)]
    );
}

function pillIcon(usedPercent) {
    const level = Math.round((format.percentLeft(usedPercent) / 100) * PILL_ICON_LEVELS);
    return `quota-${level}`;
}

function titlebar(state) {
    if (!state.loaded) {
        if (state.failed && !state.loading) {
            return { label: "Quotas unavailable", icon: "warning", title: "Couldn't load quotas" };
        }
        return { label: "Quotas", title: "Loading quotas", icon: NEUTRAL_PILL_ICON, busy: true };
    }
    if (quotas.everyAccountFailed(state.accounts)) {
        return {
            label: "Quotas unavailable",
            icon: "warning",
            title: state.accounts.map((account) => `${account.name}: ${account.error}`).join("\n"),
            busy: state.loading,
        };
    }
    const tightest = quotas.tightestMeter(state.accounts);
    if (tightest == null) return { label: "Quotas", title: "Quotas", icon: NEUTRAL_PILL_ICON, busy: state.loading };
    const used = format.percent(tightest.meter.usedPercent);
    const owner = tightest.account.account !== "" ? ` (${tightest.account.account})` : "";
    return {
        label: `${quotas.shortName(tightest.account)} ${used}`,
        title: `${tightest.account.name}${owner} · ${tightest.meter.label}: ${used} used`,
        icon: pillIcon(tightest.meter.usedPercent),
        busy: state.loading,
    };
}

function composerPill(account) {
    const name = quotas.shortName(account);
    const tightest = quotas.tightestMeter([account]);
    if (tightest == null) {
        if (account.error === "") return null;
        return { label: `${name} unavailable`, icon: "warning", tone: "warning", title: `${account.name}: ${account.error}` };
    }
    const left = format.percentLeft(tightest.meter.usedPercent);
    const leftText = `${format.percent(left)} left`;
    return {
        label: `${name} ${leftText}`,
        icon: pillIcon(tightest.meter.usedPercent),
        tone: PILL_TONE[quotas.remainingLevel(left)],
        title: `${account.name} quota, ${tightest.meter.label} ${leftText}`,
    };
}

function pillMenu(I18n, account, now, onOpenPanel) {
    return ui.col(
        { key: `quotas-pill-menu-${account.id}`, w: "full", pad: 8, gap: 12, role: "group", label: accountLabel(account) },
        [
            ...accountDetails(I18n, account, now),
            ui.divider({ key: "menu-divider", color: "border-weak" }),
            ui.button({
                key: "quotas-open-panel",
                text: "Open Quotas panel",
                variant: "neutral",
                size: "small",
                w: "full",
                onPress: onOpenPanel,
            }),
        ]
    );
}

module.exports = { panel, titlebar, composerPill, pillMenu, remainingBar };
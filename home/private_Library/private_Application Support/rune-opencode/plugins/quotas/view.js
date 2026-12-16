const ui = require("@opencode/ui");
const quotas = require("./quotas");
const format = require("./format");
const bar = require("./bar");

const BAR_HEIGHT = 4;
const SHARE_BAR_HEIGHT = 2;
const SHARE_LABEL_WIDTH = 132;
const SHARE_PERCENT_WIDTH = 36;
const FULL_WIDTH = "full";
const LONG_FACT_LENGTH = 24;

const LABEL_TEXT = Object.freeze({ size: 12, weight: "medium", color: "text-base" });
const SECONDARY_TEXT = Object.freeze({ size: 11, color: "text-weaker", truncate: true, w: "full" });

function meterSubline(I18n, meter, now) {
    const parts = [];
    if (meter.resetsAt != null) parts.push(format.resetText(I18n, meter.resetsAt, now));
    if (meter.detail !== "") parts.push(meter.detail);
    return parts.join(" · ");
}

function meterRow(I18n, meter, now, index) {
    const subline = meterSubline(I18n, meter, now);
    if (meter.usedPercent == null) {
        return ui.col({ key: `meter-${index}`, w: "full", gap: 2 }, [
            ui.text(meter.label, LABEL_TEXT),
            subline !== "" ? ui.text(subline, SECONDARY_TEXT) : null,
        ]);
    }
    const left = format.percentLeft(meter.usedPercent);
    const level = quotas.remainingLevel(left);
    const pace = left > 0 ? quotas.meterPace(meter, now) : null;
    const leftLabel = `${format.percent(left)} left`;
    const paceText = pace != null ? format.pacePhrase(pace) : "";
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
        bar.paceBar({
            left,
            level,
            pace: quotas.meterPace(meter, now),
            width: FULL_WIDTH,
            height: BAR_HEIGHT,
            label: paceText !== "" ? `${meter.label}: ${leftLabel}, ${paceText}` : `${meter.label}: ${leftLabel}`,
        }),
        subline !== "" || pace != null
            ? ui.row({ w: "full", gap: 8, align: "center" }, [
                  ui.text(subline, { size: 11, color: "text-weaker", truncate: true, grow: 1, shrink: true, minW: 0 }),
                  pace != null
                      ? ui.text(paceText, { size: 11, tabular: true, noWrap: true, color: bar.paceTextColor(pace) })
                      : null,
              ])
            : null,
    ]);
}

function shareRow(share, index) {
    const amount = format.sharePercent(share.percent);
    return ui.row({ key: `share-${index}`, w: "full", gap: 8, align: "center" }, [
        ui.text(share.label, { size: 12, color: "text-base", w: SHARE_LABEL_WIDTH, truncate: true }),
        ui.box({ grow: 1, minW: 0 }, [
            bar.paceBar({
                left: share.percent,
                level: "normal",
                pace: null,
                width: FULL_WIDTH,
                height: SHARE_BAR_HEIGHT,
                label: `${share.label}: ${amount}`,
            }),
        ]),
        ui.text(amount, { size: 11, color: "text-weak", tabular: true, noWrap: true, w: SHARE_PERCENT_WIDTH, textAlign: "end" }),
    ]);
}

function sharesSection(shares) {
    return ui.col({ key: "shares", w: "full", gap: 4, role: "group", label: "Usage by model" }, [
        ui.text("Usage by model", { size: 12, color: "text-weak" }),
        ...shares.map((share, index) => shareRow(share, index)),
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

function consoleButton(onOpen) {
    return ui.button({
        key: "console",
        text: "Console",
        icon: "arrow-up-right",
        variant: "ghost",
        size: "small",
        label: "Open the OpenCode Console",
        onPress: onOpen,
    });
}

function identityRow(account, actions) {
    const heading = [
        ui.text(account.name, { size: 13, weight: "semibold", color: "text-strong", noWrap: true, shrink: true, minW: 0, truncate: true }),
    ];
    if (account.plan !== "") heading.push(ui.badge({ text: account.plan }));
    if (account.consoleUrl !== "") heading.push(ui.box({ grow: 1 }), consoleButton(actions.openConsole));
    return ui.col({ key: "identity", w: "full", gap: 2 }, [
        ui.row({ w: "full", gap: 6, align: "center" }, heading),
        account.account !== ""
            ? ui.text(account.account, { size: 12, color: "text-weaker", truncate: true, w: "full" })
            : null,
    ]);
}

function accountCard(I18n, account, now, actions) {
    const children = [identityRow(account, actions)];
    account.meters.forEach((meter, index) => {
        children.push(meterRow(I18n, meter, now, index));
    });
    if (account.shares.length > 0) children.push(sharesSection(account.shares));
    if (account.facts.length > 0) {
        children.push(
            ui.col(
                { key: "facts", w: "full", gap: 6 },
                account.facts.map((fact, index) => factRow(fact, now, index))
            )
        );
    }
    if (account.error !== "") children.push(errorRow(account.error));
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
            label: account.plan !== "" ? `${account.name} ${account.plan}` : account.name,
        },
        children
    );
}

function headerStatus(I18n, state, now) {
    if (state.loading) return { text: "Refreshing…", failed: false };
    const updated = state.fetchedAt != null ? format.updatedText(I18n, state.fetchedAt, now) : "";
    if (state.failed && state.loaded) {
        return { text: updated !== "" ? `Couldn't refresh · ${updated}` : "Couldn't refresh", failed: true };
    }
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

function body(I18n, state, now, actions) {
    if (!state.loaded) {
        if (state.failed && !state.loading) {
            return [
                centered("failed", [
                    ui.col({ w: "full", gap: 4, align: "center" }, [
                        ui.text("Couldn't load quotas.", { size: 13, color: "text-weak" }),
                        state.error !== ""
                            ? ui.text(state.error, {
                                  size: 11,
                                  color: "text-weaker",
                                  textAlign: "center",
                                  wrap: true,
                                  maxLines: 2,
                                  maxW: 280,
                                  selectable: true,
                              })
                            : null,
                    ]),
                    ui.button({
                        key: "quotas-retry",
                        text: "Try again",
                        variant: "neutral",
                        size: "small",
                        onPress: actions.refresh,
                    }),
                ]),
            ];
        }
        return [centered("loading", [ui.loader({ label: "Loading quotas" })])];
    }
    if (state.accounts.length === 0) {
        return [centered("empty", [ui.text("No subscriptions connected.", { size: 13, color: "text-weak" })])];
    }
    return state.accounts.map((account) => accountCard(I18n, account, now, actions));
}

function panel(I18n, state, now, actions) {
    return ui.col(
        { key: "quotas-panel", w: "full", h: "full", fill: "bg-base", scrollY: true, px: 12, pt: 8, pb: 12, gap: 8 },
        [header(I18n, state, now, actions.refresh), ...body(I18n, state, now, actions)]
    );
}

module.exports = { panel };
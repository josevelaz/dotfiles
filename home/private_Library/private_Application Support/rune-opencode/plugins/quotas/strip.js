const ui = require("@opencode/ui");
const quotas = require("./quotas");
const format = require("./format");
const view = require("./view");

const STRIP_HEIGHT = 22;
const STRIP_PADDING = 6;
const MINI_BAR_WIDTH = 28;
const SEGMENT_WIDTH_FOR_BARS = 200;
const SEGMENT_WIDTH_FOR_RESETS = 160;
const SEGMENT_WIDTH_FOR_LEFT_WORD = 116;

const TEXT = Object.freeze({ size: 11, lineHeight: 14, noWrap: true });
const PERCENT_COLOR = Object.freeze({
    normal: "text-base",
    warning: "status-warning",
    danger: "status-danger-strong",
});

function stripMode(width, accountCount) {
    if (width == null || accountCount === 0) return "bars";
    const perSegment = (width - STRIP_PADDING * 2) / accountCount;
    if (perSegment >= SEGMENT_WIDTH_FOR_BARS) return "bars";
    if (perSegment >= SEGMENT_WIDTH_FOR_RESETS) return "resets";
    if (perSegment >= SEGMENT_WIDTH_FOR_LEFT_WORD) return "percent";
    return "tight";
}

function segmentFrame(key, label, help, onOpen, children) {
    return ui.row(
        {
            key,
            role: "button",
            label,
            help,
            helpSide: "top",
            h: STRIP_HEIGHT - 4,
            px: 6,
            gap: 6,
            align: "center",
            radius: 4,
            shrink: true,
            minW: 0,
            hover: "surface-hover",
            press: "surface-press",
            onPress: onOpen,
        },
        children
    );
}

function nameText(account) {
    return ui.text(quotas.shortName(account), { ...TEXT, weight: "medium", color: "text-weak" });
}

function unavailableSegment(account, onOpen) {
    const message = account.error !== "" ? account.error : "No usage data";
    return segmentFrame(`segment-${account.id}`, `${account.name}: ${message}`, message, onOpen, [
        nameText(account),
        account.error !== "" ? ui.icon("warning", { size: 11, tone: "warning" }) : null,
    ]);
}

function accountSegment(I18n, account, now, mode, onOpen) {
    const tightest = quotas.tightestMeter([account]);
    if (tightest == null) return unavailableSegment(account, onOpen);
    const meter = tightest.meter;
    const left = format.percentLeft(meter.usedPercent);
    const level = quotas.remainingLevel(left);
    const leftText = `${format.percent(left)} left`;
    const resetLong = meter.resetsAt != null ? format.resetText(I18n, meter.resetsAt, now) : "";
    const details = resetLong !== "" ? `${meter.label} · ${resetLong}` : meter.label;
    const children = [nameText(account)];
    if (mode === "bars") children.push(view.remainingBar(left, level, `${meter.label}: ${leftText}`, MINI_BAR_WIDTH));
    children.push(
        ui.text(mode === "tight" ? format.percent(left) : leftText, {
            ...TEXT,
            tabular: true,
            color: PERCENT_COLOR[level],
        })
    );
    if ((mode === "bars" || mode === "resets") && meter.resetsAt != null) {
        children.push(ui.text(format.shortReset(I18n, meter.resetsAt, now), { ...TEXT, tabular: true, color: "text-weaker" }));
    }
    return segmentFrame(`segment-${account.id}`, `${account.name}: ${leftText}, ${details}`, details, onOpen, children);
}

function separator(index) {
    return ui.divider({ key: `separator-${index}`, vertical: true, h: 10, color: "border-weak" });
}

function stripRow(children) {
    return ui.row(
        {
            key: "quotas-strip",
            w: "full",
            h: STRIP_HEIGHT,
            px: STRIP_PADDING,
            gap: 2,
            align: "center",
            clip: true,
            role: "group",
            label: "Quotas",
        },
        children
    );
}

function strip(I18n, state, now, mode, onOpen) {
    if (!state.loaded) {
        return stripRow([
            segmentFrame("segment-unavailable", "Quotas unavailable", "Couldn't load quotas", onOpen, [
                ui.text("Quotas unavailable", { ...TEXT, color: "text-weak" }),
                ui.icon("warning", { size: 11, tone: "warning" }),
            ]),
        ]);
    }
    const children = [];
    state.accounts.forEach((account, index) => {
        if (index > 0) children.push(separator(index));
        children.push(accountSegment(I18n, account, now, mode, onOpen));
    });
    return stripRow(children);
}

module.exports = { stripMode, strip };
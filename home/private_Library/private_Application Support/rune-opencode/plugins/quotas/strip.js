const ui = require("@opencode/ui");
const quotas = require("./quotas");
const format = require("./format");
const bar = require("./bar");

const STRIP_HEIGHT = 24;
const STRIP_PADDING = 6;
const SEGMENT_PADDING = 6;
const SEGMENT_GAP = 6;
const SEPARATOR_SPACE = 5;
const LOGO_SIZE = 13;
const BAR_WIDTH = 48;
const MIN_BAR_WIDTH = 16;
const BAR_HEIGHT = 5;
const TRAILING_TEXT_WIDTH = 44;

const TEXT = Object.freeze({ size: 11, lineHeight: 14, noWrap: true });

function stripLayout(width, accountCount) {
    if (width == null || accountCount === 0) return { showText: true, barWidth: BAR_WIDTH };
    const perSegment = (width - STRIP_PADDING * 2) / accountCount - SEPARATOR_SPACE;
    const chrome = SEGMENT_PADDING * 2 + LOGO_SIZE + SEGMENT_GAP;
    if (perSegment >= chrome + BAR_WIDTH + SEGMENT_GAP + TRAILING_TEXT_WIDTH) {
        return { showText: true, barWidth: BAR_WIDTH };
    }
    return { showText: false, barWidth: Math.max(MIN_BAR_WIDTH, Math.min(BAR_WIDTH, Math.floor(perSegment - chrome))) };
}

function segmentFrame(key, summary, onOpen, children) {
    return ui.row(
        {
            key,
            role: "button",
            label: summary,
            help: summary,
            helpSide: "top",
            h: STRIP_HEIGHT - 4,
            px: SEGMENT_PADDING,
            gap: SEGMENT_GAP,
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

function brand(account) {
    const logo = quotas.providerLogo(account);
    if (logo != null) return ui.icon(logo, { size: LOGO_SIZE, color: "icon-base" });
    return ui.text(quotas.shortName(account), { ...TEXT, weight: "medium", color: "text-weak" });
}

function trailingText(I18n, meter, pace, left, now) {
    if (left <= 0) {
        const reset = meter.resetsAt != null ? format.shortReset(I18n, meter.resetsAt, now) : format.percent(left);
        return ui.text(reset, { ...TEXT, tabular: true, color: "status-danger-strong" });
    }
    if (pace == null) return ui.text(`${format.percent(left)} left`, { ...TEXT, tabular: true, color: "text-base" });
    return ui.text(format.paceFigure(pace), { ...TEXT, tabular: true, color: bar.paceTextColor(pace) });
}

function segmentSummary(I18n, account, meter, pace, left, now) {
    const parts = [account.name, meter.label, `${format.percent(left)} left`];
    if (pace != null && left > 0) parts.push(format.pacePhrase(pace));
    if (meter.resetsAt != null) parts.push(format.resetPhrase(I18n, meter.resetsAt, now));
    if (account.error !== "") parts.push(account.error);
    return parts.join(" · ");
}

function unavailableSegment(account, onOpen) {
    const message = account.error !== "" ? account.error : "No usage data";
    return segmentFrame(`segment-${account.id}`, `${account.name} · ${message}`, onOpen, [
        brand(account),
        account.error !== "" ? ui.icon("warning", { size: 11, tone: "warning" }) : null,
    ]);
}

function accountSegment(I18n, account, now, layout, onOpen) {
    const binding = quotas.bindingMeter(account, now);
    if (binding == null) return unavailableSegment(account, onOpen);
    const { meter, pace } = binding;
    const left = format.percentLeft(meter.usedPercent);
    const children = [
        brand(account),
        bar.paceBar({ left, level: quotas.remainingLevel(left), pace, width: layout.barWidth, height: BAR_HEIGHT }),
    ];
    if (layout.showText) children.push(trailingText(I18n, meter, pace, left, now));
    if (account.error !== "") children.push(ui.icon("warning", { size: 11, tone: "warning" }));
    return segmentFrame(
        `segment-${account.id}`,
        segmentSummary(I18n, account, meter, pace, left, now),
        onOpen,
        children
    );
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

function strip(I18n, state, now, layout, onOpen) {
    if (!state.loaded) {
        return stripRow([
            segmentFrame("segment-unavailable", state.error !== "" ? `Couldn't load quotas: ${state.error}` : "Couldn't load quotas", onOpen, [
                ui.text("Quotas unavailable", { ...TEXT, color: "text-weak" }),
                ui.icon("warning", { size: 11, tone: "warning" }),
            ]),
        ]);
    }
    const children = [];
    state.accounts.forEach((account, index) => {
        if (index > 0) children.push(separator(index));
        children.push(accountSegment(I18n, account, now, layout, onOpen));
    });
    return stripRow(children);
}

module.exports = { stripLayout, strip };
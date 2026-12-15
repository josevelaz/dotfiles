const MINUTE_MS = 60000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function duration(ms) {
    if (ms < MINUTE_MS) return "<1m";
    if (ms < HOUR_MS) return `${Math.floor(ms / MINUTE_MS)}m`;
    if (ms < DAY_MS) {
        const hours = Math.floor(ms / HOUR_MS);
        const minutes = Math.floor((ms % HOUR_MS) / MINUTE_MS);
        return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    }
    const days = Math.floor(ms / DAY_MS);
    const hours = Math.floor((ms % DAY_MS) / HOUR_MS);
    return days < 2 && hours > 0 ? `${days}d ${hours}h` : `${days}d`;
}

function resetPhrase(I18n, resetsAt, now) {
    const remaining = resetsAt - now;
    if (remaining <= 0) return "resets now";
    if (remaining < DAY_MS) return `resets in ${duration(remaining)}`;
    return `resets ${I18n.Date(resetsAt, "monthDay")}`;
}

function resetText(I18n, resetsAt, now) {
    const phrase = resetPhrase(I18n, resetsAt, now);
    return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

function shortReset(I18n, resetsAt, now) {
    const remaining = resetsAt - now;
    if (remaining <= 0) return "now";
    if (remaining < HOUR_MS) return `${Math.max(1, Math.floor(remaining / MINUTE_MS))}m`;
    if (remaining < DAY_MS) return `${Math.floor(remaining / HOUR_MS)}h`;
    return I18n.Date(resetsAt, "monthDay");
}

function paceAmount(pace) {
    return `${Math.round(Math.abs(pace.delta))}%`;
}

function paceFigure(pace) {
    if (pace.status === "on-pace") return "on pace";
    return pace.status === "reserve" ? `+${paceAmount(pace)}` : `−${paceAmount(pace)}`;
}

function pacePhrase(pace) {
    if (pace.status === "on-pace") return "on pace";
    return pace.status === "reserve" ? `${paceAmount(pace)} in reserve` : `${paceAmount(pace)} in deficit`;
}

function expiryText(until, now) {
    const remaining = until - now;
    if (remaining <= 0) return "Expired";
    return `Expires in ${duration(remaining)}`;
}

function updatedText(I18n, fetchedAt, now) {
    const age = Math.max(0, now - fetchedAt);
    if (age < MINUTE_MS) return "Updated just now";
    if (age < DAY_MS) return `Updated ${duration(age).split(" ")[0]} ago`;
    return `Updated ${I18n.Date(fetchedAt, "monthDay")}`;
}

function percentLeft(usedPercent) {
    return Math.min(100, Math.max(0, 100 - usedPercent));
}

function percent(value) {
    return `${Math.round(value)}%`;
}

function sharePercent(value) {
    if (value > 0 && value < 1) return "<1%";
    return percent(value);
}

module.exports = {
    MINUTE_MS,
    resetPhrase,
    resetText,
    shortReset,
    paceFigure,
    pacePhrase,
    expiryText,
    updatedText,
    percentLeft,
    percent,
    sharePercent,
};
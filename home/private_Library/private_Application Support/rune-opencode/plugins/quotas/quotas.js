const SHORT_NAMES = {
    "claude-agent": "Claude",
    openai: "ChatGPT",
    "google-ai-plan": "Google",
    xai: "Grok",
};

const PROVIDER_LOGOS = {
    "claude-agent": "logo-anthropic",
    openai: "logo-openai",
    "google-ai-plan": "logo-googlegemini",
    xai: "logo-x",
};

const LOW_LEFT_PERCENT = 25;
const CRITICAL_LEFT_PERCENT = 10;
const ON_PACE_PERCENT = 2;

function readText(value) {
    if (typeof value === "string") return value;
    if (typeof value === "number" && isFinite(value)) return String(value);
    return "";
}

function readNumber(value) {
    return typeof value === "number" && isFinite(value) ? value : null;
}

function parseMeter(raw) {
    if (!raw || typeof raw !== "object") return null;
    return {
        label: readText(raw.label),
        usedPercent: readNumber(raw.usedPercent),
        resetsAt: readNumber(raw.resetsAt),
        windowMs: readNumber(raw.windowMs),
        detail: readText(raw.detail),
    };
}

function parseFact(raw) {
    if (!raw || typeof raw !== "object") return null;
    return {
        label: readText(raw.label),
        value: readText(raw.value),
        until: readNumber(raw.until),
    };
}

function parseShare(raw) {
    if (!raw || typeof raw !== "object") return null;
    const percent = readNumber(raw.percent);
    if (percent == null) return null;
    return { label: readText(raw.label), percent: Math.min(100, Math.max(0, percent)) };
}

function parseEach(list, parse) {
    if (!Array.isArray(list)) return [];
    const parsed = [];
    for (const raw of list) {
        const item = parse(raw);
        if (item != null) parsed.push(item);
    }
    return parsed;
}

function parseAccount(raw) {
    if (!raw || typeof raw !== "object") return null;
    const provider = readText(raw.provider);
    return {
        id: readText(raw.id) || provider,
        provider,
        name: readText(raw.name) || SHORT_NAMES[provider] || provider,
        account: readText(raw.account),
        plan: readText(raw.plan),
        meters: parseEach(raw.meters, parseMeter),
        facts: parseEach(raw.facts, parseFact),
        shares: parseEach(raw.shares, parseShare),
        error: readText(raw.error),
    };
}

function parseList(json) {
    const output = json && typeof json === "object" ? json.output : null;
    if (!output || typeof output !== "object" || !Array.isArray(output.accounts)) return null;
    return {
        accounts: parseEach(output.accounts, parseAccount),
        fetchedAt: readNumber(output.fetchedAt),
    };
}

function meterPace(meter, now) {
    if (meter.usedPercent == null || meter.resetsAt == null || meter.windowMs == null || meter.windowMs <= 0) {
        return null;
    }
    const start = meter.resetsAt - meter.windowMs;
    const elapsed = Math.min(1, Math.max(0, (now - start) / meter.windowMs));
    const expectedUsed = elapsed * 100;
    const delta = expectedUsed - meter.usedPercent;
    const status = Math.abs(delta) <= ON_PACE_PERCENT ? "on-pace" : delta > 0 ? "reserve" : "deficit";
    return { expectedUsed, expectedLeft: 100 - expectedUsed, delta, status };
}

function bindingMeter(account, now) {
    const measured = account.meters.filter((meter) => meter.usedPercent != null);
    if (measured.length === 0) return null;
    const exhausted = measured.find((meter) => meter.usedPercent >= 100);
    if (exhausted != null) return { meter: exhausted, pace: meterPace(exhausted, now) };
    const paced = measured
        .map((meter) => ({ meter, pace: meterPace(meter, now) }))
        .filter((entry) => entry.pace != null);
    if (paced.length > 0) {
        return paced.reduce((worst, entry) => (entry.pace.delta < worst.pace.delta ? entry : worst));
    }
    const tightest = measured.reduce((worst, meter) => (meter.usedPercent > worst.usedPercent ? meter : worst));
    return { meter: tightest, pace: null };
}

function remainingLevel(leftPercent) {
    if (leftPercent <= CRITICAL_LEFT_PERCENT) return "danger";
    if (leftPercent <= LOW_LEFT_PERCENT) return "warning";
    return "normal";
}

function shortName(account) {
    return SHORT_NAMES[account.provider] || account.name;
}

function providerLogo(account) {
    return PROVIDER_LOGOS[account.provider] || null;
}

module.exports = { parseList, meterPace, bindingMeter, remainingLevel, shortName, providerLogo };
const SHORT_NAMES = {
    "claude-agent": "Claude",
    openai: "ChatGPT",
    "google-ai-plan": "Google",
    xai: "Grok",
};

const ACCOUNT_PROVIDER_BY_MODEL_PROVIDER = new Map([
    ["claude-agent", "claude-agent"],
    ["anthropic", "claude-agent"],
    ["openai", "openai"],
    ["google-ai-plan", "google-ai-plan"],
    ["google", "google-ai-plan"],
    ["xai", "xai"],
]);

const LOW_LEFT_PERCENT = 25;
const CRITICAL_LEFT_PERCENT = 10;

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

function tightestMeter(accounts) {
    let tightest = null;
    for (const account of accounts) {
        for (const meter of account.meters) {
            if (meter.usedPercent == null) continue;
            if (tightest == null || meter.usedPercent > tightest.meter.usedPercent) {
                tightest = { account, meter };
            }
        }
    }
    return tightest;
}

function everyAccountFailed(accounts) {
    return accounts.length > 0 && accounts.every((account) => account.error !== "");
}

function shortName(account) {
    return SHORT_NAMES[account.provider] || account.name;
}

function accountForModelProvider(accounts, modelProviderId) {
    const provider = ACCOUNT_PROVIDER_BY_MODEL_PROVIDER.get(modelProviderId);
    if (provider == null) return null;
    const matches = accounts.filter((account) => account.provider === provider);
    return matches.find((account) => account.error === "") || matches[0] || null;
}

function remainingLevel(leftPercent) {
    if (leftPercent <= CRITICAL_LEFT_PERCENT) return "danger";
    if (leftPercent <= LOW_LEFT_PERCENT) return "warning";
    return "normal";
}

module.exports = {
    parseList,
    tightestMeter,
    everyAccountFailed,
    shortName,
    accountForModelProvider,
    remainingLevel,
};
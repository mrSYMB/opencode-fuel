"use strict";

const { pickKey, hasAnyCredential } = require("../credentials");
const { clamp, formatCurrency, parseTimestamp } = require("../format");

const BALANCE_URL = "https://ollama.com/api/balance";
const INTEGRATION_IDS = ["ollama-cloud"];
const ENV_VARS = ["OLLAMA_API_KEY"];

module.exports = {
  id: "ollama",
  label: "Ollama Cloud",
  shortLabel: "Oll",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase() === "ollama-cloud";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, ENV_VARS, env);
  },

  async fetch({ creds, env, requestJson }) {
    const keyInfo = pickKey(creds, INTEGRATION_IDS, ENV_VARS, env);
    if (!keyInfo) return { metrics: [] };

    const res = await requestJson(BALANCE_URL, {
      headers: { Authorization: `Bearer ${keyInfo.key}`, Accept: "application/json" },
      secrets: [keyInfo.key],
    });
    if (!res.ok) throw new Error(res.error);

    const inc = res.json?.included || {};
    const metrics = [];

    if (typeof inc.session?.remaining_percent === "number") {
      metrics.push({
        key: "five_hour",
        label: "5h",
        title: "Session",
        kind: "quota",
        used: Math.round(clamp(100 - inc.session.remaining_percent)),
        reset: parseTimestamp(inc.session.resets_at),
        window: "five_hour",
      });
    }
    if (typeof inc.weekly?.remaining_percent === "number") {
      metrics.push({
        key: "week",
        label: "w",
        title: "Weekly",
        kind: "quota",
        used: Math.round(clamp(100 - inc.weekly.remaining_percent)),
        reset: parseTimestamp(inc.weekly.resets_at),
        window: "week",
      });
    }
    if (
      typeof inc.balance_usd === "number" &&
      typeof inc.allowance_usd === "number" &&
      inc.allowance_usd > 0
    ) {
      const usedPct = clamp(((inc.allowance_usd - inc.balance_usd) / inc.allowance_usd) * 100);
      metrics.push({
        key: "month",
        label: "m",
        title: "Monthly credits",
        kind: "quota",
        used: Math.round(usedPct),
        reset: parseTimestamp(inc.period?.until),
        detail: `${formatCurrency(inc.balance_usd, "USD")} / ${formatCurrency(inc.allowance_usd, "USD")}`,
        window: "month",
      });
    }
    if (metrics.length === 0 && typeof res.json?.purchased?.balance_usd === "number") {
      metrics.push({
        key: "purchased",
        label: "USD",
        title: "Purchased credits",
        kind: "balance",
        text: formatCurrency(res.json.purchased.balance_usd, "USD"),
      });
    }

    return { metrics };
  },
};

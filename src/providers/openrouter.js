"use strict";

const { pickKey, hasAnyCredential } = require("../credentials");
const { clamp, formatCurrency } = require("../format");

const KEY_URL = "https://openrouter.ai/api/v1/key";
const INTEGRATION_IDS = ["openrouter"];
const ENV_VARS = ["OPENROUTER_API_KEY"];

module.exports = {
  id: "openrouter",
  label: "OpenRouter",
  shortLabel: "OR",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase() === "openrouter";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, ENV_VARS, env);
  },

  async fetch({ creds, env, requestJson }) {
    const keyInfo = pickKey(creds, INTEGRATION_IDS, ENV_VARS, env);
    if (!keyInfo) return { metrics: [] };

    const res = await requestJson(KEY_URL, {
      headers: { Authorization: `Bearer ${keyInfo.key}`, Accept: "application/json" },
      secrets: [keyInfo.key],
    });
    if (!res.ok) throw new Error(res.error);

    const data = res.json?.data;
    if (!data || typeof data !== "object") throw new Error("Invalid OpenRouter response");

    const limit = typeof data.limit === "number" && Number.isFinite(data.limit) ? data.limit : null;
    const remaining =
      typeof data.limit_remaining === "number" && Number.isFinite(data.limit_remaining)
        ? data.limit_remaining
        : null;
    const usage = typeof data.usage === "number" && Number.isFinite(data.usage) ? data.usage : 0;
    const monthly =
      typeof data.usage_monthly === "number" && Number.isFinite(data.usage_monthly)
        ? data.usage_monthly
        : null;

    if (limit !== null && limit > 0) {
      const rem = remaining !== null ? remaining : Math.max(0, limit - usage);
      const usedPct = clamp(((limit - rem) / limit) * 100);
      return {
        metrics: [
          {
            key: "budget",
            label: "m",
            title: "OpenRouter budget",
            kind: "quota",
            used: Math.round(usedPct),
            detail: `${formatCurrency(rem, "USD")} / ${formatCurrency(limit, "USD")}`,
            window: "month",
          },
        ],
      };
    }

    const spend = monthly !== null ? monthly : usage;
    return {
      metrics: [
        {
          key: "spend",
          label: "OR",
          title: monthly !== null ? "This month spend" : "Total spend",
          kind: "balance",
          text: formatCurrency(spend, "USD"),
          detail: monthly !== null ? "This month" : "All time",
        },
      ],
    };
  },
};

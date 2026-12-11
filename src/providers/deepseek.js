"use strict";

const { pickKey, hasAnyCredential } = require("../credentials");
const { formatCurrency } = require("../format");

const BALANCE_URL = "https://api.deepseek.com/user/balance";
const INTEGRATION_IDS = ["deepseek"];
const ENV_VARS = ["DEEPSEEK_API_KEY"];

module.exports = {
  id: "deepseek",
  label: "DeepSeek",
  shortLabel: "DS",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase().includes("deepseek");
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

    const infos = Array.isArray(res.json?.balance_infos) ? res.json.balance_infos : [];
    const metrics = [];

    for (const info of infos) {
      const currency = String(info?.currency || "").toUpperCase();
      if (currency !== "USD" && currency !== "CNY") continue;
      const text = formatCurrency(info.total_balance, currency);
      if (!text) continue;
      const parts = [];
      if (info.topped_up_balance !== undefined) {
        parts.push(`topped up ${formatCurrency(info.topped_up_balance, currency)}`);
      }
      if (info.granted_balance !== undefined) {
        parts.push(`granted ${formatCurrency(info.granted_balance, currency)}`);
      }
      metrics.push({
        key: `balance_${currency.toLowerCase()}`,
        label: currency,
        title: `DeepSeek (${currency})`,
        kind: "balance",
        text,
        ...(parts.length ? { detail: parts.join(" · ") } : {}),
      });
    }

    if (metrics.length === 0 && typeof res.json?.is_available === "boolean") {
      metrics.push({
        key: "status",
        label: "DS",
        title: "DeepSeek",
        kind: "status",
        text: res.json.is_available ? "Available" : "Unavailable",
      });
    }

    return { metrics };
  },
};

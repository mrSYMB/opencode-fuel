"use strict";

const { pickOAuth, hasAnyCredential } = require("../credentials");
const { clamp, formatCurrency } = require("../format");

const CONSOLE_DEFAULT = "https://opencode.ai/console";
const INTEGRATION_IDS = ["opencode"];
const UNITS_PER_USD = 100_000_000;

module.exports = {
  id: "opencode-zen",
  label: "OpenCode Zen",
  shortLabel: "Zen",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return p === "opencode" || p === "opencode-zen";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, requestJson }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) return { metrics: [] };

    const rawBase =
      typeof oauth.value?.metadata?.server === "string" && oauth.value.metadata.server.trim()
        ? oauth.value.metadata.server.trim()
        : CONSOLE_DEFAULT;
    const base = rawBase.replace(/\/+$/, "");
    const headers = { Authorization: `Bearer ${oauth.value.access}`, Accept: "application/json" };
    if (typeof oauth.value?.metadata?.orgID === "string" && oauth.value.metadata.orgID) {
      headers["x-org-id"] = oauth.value.metadata.orgID;
    }

    const res = await requestJson(`${base}/api/billing`, {
      headers,
      secrets: [oauth.value.access],
    });
    if (!res.ok) {
      if (res.status === 404) return { metrics: [] };
      throw new Error(res.error);
    }

    const data = res.json || {};
    const metrics = [];
    const balanceMicro = Number(data.balanceMicroCents);
    if (Number.isFinite(balanceMicro)) {
      metrics.push({
        key: "balance",
        label: "Zen",
        title: "OpenCode Zen balance",
        kind: "balance",
        text: formatCurrency(Math.max(0, balanceMicro) / UNITS_PER_USD, "USD"),
      });
    }

    const limitMicro = Number(data.creditLimitMicroCents);
    const usageMicro = Number(data.monthlyUsageMicroCents);
    if (Number.isFinite(limitMicro) && limitMicro > 0 && Number.isFinite(usageMicro) && usageMicro >= 0) {
      metrics.push({
        key: "month",
        label: "m",
        title: "Monthly budget",
        kind: "quota",
        used: Math.round(clamp((usageMicro / limitMicro) * 100)),
        window: "month",
      });
    }

    return { metrics };
  },
};

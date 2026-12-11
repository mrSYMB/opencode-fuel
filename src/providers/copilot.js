"use strict";

const { pickOAuth, hasAnyCredential } = require("../credentials");
const { clamp, parseTimestamp } = require("../format");

const INTEGRATION_IDS = ["github-copilot", "copilot", "copilot-chat", "github-copilot-chat"];

module.exports = {
  id: "copilot",
  label: "GitHub Copilot",
  shortLabel: "Cop",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return INTEGRATION_IDS.includes(p) || p.includes("copilot");
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, requestJson }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) return { metrics: [] };

    const enterprise = oauth.value?.metadata?.enterpriseUrl;
    const base =
      typeof enterprise === "string" && enterprise.includes(".ghe.com")
        ? `https://api.${enterprise.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`
        : "https://api.github.com";

    const res = await requestJson(`${base}/copilot_internal/user`, {
      headers: {
        Accept: "application/json",
        Authorization: `token ${oauth.value.access}`,
        "Editor-Version": "vscode/1.96.2",
        "Editor-Plugin-Version": "copilot-chat/0.26.7",
      },
      secrets: [oauth.value.access],
    });
    if (!res.ok) throw new Error(res.error);

    const data = res.json || {};
    const snap = data.quota_snapshots?.premium_interactions;
    const reset = parseTimestamp(data.quota_reset_date);

    if (snap?.unlimited) {
      return {
        status: "status",
        metrics: [{ key: "allowance", label: "Cop", title: "GitHub Copilot", kind: "status", text: "Unlimited" }],
      };
    }

    const pctRem =
      typeof snap?.percent_remaining === "number" && Number.isFinite(snap.percent_remaining)
        ? snap.percent_remaining
        : typeof snap?.entitlement === "number" &&
            snap.entitlement > 0 &&
            typeof snap?.remaining === "number"
          ? (snap.remaining / snap.entitlement) * 100
          : undefined;

    if (pctRem === undefined) return { metrics: [] };
    const used = Math.round(clamp(100 - pctRem));

    return {
      metrics: [
        {
          key: "month",
          label: "m",
          title: "Premium requests",
          kind: "quota",
          used,
          ...(reset !== undefined ? { reset } : {}),
          window: "month",
        },
      ],
    };
  },
};

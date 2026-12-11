"use strict";

const { pickOAuth, hasAnyCredential } = require("../credentials");
const { clamp, parseTimestamp } = require("../format");

const CREDITS_URL = "https://cli-chat-proxy.grok.com/v1/billing?format=credits";
const INTEGRATION_IDS = ["xai"];

module.exports = {
  id: "xai",
  label: "xAI Grok",
  shortLabel: "xAI",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase() === "xai";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, requestJson }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) return { metrics: [] };

    const res = await requestJson(CREDITS_URL, {
      headers: {
        Authorization: `Bearer ${oauth.value.access}`,
        Accept: "application/json",
        "x-grok-client-surface": "grok-build",
        "x-grok-client-version": "1.0.0",
      },
      secrets: [oauth.value.access],
    });
    if (!res.ok) throw new Error(res.error);

    const cfg = res.json?.config;
    if (!cfg || typeof cfg !== "object") throw new Error("Invalid xAI response");

    const usedPct = typeof cfg.creditUsagePercent === "number" ? cfg.creditUsagePercent : 0;
    const pType = String(cfg.currentPeriod?.type || "").toUpperCase();
    const isWeek = pType.includes("WEEK");
    const isDay = pType.includes("DAY") || pType.includes("DAILY");
    const key = isWeek ? "week" : isDay ? "day" : "month";
    const label = isWeek ? "w" : isDay ? "d" : "m";
    const title = isWeek ? "Weekly" : isDay ? "Daily" : "Monthly";

    return {
      metrics: [
        {
          key,
          label,
          title,
          kind: "quota",
          used: Math.round(clamp(usedPct)),
          reset: parseTimestamp(cfg.currentPeriod?.end ?? cfg.billingPeriodEnd),
          window: key,
        },
      ],
    };
  },
};

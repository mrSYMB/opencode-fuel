"use strict";

const { pickOAuth, hasAnyCredential } = require("../credentials");
const { parseTimestamp } = require("../format");

const INTEGRATION_IDS = ["google-ai-plan"];

module.exports = {
  id: "google-ai-plan",
  label: "Google AI Ultra",
  shortLabel: "Ultra",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase() === "google-ai-plan";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, now = Date.now() }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) return { metrics: [] };

    const v = oauth.value || {};
    const email =
      typeof v?.metadata?.email === "string" && v.metadata.email.trim()
        ? v.metadata.email.trim()
        : undefined;
    const expires = parseTimestamp(v.expires);
    const hasRefresh = typeof v.refresh === "string" && v.refresh.trim().length > 0;
    const expired = expires !== undefined && expires <= now && !hasRefresh;

    if (expired) {
      return {
        status: "status",
        metrics: [
          {
            key: "status",
            label: "Ultra",
            title: "Google AI Ultra",
            kind: "status",
            text: "Token expired",
            detail: email || "Re-sign in via OpenCode",
          },
        ],
      };
    }

    const detail = [email, "Pilot pool · ai.dev"].filter(Boolean).join(" · ");
    return {
      status: "status",
      metrics: [
        {
          key: "status",
          label: "Ultra",
          title: "Google AI Ultra",
          kind: "status",
          text: "Active",
          detail,
        },
      ],
    };
  },
};

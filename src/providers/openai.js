"use strict";

const { pickOAuth, pickKey, hasAnyCredential, parseJwtPayload } = require("../credentials");
const { clamp, parseTimestamp } = require("../format");

const USAGE_URL = "https://chatgpt.com/backend-api/wham/usage";
const INTEGRATION_IDS = ["openai", "codex", "chatgpt"];
const WINDOW_BY_SEC = {
  18000: { key: "five_hour", label: "5h", title: "5-hour", win: "five_hour" },
  604800: { key: "week", label: "w", title: "Weekly", win: "week" },
  2628000: { key: "month", label: "m", title: "Monthly", win: "month" },
};

function parseReset(win, now) {
  if (typeof win?.reset_at === "number" && Number.isFinite(win.reset_at) && win.reset_at > 0) {
    return Math.round(win.reset_at * 1000);
  }
  if (
    typeof win?.reset_after_seconds === "number" &&
    Number.isFinite(win.reset_after_seconds) &&
    win.reset_after_seconds > 0
  ) {
    return now + Math.round(win.reset_after_seconds * 1000);
  }
  return parseTimestamp(win?.reset_at);
}

module.exports = {
  id: "openai",
  label: "OpenAI",
  shortLabel: "OAI",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return p.includes("openai") || p.includes("chatgpt") || p.includes("codex");
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, requestJson, now = Date.now() }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) {
      const apiKey = pickKey(creds, INTEGRATION_IDS);
      if (apiKey) {
        return {
          status: "status",
          metrics: [
            {
              key: "status",
              label: "OAI",
              title: "OpenAI API Key",
              kind: "status",
              text: "API key (no ChatGPT quota)",
            },
          ],
        };
      }
      return { metrics: [] };
    }

    if (oauth.value?.methodID === "chatgpt-token-sharing") {
      return {
        status: "status",
        metrics: [
          {
            key: "status",
            label: "OAI",
            title: "OpenAI",
            kind: "status",
            text: "Sign in with ChatGPT (no quota API)",
          },
        ],
      };
    }

    const token = oauth.value.access;
    const jwt = parseJwtPayload(token);
    const accountId =
      jwt?.["https://api.openai.com/auth"]?.chatgpt_account_id ??
      oauth.value?.metadata?.accountId ??
      oauth.value?.accountId;

    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "User-Agent": "opencode-fuel/1.0",
      ...(typeof accountId === "string" && accountId ? { "ChatGPT-Account-Id": accountId } : {}),
    };

    const res = await requestJson(USAGE_URL, {
      headers,
      secrets: [token, typeof accountId === "string" ? accountId : ""],
    });
    if (!res.ok) throw new Error(res.error);

    const data = res.json || {};
    const metrics = [];
    for (const w of [data.rate_limit?.primary_window, data.rate_limit?.secondary_window]) {
      if (!w || typeof w.limit_window_seconds !== "number") continue;
      const spec = WINDOW_BY_SEC[w.limit_window_seconds];
      if (!spec || typeof w.used_percent !== "number" || !Number.isFinite(w.used_percent)) continue;
      metrics.push({
        key: spec.key,
        label: spec.label,
        title: spec.title,
        kind: "quota",
        used: Math.round(clamp(w.used_percent)),
        reset: parseReset(w, now),
        window: spec.win,
      });
    }

    const indiv = data.spend_control?.individual_limit;
    if (
      !metrics.some((m) => m.key === "month") &&
      indiv &&
      typeof indiv.remaining_percent === "number" &&
      Number.isFinite(indiv.remaining_percent)
    ) {
      metrics.push({
        key: "month",
        label: "m",
        title: "Monthly",
        kind: "quota",
        used: Math.round(clamp(100 - indiv.remaining_percent)),
        reset: parseReset(indiv, now),
        window: "month",
      });
    }

    if (data.credits && (data.credits.has_credits || data.credits.unlimited)) {
      const text = data.credits.unlimited
        ? "Unlimited"
        : data.credits.balance !== undefined
          ? `${data.credits.balance} cr`
          : "";
      if (text) {
        metrics.push({
          key: "credits",
          label: "Cr",
          title: "Codex credits",
          kind: "balance",
          text,
        });
      }
    }

    return { metrics };
  },
};

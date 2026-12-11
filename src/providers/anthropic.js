"use strict";

const { pickOAuth, hasAnyCredential } = require("../credentials");
const { clamp, parseTimestamp } = require("../format");

const USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
const BETA_HEADER = "oauth-2025-04-20";
const INTEGRATION_IDS = ["anthropic", "claude-code", "claude-agent"];

const cooldowns = new Map();

function readUsedPercent(obj) {
  if (!obj || typeof obj !== "object") return undefined;
  for (const key of ["utilization", "used_percentage", "usedPercentage", "used_percent", "usedPercent"]) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return clamp(val);
  }
  return undefined;
}

function parseCooldownMs(retryAfter, failures) {
  const base = Math.min(15 * 60_000, 30_000 * 2 ** failures);
  if (!retryAfter) return base;
  const sec = Number(retryAfter);
  if (Number.isFinite(sec) && sec > 0) return Math.min(15 * 60_000, Math.max(base, sec * 1000));
  const ms = Date.parse(retryAfter) - Date.now();
  if (Number.isFinite(ms) && ms > 0) return Math.min(15 * 60_000, Math.max(base, ms));
  return base;
}

module.exports = {
  id: "anthropic",
  label: "Anthropic",
  shortLabel: "Claude",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return INTEGRATION_IDS.includes(p);
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  resetCooldowns() {
    cooldowns.clear();
  },

  async fetch({ creds, requestJson, now = Date.now() }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS, {
      filter: (item) => item?.value?.commonAuthPlaceholder !== true,
    });
    if (!oauth) return { metrics: [] };

    const token = oauth.value.access;
    const cd = cooldowns.get(token);
    if (cd && cd.until > now) {
      const sec = Math.ceil((cd.until - now) / 1000);
      throw new Error(`Anthropic rate-limited (429), retry in ${sec}s`);
    }

    const res = await requestJson(USAGE_URL, {
      headers: {
        Authorization: `Bearer ${token}`,
        "anthropic-beta": BETA_HEADER,
        Accept: "application/json",
      },
      secrets: [token],
    });

    if (!res.ok) {
      if (res.status === 429) {
        const failures = cd?.failures ?? 0;
        const waitMs = parseCooldownMs(res.retryAfter, failures);
        cooldowns.set(token, { failures: failures + 1, until: now + waitMs });
      }
      throw new Error(res.error);
    }

    cooldowns.delete(token);
    const root = res.json?.quota ?? res.json?.usage ?? res.json ?? {};
    const metrics = [];

    for (const [key, label, title, raw, win] of [
      ["five_hour", "5h", "5-hour", root.five_hour ?? root.fiveHour, "five_hour"],
      ["week", "w", "Weekly", root.seven_day ?? root.sevenDay, "week"],
      ["month", "m", "Extra usage", root.extra_usage ?? root.extraUsage, "month"],
    ]) {
      const used = readUsedPercent(raw);
      if (used === undefined) continue;
      const reset = parseTimestamp(raw?.resets_at ?? raw?.resetsAt ?? raw?.reset_at);
      metrics.push({
        key,
        label,
        title,
        kind: "quota",
        used: Math.round(used),
        ...(reset !== undefined ? { reset } : {}),
        window: win,
      });
    }

    return { metrics };
  },
};

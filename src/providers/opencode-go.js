"use strict";

const { pickOAuth, pickKey, hasAnyCredential } = require("../credentials");
const { clamp, parseTimestamp } = require("../format");

const CONSOLE_DEFAULT = "https://opencode.ai/console";
const USAGE_URL = "https://opencode.ai/zen/go/v1/usage";
const INTEGRATION_IDS = ["opencode-go", "opencode"];
const ENV_VARS = ["OPENCODE_API_KEY"];

function quotaMetric(key, label, title, usedPercent, reset, window) {
  return {
    key,
    label,
    title,
    kind: "quota",
    used: Math.round(clamp(usedPercent)),
    ...(reset !== undefined ? { reset } : {}),
    window,
  };
}

async function fetchConsoleOAuth(entry, requestJson) {
  const v = entry.value;
  const rawBase =
    typeof v?.metadata?.server === "string" && v.metadata.server.trim()
      ? v.metadata.server.trim()
      : CONSOLE_DEFAULT;
  const base = rawBase.replace(/\/+$/, "");
  const headers = { Authorization: `Bearer ${v.access}`, Accept: "application/json" };
  if (typeof v?.metadata?.orgID === "string" && v.metadata.orgID) {
    headers["x-org-id"] = v.metadata.orgID;
  }

  const res = await requestJson(`${base}/api/go/status`, {
    headers,
    secrets: [v.access],
  });
  if (!res.ok) {
    if (res.status === 404) return { notSubscribed: true, metrics: [] };
    throw new Error(res.error);
  }

  const meters = res.json?.access?.meters;
  if (!meters) return { metrics: [] };

  const fallbackReset = parseTimestamp(res.json?.access?.endsAt);
  const metrics = [];
  for (const [key, label, title, meter, win] of [
    ["five_hour", "5h", "5-hour", meters.fiveHour, "five_hour"],
    ["week", "w", "Weekly", meters.week, "week"],
    ["month", "m", "Monthly", meters.month, "month"],
  ]) {
    if (!meter) continue;
    const limit = Number(meter.limitMicroCents);
    const used = Number(meter.usedMicroCents);
    if (!Number.isFinite(limit) || !Number.isFinite(used) || limit < 0 || used < 0) continue;
    const pct = limit === 0 ? (used > 0 ? 100 : 0) : (used / limit) * 100;
    const reset = parseTimestamp(meter.resetsAt) ?? fallbackReset;
    metrics.push(quotaMetric(key, label, title, pct, reset, win));
  }
  return { metrics };
}

async function fetchByKey(apiKey, requestJson) {
  const res = await requestJson(USAGE_URL, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    secrets: [apiKey],
  });
  if (!res.ok) {
    if (res.status === 403) {
      return {
        status: "status",
        metrics: [
          { key: "status", label: "Go", title: "OpenCode Go", kind: "status", text: "No subscription" },
        ],
      };
    }
    throw new Error(res.error);
  }
  const usage = res.json?.usage;
  if (!usage) throw new Error("usage missing");

  const metrics = [];
  for (const [key, label, title, field, win] of [
    ["five_hour", "5h", "5-hour", usage.rolling, "five_hour"],
    ["week", "w", "Weekly", usage.weekly, "week"],
    ["month", "m", "Monthly", usage.monthly, "month"],
  ]) {
    if (!field || typeof field.percent !== "number" || !Number.isFinite(field.percent)) continue;
    metrics.push(quotaMetric(key, label, title, field.percent, parseTimestamp(field.resetsAt), win));
  }
  return { metrics };
}

module.exports = {
  id: "opencode-go",
  label: "OpenCode Go",
  shortLabel: "Go",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return p === "opencode-go" || p === "opencode-go-subscription";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, ENV_VARS, env);
  },

  async fetch({ creds, env, requestJson, log }) {
    const oauth = pickOAuth(creds, ["opencode"]);
    if (oauth) {
      try {
        const res = await fetchConsoleOAuth(oauth, requestJson);
        if (res.metrics.length > 0) return { metrics: res.metrics };
      } catch (err) {
        log?.("warn", "opencode-fuel: opencode-go console oauth failed", { error: String(err) });
      }
    }

    const keyInfo = pickKey(creds, INTEGRATION_IDS, ENV_VARS, env);
    if (!keyInfo) {
      return {
        status: "status",
        metrics: [
          { key: "status", label: "Go", title: "OpenCode Go", kind: "status", text: "No credentials" },
        ],
      };
    }
    return await fetchByKey(keyInfo.key, requestJson);
  },
};

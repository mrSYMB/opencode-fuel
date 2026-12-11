"use strict";

const { pickKey, hasAnyCredential } = require("../credentials");
const { clamp, parseTimestamp } = require("../format");

const GLOBAL_URL = "https://api.kimi.ai/coding/v1/usages";
const CN_URL = "https://api.kimi.com/coding/v1/usages";

const GLOBAL_IDS = ["kimi-code-plan-global"];
const CN_IDS = ["kimi-code-plan-cn", "kimi-for-coding", "kimi-code", "kimi"];
const ALL_IDS = [...GLOBAL_IDS, ...CN_IDS];
const ENV_VARS = ["KIMI_GLOBAL_API_KEY", "KIMI_CN_API_KEY", "KIMI_API_KEY", "KIMI_CODE_API_KEY"];

function parseKimiReset(obj, now) {
  for (const k of ["reset_at", "resetAt", "reset_time", "resetTime"]) {
    const ts = parseTimestamp(obj?.[k]);
    if (ts !== undefined) return ts;
  }
  for (const k of ["reset_in", "resetIn", "ttl"]) {
    const sec = Number(obj?.[k]);
    if (Number.isFinite(sec) && sec > 0) return now + Math.round(sec * 1000);
  }
  return undefined;
}

function classifyKimiWindow(label, durationSec) {
  if (durationSec === 18000 || /5h|5-hour/i.test(label)) return ["five_hour", "5h", "5-hour"];
  if (/week|7d/i.test(label)) return ["week", "w", "Weekly"];
  if (/month|30d/i.test(label)) return ["month", "m", "Monthly"];
  return ["limit", label.slice(0, 4) || "lim", label || "Limit"];
}

module.exports = {
  id: "kimi",
  label: "Kimi Code",
  shortLabel: "Kimi",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return ALL_IDS.includes(p) || p.includes("kimi");
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, ALL_IDS, ENV_VARS, env);
  },

  async fetch({ creds, env, requestJson, now = Date.now() }) {
    const globalKey = pickKey(creds, GLOBAL_IDS, ["KIMI_GLOBAL_API_KEY"], env);
    const cnKey = pickKey(creds, CN_IDS, ["KIMI_CN_API_KEY", "KIMI_API_KEY", "KIMI_CODE_API_KEY"], env);
    const chosen = globalKey ? { url: GLOBAL_URL, key: globalKey.key } : cnKey ? { url: CN_URL, key: cnKey.key } : null;
    if (!chosen) return { metrics: [] };

    const res = await requestJson(chosen.url, {
      headers: { Authorization: `Bearer ${chosen.key}`, Accept: "application/json" },
      secrets: [chosen.key],
    });
    if (!res.ok) throw new Error(res.error);

    const root = res.json?.data && typeof res.json.data === "object" ? res.json.data : res.json || {};
    const metrics = [];

    if (root.usage && typeof root.usage === "object") {
      const limit = Number(root.usage.limit);
      const used = Number(root.usage.used ?? (Number.isFinite(limit) ? limit - Number(root.usage.remaining) : NaN));
      if (Number.isFinite(limit) && limit > 0 && Number.isFinite(used)) {
        metrics.push({
          key: "week",
          label: "w",
          title: "Weekly",
          kind: "quota",
          used: Math.round(clamp((used / limit) * 100)),
          reset: parseKimiReset(root.usage, now),
          window: "week",
        });
      }
    }

    if (Array.isArray(root.limits)) {
      for (const item of root.limits) {
        const detail = item?.detail && typeof item.detail === "object" ? item.detail : item;
        const limit = Number(detail?.limit);
        const used = Number(detail?.used ?? (Number.isFinite(limit) ? limit - Number(detail?.remaining) : NaN));
        if (!Number.isFinite(limit) || limit <= 0 || !Number.isFinite(used)) continue;
        const winObj = item?.window || {};
        const dur = Number(winObj.duration);
        const unit = String(winObj.timeUnit || "");
        const durSec = Number.isFinite(dur)
          ? unit.includes("HOUR")
            ? dur * 3600
            : unit.includes("MINUTE")
              ? dur * 60
              : unit.includes("DAY")
                ? dur * 86400
                : dur
          : 0;
        const name = String(item?.name || detail?.name || detail?.title || "Limit");
        const [winKey, short, title] = classifyKimiWindow(name, durSec);
        if (metrics.some((m) => m.key === winKey)) continue;
        metrics.push({
          key: winKey,
          label: short,
          title,
          kind: "quota",
          used: Math.round(clamp((used / limit) * 100)),
          reset: parseKimiReset(detail, now),
          window: winKey,
        });
      }
    }

    return { metrics };
  },
};

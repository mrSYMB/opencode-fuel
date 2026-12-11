"use strict";

const { pickKey, hasAnyCredential } = require("../credentials");
const { clamp, parseTimestamp } = require("../format");

const ZAI_URL = "https://api.z.ai/api/monitor/usage/quota/limit";
const ZHIPU_URL = "https://bigmodel.cn/api/monitor/usage/quota/limit";

const ZAI_IDS = ["zai", "zai-coding-plan", "glm"];
const ZHIPU_IDS = ["zhipu", "zhipu-coding-plan", "zhipuai-coding-plan", "glm-coding-plan"];
const ALL_IDS = [...ZAI_IDS, ...ZHIPU_IDS];
const ENV_VARS = ["ZAI_API_KEY", "ZAI_CODING_PLAN_API_KEY", "ZHIPU_API_KEY", "ZHIPU_CODING_PLAN_API_KEY"];

function computeUsed(limit) {
  if (
    limit.type === "CREDIT_LIMIT" &&
    typeof limit.usage === "number" &&
    limit.usage > 0 &&
    typeof limit.currentValue === "number" &&
    limit.currentValue >= 0
  ) {
    return clamp((limit.currentValue / limit.usage) * 100);
  }
  return clamp(Number(limit.percentage));
}

module.exports = {
  id: "zai",
  label: "Z.ai / GLM",
  shortLabel: "GLM",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return ALL_IDS.includes(p) || p.includes("zai") || p.includes("zhipu") || p.includes("glm");
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, ALL_IDS, ENV_VARS, env);
  },

  async fetch({ creds, env, requestJson }) {
    const zaiKey = pickKey(creds, ZAI_IDS, ["ZAI_API_KEY", "ZAI_CODING_PLAN_API_KEY"], env);
    const zhipuKey = pickKey(creds, ZHIPU_IDS, ["ZHIPU_API_KEY", "ZHIPU_CODING_PLAN_API_KEY"], env);
    const chosen = zaiKey
      ? { url: ZAI_URL, key: zaiKey.key, isZai: true }
      : zhipuKey
        ? { url: ZHIPU_URL, key: zhipuKey.key, isZai: false }
        : null;
    if (!chosen) return { metrics: [] };

    // Z.ai / Zhipu expect raw API key in Authorization header (no "Bearer " prefix).
    const res = await requestJson(chosen.url, {
      headers: {
        Authorization: chosen.key,
        "Content-Type": "application/json",
        "User-Agent": "opencode-fuel/1.0",
      },
      secrets: [chosen.key],
    });
    if (!res.ok) throw new Error(res.error);

    const body = res.json || {};
    if (chosen.isZai && (body.success === false || (typeof body.code === "number" && body.code >= 400))) {
      throw new Error(body.msg || `Z.ai error ${body.code || ""}`);
    }

    const limits = body.data?.limits ?? (chosen.isZai ? body.limits : undefined);
    if (!Array.isArray(limits)) throw new Error("Invalid Z.ai quota response");

    const metrics = [];
    for (const l of limits) {
      if (!l || typeof l !== "object") continue;
      const isQuota = l.type === "TOKENS_LIMIT" || l.type === "CREDIT_LIMIT";
      const spec =
        isQuota && l.unit === 3
          ? ["five_hour", "5h", "5-hour", "five_hour"]
          : isQuota && l.unit === 6
            ? ["week", "w", "Weekly", "week"]
            : l.type === "TIME_LIMIT"
              ? ["mcp", "mcp", "MCP", "month"]
              : null;
      if (!spec) continue;
      const reset = l.nextResetTime ? parseTimestamp(Math.round(Number(l.nextResetTime))) : undefined;
      const idx = metrics.findIndex((m) => m.key === spec[0]);
      const item = {
        key: spec[0],
        label: spec[1],
        title: spec[2],
        kind: "quota",
        used: Math.round(computeUsed(l)),
        ...(reset !== undefined ? { reset } : {}),
        window: spec[3],
      };
      if (idx >= 0) metrics[idx] = item;
      else metrics.push(item);
    }

    return { metrics };
  },
};

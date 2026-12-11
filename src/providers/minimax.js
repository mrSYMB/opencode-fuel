"use strict";

const { pickKey, hasAnyCredential } = require("../credentials");
const { clamp } = require("../format");

const INTL_URL = "https://api.minimax.io/v1/api/openplatform/coding_plan/remains";
const CN_URL = "https://api.minimaxi.com/v1/token_plan/remains";

const INTL_IDS = ["minimax-coding-plan", "minimax"];
const CN_IDS = ["minimax-china-coding-plan", "minimax-cn-coding-plan", "minimax-cn", "minimax-china"];
const ALL_IDS = [...INTL_IDS, ...CN_IDS];
const ENV_VARS = ["MINIMAX_CODING_PLAN_API_KEY", "MINIMAX_API_KEY", "MINIMAX_CHINA_CODING_PLAN_API_KEY"];

function computeWindow(model, isChina, spec, now) {
  const offset = model[spec.offset];
  if (typeof offset !== "number" || !Number.isFinite(offset)) return null;
  const reset = now + Math.max(0, offset);
  const total = model[spec.total];
  const rawCount = model[spec.count];
  let usedPct;
  if (typeof total === "number" && total > 0 && typeof rawCount === "number" && Number.isFinite(rawCount)) {
    const used = isChina ? Math.max(0, rawCount) : total - Math.min(total, rawCount);
    usedPct = (used / total) * 100;
  } else if (typeof model[spec.remPct] === "number" && Number.isFinite(model[spec.remPct])) {
    usedPct = 100 - model[spec.remPct];
  }
  if (usedPct === undefined) return null;
  return {
    key: spec.key,
    label: spec.label,
    title: spec.title,
    kind: "quota",
    used: Math.round(clamp(usedPct)),
    reset,
    window: spec.win,
  };
}

module.exports = {
  id: "minimax",
  label: "MiniMax",
  shortLabel: "MM",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return ALL_IDS.includes(p) || p.includes("minimax");
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, ALL_IDS, ENV_VARS, env);
  },

  async fetch({ creds, env, requestJson, now = Date.now() }) {
    const intlKey = pickKey(creds, INTL_IDS, ["MINIMAX_CODING_PLAN_API_KEY", "MINIMAX_API_KEY"], env);
    const cnKey = pickKey(creds, CN_IDS, ["MINIMAX_CHINA_CODING_PLAN_API_KEY"], env);
    const chosen = intlKey
      ? { url: INTL_URL, key: intlKey.key, isChina: false }
      : cnKey
        ? { url: CN_URL, key: cnKey.key, isChina: true }
        : null;
    if (!chosen) return { metrics: [] };

    const res = await requestJson(chosen.url, {
      headers: { Authorization: `Bearer ${chosen.key}`, Accept: "application/json" },
      secrets: [chosen.key],
    });
    if (!res.ok) throw new Error(res.error);

    const payload = res.json || {};
    if (payload.base_resp?.status_code && payload.base_resp.status_code !== 0) {
      throw new Error(payload.base_resp.status_msg || "MiniMax API error");
    }

    const models = (Array.isArray(payload.model_remains) ? payload.model_remains : []).filter((m) => {
      const name = String(m?.model_name || "").trim().toLowerCase();
      return name.startsWith("minimax-m") || name === "general";
    });
    const selected =
      models.find((m) => String(m.model_name).trim().toLowerCase() === "minimax-m*") ?? models[0];
    if (!selected) return { metrics: [] };

    const specs = [
      {
        key: "five_hour",
        label: "5h",
        title: "5-hour",
        win: "five_hour",
        total: "current_interval_total_count",
        count: "current_interval_usage_count",
        offset: "remains_time",
        remPct: "current_interval_remaining_percent",
      },
      {
        key: "week",
        label: "w",
        title: "Weekly",
        win: "week",
        total: "current_weekly_total_count",
        count: "current_weekly_usage_count",
        offset: "weekly_remains_time",
        remPct: "current_weekly_remaining_percent",
      },
    ];

    const metrics = specs.map((s) => computeWindow(selected, chosen.isChina, s, now)).filter(Boolean);
    return { metrics };
  },
};

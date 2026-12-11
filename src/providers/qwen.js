"use strict";

const { hasAnyCredential } = require("../credentials");
const { clamp, parseTimestamp } = require("../format");

const ALL_IDS = [
  "alibaba",
  "alibaba-cn",
  "alibaba-coding-plan",
  "alibaba-coding-plan-cn",
  "alibaba-token-plan",
  "alibaba-token-plan-cn",
  "qwen",
];

function runBlCli(args) {
  return new Promise((resolve) => {
    const { execFile } = require("node:child_process");
    const cmd = process.platform === "win32" ? "bl.cmd" : "bl";
    execFile(
      cmd,
      args,
      {
        encoding: "utf8",
        timeout: 6000,
        maxBuffer: 256 * 1024,
        windowsHide: true,
        shell: process.platform === "win32",
      },
      (err, stdout) => {
        if (err) {
          resolve({ ok: false, code: err.code });
          return;
        }
        try {
          resolve({ ok: true, json: JSON.parse(stdout) });
        } catch {
          resolve({ ok: false });
        }
      },
    );
  });
}

function parseCodingPlan(json) {
  const data = json?.data ?? json;
  const metrics = [];
  for (const [key, label, title, field, win] of [
    ["five_hour", "5h", "5-hour", data?.fiveHour ?? data?.per5Hour, "five_hour"],
    ["week", "w", "Weekly", data?.weekly ?? data?.per1Week, "week"],
    ["month", "m", "Monthly", data?.monthly ?? data?.per1Month, "month"],
  ]) {
    if (!field || typeof field !== "object") continue;
    const limit = Number(field.limit ?? field.total);
    const used = Number(field.used);
    const pct =
      typeof field.usedPercent === "number"
        ? field.usedPercent
        : typeof field.percentRemaining === "number"
          ? 100 - field.percentRemaining
          : Number.isFinite(limit) && limit > 0 && Number.isFinite(used)
            ? (used / limit) * 100
            : undefined;
    if (pct === undefined || !Number.isFinite(pct)) continue;
    metrics.push({
      key,
      label,
      title,
      kind: "quota",
      used: Math.round(clamp(pct)),
      reset: parseTimestamp(field.resetTimeIso ?? field.resetTime ?? field.resetsAt),
      window: win,
    });
  }
  return metrics;
}

module.exports = {
  id: "qwen",
  label: "Qwen / Alibaba",
  shortLabel: "Qwen",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return ALL_IDS.includes(p) || p.includes("alibaba") || p.includes("qwen");
  },

  isConfigured(creds, env) {
    return (
      hasAnyCredential(creds, ALL_IDS, ["DASHSCOPE_API_KEY"], env) ||
      Boolean(env?.BAILIAN_ACCESS_KEY_ID && env?.BAILIAN_ACCESS_KEY_SECRET)
    );
  },

  async fetch({ cliRunner }) {
    const run = cliRunner || runBlCli;
    for (const args of [
      ["usage", "coding-plan", "--output", "json"],
      ["usage", "token-plan", "--output", "json"],
    ]) {
      const res = await run(args);
      if (res.ok && res.json) {
        const metrics = parseCodingPlan(res.json);
        if (metrics.length > 0) return { metrics };
      }
    }
    return {
      status: "status",
      metrics: [
        {
          key: "status",
          label: "Qwen",
          title: "Qwen / Alibaba",
          kind: "status",
          text: "Install `bl` CLI for quota",
        },
      ],
    };
  },
};

"use strict";

const { pickOAuth, hasAnyCredential } = require("../credentials");
const { clamp, parseTimestamp } = require("../format");

const GEMINI_URL = "https://cloudcode-pa.googleapis.com/v1internal:retrieveUserQuota";
const AGY_URL = "https://daily-cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary";

const GEMINI_IDS = ["google-gemini-cli", "gemini-cli", "opencode-gemini-auth", "gemini", "google"];
const AGY_IDS = ["google-agy", "opencode-agy-auth", "google-agy-auth"];
const ALL_IDS = [...GEMINI_IDS, ...AGY_IDS];

function resolveProjectId(entry, env = typeof process !== "undefined" && process.env ? process.env : {}) {
  const v = entry?.value || {};
  const meta = v.metadata || {};
  const [, packedProject, packedManaged] = String(v.refresh || "").split("|");
  for (const cand of [
    meta.managedProjectId,
    meta.quotaProjectId,
    packedManaged,
    meta.projectId,
    meta.projectID,
    packedProject,
    env?.OPENCODE_GEMINI_PROJECT_ID,
    env?.OPENCODE_AGY_PROJECT_ID,
    env?.GOOGLE_CLOUD_PROJECT,
    env?.GOOGLE_CLOUD_PROJECT_ID,
  ]) {
    if (typeof cand === "string" && cand.trim()) return cand.trim();
  }
  return undefined;
}

function parseGeminiBuckets(buckets) {
  if (!Array.isArray(buckets)) return [];
  const tiers = new Map();
  for (const b of buckets) {
    const modelId = String(b?.modelId || "").toLowerCase();
    const frac = b?.remainingFraction;
    if (!modelId || typeof frac !== "number" || !Number.isFinite(frac)) continue;
    const tier = modelId.includes("flash-lite")
      ? ["flash_lite", "Lite", "Gemini Flash Lite"]
      : modelId.includes("pro")
        ? ["pro", "Pro", "Gemini Pro"]
        : modelId.includes("flash")
          ? ["flash", "Flash", "Gemini Flash"]
          : [modelId, modelId.slice(0, 6), modelId];
    const used = clamp((1 - frac) * 100);
    const prev = tiers.get(tier[0]);
    if (!prev || used > prev.used) {
      tiers.set(tier[0], {
        key: tier[0],
        label: tier[1],
        title: tier[2],
        kind: "quota",
        used: Math.round(used),
        reset: parseTimestamp(b.resetTime),
        window: "day",
      });
    }
  }
  const out = [];
  tiers.forEach((v) => {
    if (out.length < 3) out.push(v);
  });
  return out;
}

function parseAgyBuckets(body) {
  const rawList = [];
  if (Array.isArray(body?.groups)) {
    for (const g of body.groups) {
      if (Array.isArray(g?.buckets)) rawList.push(...g.buckets);
    }
  }
  if (Array.isArray(body?.buckets)) rawList.push(...body.buckets);

  const byWin = new Map();
  for (const b of rawList) {
    if (b?.disabled) continue;
    const winRaw = String(b?.window || "").toUpperCase();
    const frac = b?.remainingFraction;
    if (typeof frac !== "number" || !Number.isFinite(frac)) continue;
    const spec =
      winRaw === "FIVE_HOUR" || winRaw === "5H"
        ? { key: "five_hour", label: "5h", title: "5-hour", win: "five_hour" }
        : winRaw === "WEEKLY"
          ? { key: "week", label: "w", title: "Weekly", win: "week" }
          : null;
    if (!spec) continue;
    const used = Math.round(clamp((1 - frac) * 100));
    const prev = byWin.get(spec.key);
    if (!prev || used > prev.used) {
      byWin.set(spec.key, {
        key: spec.key,
        label: spec.label,
        title: spec.title,
        kind: "quota",
        used,
        reset: parseTimestamp(b.resetTime),
        window: spec.win,
      });
    }
  }
  const out = [];
  byWin.forEach((v) => out.push(v));
  return out;
}

module.exports = {
  id: "google",
  label: "Google Gemini",
  shortLabel: "Gem",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return ALL_IDS.includes(p) || p.includes("gemini");
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, ALL_IDS, [], env);
  },

  async fetch({ creds, env, requestJson }) {
    const agy = pickOAuth(creds, AGY_IDS);
    if (agy) {
      const project = resolveProjectId(agy, env);
      const res = await requestJson(AGY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${agy.value.access}`,
          "User-Agent": "antigravity/cli/1.5.8",
        },
        body: JSON.stringify(project ? { project } : {}),
        secrets: [agy.value.access],
      });
      if (!res.ok) throw new Error(res.error);
      const metrics = parseAgyBuckets(res.json);
      if (metrics.length > 0) return { metrics };
    }

    const gemini = pickOAuth(creds, GEMINI_IDS);
    if (!gemini) return { metrics: [] };
    const project = resolveProjectId(gemini, env);
    if (!project) {
      return {
        status: "status",
        metrics: [
          {
            key: "status",
            label: "Gem",
            title: "Google Gemini",
            kind: "status",
            text: "Missing projectId",
          },
        ],
      };
    }

    const res = await requestJson(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${gemini.value.access}`,
        "User-Agent": "GeminiCLI/opencode-fuel",
      },
      body: JSON.stringify({ project }),
      secrets: [gemini.value.access],
    });
    if (!res.ok) throw new Error(res.error);
    return { metrics: parseGeminiBuckets(res.json?.buckets) };
  },
};

"use strict";

const { readCredentials } = require("../credentials");

const PROVIDERS = [
  require("./opencode-go"),
  require("./openai"),
  require("./anthropic"),
  require("./google"),
  require("./google-ai-plan"),
  require("./deepseek"),
  require("./openrouter"),
  require("./kimi"),
  require("./zai"),
  require("./qwen"),
  require("./minimax"),
  require("./copilot"),
  require("./xai"),
  require("./ollama"),
  require("./opencode-zen"),
];

const BY_ID = new Map(PROVIDERS.map((p) => [p.id, p]));

function getProviderById(id) {
  return BY_ID.get(id);
}

function matchProviderForModel(providerId, modelId) {
  if (!providerId) return undefined;
  return PROVIDERS.find((p) => p.matchesModel(providerId, modelId));
}

function getDefaultEnv() {
  return typeof process !== "undefined" && process.env ? process.env : {};
}

/**
 * Fetches all enabled & configured providers in parallel, isolating errors and
 * preserving previous metrics on transient failures.
 */
async function fetchAllProviders({
  ctx,
  config,
  requestJson,
  creds: providedCreds,
  lastById = new Map(),
  env = getDefaultEnv(),
  now = Date.now(),
  cliRunner,
}) {
  const creds = Array.isArray(providedCreds)
    ? providedCreds
    : await readCredentials(ctx, requestJson);
  const disabled = new Set(config?.providers?.disabled || []);
  const pinned = config?.providers?.active;

  const targets = PROVIDERS.filter((p) => {
    if (disabled.has(p.id)) return false;
    if (pinned && pinned !== "auto" && pinned === p.id) return true;
    return p.isConfigured(creds, env);
  });

  const settled = await Promise.allSettled(
    targets.map(async (provider) => {
      try {
        const res = await provider.fetch({
          creds,
          env,
          requestJson,
          now,
          cliRunner,
          log: (lvl, msg, data) => ctx.log?.write?.(lvl, msg, data),
        });
        const metrics = Array.isArray(res?.metrics) ? res.metrics : [];
        const status = res?.status || "ok";
        const state = {
          id: provider.id,
          label: provider.label,
          shortLabel: provider.shortLabel,
          status,
          metrics,
          updatedAt: now,
        };
        if (metrics.length > 0) lastById.set(provider.id, state);
        return state;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        ctx.log?.write?.("warn", `opencode-fuel: ${provider.id} failed`, { error: msg });
        const prev = lastById.get(provider.id);
        return {
          id: provider.id,
          label: provider.label,
          shortLabel: provider.shortLabel,
          status: "error",
          metrics: prev ? prev.metrics : [],
          error: msg,
          updatedAt: prev ? prev.updatedAt : now,
        };
      }
    }),
  );

  const providers = settled
    .filter((r) => r.status === "fulfilled")
    .map((r) => r.value)
    .filter((p) => p.metrics.length > 0 || p.status === "error");

  return { providers, updatedAt: now };
}

module.exports = {
  PROVIDERS,
  getProviderById,
  matchProviderForModel,
  fetchAllProviders,
};

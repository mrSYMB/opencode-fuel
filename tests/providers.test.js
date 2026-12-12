"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { redact } = require("../src/http");
const { fetchAllProviders, getProviderById, matchProviderForModel } = require("../src/providers");
const anthropic = require("../src/providers/anthropic");

function mockReq(handler) {
  return async (url, opts) => handler(url, opts || {});
}

test("redact strips tokens and secrets", () => {
  const s = "Bearer sk-1234567890abcdef failed for secret_tok_99";
  const out = redact(s, ["secret_tok_99"]);
  assert.ok(!out.includes("sk-1234567890abcdef"));
  assert.ok(!out.includes("secret_tok_99"));
});

test("opencode-go falls back from 404 console oauth to API key usage", async () => {
  const p = getProviderById("opencode-go");
  const creds = [
    { integrationID: "opencode", value: { type: "oauth", access: "tok_console", metadata: { server: "https://opencode.ai/console/" } } },
    { integrationID: "opencode-go", active: true, value: { type: "key", key: "sk-go-123" } },
  ];
  const res = await p.fetch({
    creds,
    env: {},
    requestJson: mockReq((url) => {
      if (url === "https://opencode.ai/console/api/go/status") {
        return { ok: false, status: 404, error: "HTTP 404" };
      }
      if (url === "https://opencode.ai/zen/go/v1/usage") {
        return {
          ok: true,
          status: 200,
          json: {
            usage: {
              rolling: { percent: 12, resetsAt: "2026-12-12T05:00:00.000Z" },
              weekly: { percent: 34 },
              monthly: { percent: 5 },
            },
          },
        };
      }
      throw new Error("unexpected url " + url);
    }),
  });
  assert.equal(res.metrics.length, 3);
  assert.deepEqual(res.metrics.map((m) => [m.key, m.used]), [
    ["five_hour", 12],
    ["week", 34],
    ["month", 5],
  ]);
});

test("opencode-go handles 403 no subscription gracefully", async () => {
  const p = getProviderById("opencode-go");
  const res = await p.fetch({
    creds: [{ integrationID: "opencode-go", value: { type: "key", key: "sk-go" } }],
    env: {},
    requestJson: mockReq(() => ({ ok: false, status: 403, error: "HTTP 403" })),
  });
  assert.equal(res.status, "status");
  assert.equal(res.metrics[0].text, "No subscription");
});

test("openai parses JWT accountId, rate limits and API key status", async () => {
  const p = getProviderById("openai");
  const payload = Buffer.from(JSON.stringify({ "https://api.openai.com/auth": { chatgpt_account_id: "acct_42" } })).toString("base64url");
  const jwt = `hdr.${payload}.sig`;
  let seenAccountId = "";

  const res = await p.fetch({
    creds: [{ integrationID: "openai", value: { type: "oauth", access: jwt } }],
    requestJson: mockReq((_url, opts) => {
      seenAccountId = opts.headers["ChatGPT-Account-Id"];
      return {
        ok: true,
        status: 200,
        json: {
          rate_limit: {
            primary_window: { limit_window_seconds: 18000, used_percent: 25, reset_after_seconds: 600 },
            secondary_window: { limit_window_seconds: 604800, used_percent: 60, reset_at: 1700000000 },
          },
          credits: { has_credits: true, balance: "14.5" },
        },
      };
    }),
    now: 1_000_000,
  });
  assert.equal(seenAccountId, "acct_42");
  assert.equal(res.metrics[0].used, 25);
  assert.equal(res.metrics[1].used, 60);
  assert.equal(res.metrics[2].text, "14.5 cr");

  const keyOnly = await p.fetch({
    creds: [{ integrationID: "openai", value: { type: "api", key: "sk-oai" } }],
    requestJson: mockReq(() => ({ ok: true, json: {} })),
  });
  assert.equal(keyOnly.status, "status");
});

test("anthropic parses windows and enforces 429 cooldown", async () => {
  anthropic.resetCooldowns();
  let calls = 0;
  const creds = [{ integrationID: "anthropic", value: { type: "oauth", access: "ant_tok" } }];
  await assert.rejects(
    () =>
      anthropic.fetch({
        creds,
        now: 10_000,
        requestJson: mockReq(() => {
          calls++;
          return { ok: false, status: 429, retryAfter: "60", error: "HTTP 429" };
        }),
      }),
    /HTTP 429/,
  );
  await assert.rejects(
    () =>
      anthropic.fetch({
        creds,
        now: 15_000,
        requestJson: mockReq(() => {
          calls++;
          return { ok: true, json: {} };
        }),
      }),
    /rate-limited/,
  );
  assert.equal(calls, 1);

  anthropic.resetCooldowns();
  const okRes = await anthropic.fetch({
    creds,
    requestJson: mockReq(() => ({
      ok: true,
      json: { five_hour: { utilization: 40 }, seven_day: { used_percent: 70 } },
    })),
  });
  assert.equal(okRes.metrics[0].used, 40);
  assert.equal(okRes.metrics[1].used, 70);
});

test("google supports Gemini CLI and AGY", async () => {
  const p = getProviderById("google");
  const gemRes = await p.fetch({
    creds: [{ integrationID: "google-gemini-cli", value: { type: "oauth", access: "g_tok", metadata: { projectId: "proj-1" } } }],
    env: {},
    requestJson: mockReq(() => ({
      ok: true,
      json: {
        buckets: [
          { modelId: "gemini-2.5-pro", remainingFraction: 0.25 },
          { modelId: "gemini-2.5-flash", remainingFraction: 0.8 },
        ],
      },
    })),
  });
  assert.equal(gemRes.metrics[0].used, 75);
  assert.equal(gemRes.metrics[1].used, 20);

  const agyRes = await p.fetch({
    creds: [{ integrationID: "google-agy", value: { type: "oauth", access: "a_tok" } }],
    env: {},
    requestJson: mockReq(() => ({
      ok: true,
      json: { groups: [{ buckets: [{ window: "FIVE_HOUR", remainingFraction: 0.4 }] }] },
    })),
  });
  assert.equal(agyRes.metrics[0].used, 60);
});

test("deepseek, openrouter, kimi, zai, minimax, copilot, xai, ollama, opencode-zen, qwen parse payloads", async () => {
  const ds = await getProviderById("deepseek").fetch({
    creds: [{ integrationID: "deepseek", value: { type: "key", key: "ds_k" } }],
    env: {},
    requestJson: mockReq(() => ({ ok: true, json: { balance_infos: [{ currency: "USD", total_balance: "4.20" }] } })),
  });
  assert.equal(ds.metrics[0].text, "$4.20");

  const or = await getProviderById("openrouter").fetch({
    creds: [{ integrationID: "openrouter", value: { type: "key", key: "or_k" } }],
    env: {},
    requestJson: mockReq(() => ({ ok: true, json: { data: { limit: 100, limit_remaining: 25, usage: 75 } } })),
  });
  assert.equal(or.metrics[0].used, 75);

  const kimi = await getProviderById("kimi").fetch({
    creds: [{ integrationID: "kimi-code-plan-global", value: { type: "key", key: "km_k" } }],
    env: {},
    requestJson: mockReq(() => ({ ok: true, json: { usage: { limit: 100, used: 30 }, limits: [{ window: { duration: 5, timeUnit: "HOUR" }, detail: { limit: 50, used: 10 } }] } })),
  });
  assert.equal(kimi.metrics[0].used, 30);
  assert.equal(kimi.metrics[1].used, 20);

  let zaiAuthHeader = "";
  const zai = await getProviderById("zai").fetch({
    creds: [{ integrationID: "zai", value: { type: "key", key: "zai_raw" } }],
    env: {},
    requestJson: mockReq((_u, o) => {
      zaiAuthHeader = o.headers.Authorization;
      return { ok: true, json: { success: true, data: { limits: [{ type: "TOKENS_LIMIT", unit: 3, percentage: 18, nextResetTime: 1700000000000 }] } } };
    }),
  });
  assert.equal(zaiAuthHeader, "zai_raw");
  assert.equal(zai.metrics[0].used, 18);

  const mmIntl = await getProviderById("minimax").fetch({
    creds: [{ integrationID: "minimax", value: { type: "key", key: "mm_k" } }],
    env: {},
    requestJson: mockReq(() => ({
      ok: true,
      json: { model_remains: [{ model_name: "minimax-m*", current_interval_total_count: 100, current_interval_usage_count: 80, remains_time: 1000 }] },
    })),
  });
  assert.equal(mmIntl.metrics[0].used, 20);

  const mmCn = await getProviderById("minimax").fetch({
    creds: [{ integrationID: "minimax-cn", value: { type: "key", key: "mm_cn" } }],
    env: {},
    requestJson: mockReq(() => ({
      ok: true,
      json: { model_remains: [{ model_name: "minimax-m*", current_interval_total_count: 100, current_interval_usage_count: 80, remains_time: 1000 }] },
    })),
  });
  assert.equal(mmCn.metrics[0].used, 80);

  const cop = await getProviderById("copilot").fetch({
    creds: [{ integrationID: "github-copilot", value: { type: "oauth", access: "ghu_1" } }],
    requestJson: mockReq(() => ({
      ok: true,
      json: { quota_snapshots: { premium_interactions: { percent_remaining: 65 } } },
    })),
  });
  assert.equal(cop.metrics[0].used, 35);

  const xai = await getProviderById("xai").fetch({
    creds: [{ integrationID: "xai", value: { type: "oauth", access: "xai_1" } }],
    requestJson: mockReq(() => ({
      ok: true,
      json: { config: { creditUsagePercent: 42, currentPeriod: { type: "WEEKLY" } } },
    })),
  });
  assert.equal(xai.metrics[0].used, 42);

  const oll = await getProviderById("ollama").fetch({
    creds: [{ integrationID: "ollama-cloud", value: { type: "key", key: "ol_1" } }],
    env: {},
    requestJson: mockReq(() => ({
      ok: true,
      json: { included: { session: { remaining_percent: 70 }, weekly: { remaining_percent: 90 } } },
    })),
  });
  assert.equal(oll.metrics[0].used, 30);
  assert.equal(oll.metrics[1].used, 10);

  const zen = await getProviderById("opencode-zen").fetch({
    creds: [{ integrationID: "opencode", value: { type: "oauth", access: "z_tok" } }],
    requestJson: mockReq(() => ({ ok: true, json: { balanceMicroCents: 500_000_000 } })),
  });
  assert.equal(zen.metrics[0].text, "$5");

  const qwenMissing = await getProviderById("qwen").fetch({
    cliRunner: async () => ({ ok: false }),
  });
  assert.equal(qwenMissing.status, "status");
});

test("fetchAllProviders isolates errors and preserves stale metrics", async () => {
  const ctx = {
    serverEndpoints: { get: () => ({ url: "http://127.0.0.1:9999", headers: {} }) },
    log: { write() {} },
  };
  const lastById = new Map();
  const cfg = { providers: { active: "auto", disabled: [] } };

  const first = await fetchAllProviders({
    ctx,
    config: cfg,
    lastById,
    env: {},
    requestJson: mockReq((url) => {
      if (url.endsWith("/api/credential")) {
        return {
          ok: true,
          json: {
            data: [
              { integrationID: "opencode-go", value: { type: "key", key: "k1" } },
              { integrationID: "deepseek", value: { type: "key", key: "k2" } },
            ],
          },
        };
      }
      if (url.includes("opencode.ai")) return { ok: true, json: { usage: { rolling: { percent: 15 } } } };
      if (url.includes("deepseek")) return { ok: true, json: { balance_infos: [{ currency: "USD", total_balance: "9.00" }] } };
      return { ok: false, error: "unexpected" };
    }),
  });
  assert.equal(first.providers.length, 2);

  // Now opencode-go fails while deepseek succeeds; previous opencode-go metrics must be preserved!
  const second = await fetchAllProviders({
    ctx,
    config: cfg,
    lastById,
    env: {},
    requestJson: mockReq((url) => {
      if (url.endsWith("/api/credential")) {
        return {
          ok: true,
          json: {
            data: [
              { integrationID: "opencode-go", value: { type: "key", key: "k1" } },
              { integrationID: "deepseek", value: { type: "key", key: "k2" } },
            ],
          },
        };
      }
      if (url.includes("opencode.ai")) return { ok: false, error: "TimeoutError" };
      if (url.includes("deepseek")) return { ok: true, json: { balance_infos: [{ currency: "USD", total_balance: "8.50" }] } };
      return { ok: false, error: "unexpected" };
    }),
  });
  const go = second.providers.find((p) => p.id === "opencode-go");
  assert.equal(go.status, "error");
  assert.equal(go.metrics[0].used, 15);
  assert.equal(matchProviderForModel("opencode-go")?.id, "opencode-go");
});

test("google-ai-plan detects active and expired OAuth cleanly and stays distinct from google", async () => {
  const ultra = getProviderById("google-ai-plan");
  const google = getProviderById("google");
  assert.ok(ultra);
  assert.equal(matchProviderForModel("google-ai-plan")?.id, "google-ai-plan");
  assert.equal(google.isConfigured([{ integrationID: "google-ai-plan", value: { type: "oauth", access: "u_tok" } }], {}), false);
  assert.equal(ultra.isConfigured([{ integrationID: "google-ai-plan", value: { type: "oauth", access: "u_tok" } }], {}), true);

  const now = 1_700_000_000_000;
  const active = await ultra.fetch({
    creds: [{
      integrationID: "google-ai-plan",
      value: { type: "oauth", access: "u_tok", expires: now + 3600_000, metadata: { email: "me@gmail.com" } },
    }],
    now,
  });
  assert.equal(active.status, "status");
  assert.equal(active.metrics[0].text, "Active");
  assert.ok(active.metrics[0].detail.includes("me@gmail.com"));

  const refreshed = await ultra.fetch({
    creds: [{
      integrationID: "google-ai-plan",
      value: { type: "oauth", access: "u_tok", refresh: "g_refresh", expires: now - 1000 },
    }],
    now,
  });
  assert.equal(refreshed.status, "status");
  assert.equal(refreshed.metrics[0].text, "Active");

  const expired = await ultra.fetch({
    creds: [{
      integrationID: "google-ai-plan",
      value: { type: "oauth", access: "u_tok", expires: now - 1000 },
    }],
    now,
  });
  assert.equal(expired.status, "status");
  assert.equal(expired.metrics[0].text, "Token expired");
});

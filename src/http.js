"use strict";

function redact(text, secrets = []) {
  let out = String(text ?? "");
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  out = out.replace(/Bearer\s+[A-Za-z0-9._~+/=-]{6,}/gi, "Bearer [REDACTED]");
  out = out.replace(/\bsk-[A-Za-z0-9_-]{8,}/g, "sk-[REDACTED]");
  return out;
}

async function doFetch(url, init) {
  if (typeof globalThis.fetch === "function") {
    return await globalThis.fetch(url, init);
  }
  const { net } = require("electron");
  return await net.fetch(url, init);
}

/**
 * Performs an HTTP JSON request with timeout and automatic secret redaction.
 * @param {string} url
 * @param {{ method?: string, headers?: Record<string, string>, body?: string, timeoutMs?: number, secrets?: string[] }} [opts]
 */
async function requestJson(url, opts = {}) {
  const { method = "GET", headers = {}, body, timeoutMs = 8000, secrets = [] } = opts;
  try {
    const response = await doFetch(url, {
      method,
      headers,
      ...(body !== undefined ? { body } : {}),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const retryAfter = response.headers?.get?.("retry-after") ?? undefined;
    const text = await response.text();

    if (!response.ok) {
      const snippet = redact(text.replace(/\s+/g, " ").trim().slice(0, 140), secrets);
      return {
        ok: false,
        status: response.status,
        retryAfter,
        error: snippet ? `HTTP ${response.status}: ${snippet}` : `HTTP ${response.status}`,
      };
    }

    try {
      const json = text ? JSON.parse(text) : {};
      return { ok: true, status: response.status, json, headers: response.headers };
    } catch {
      return { ok: false, status: response.status, error: "Invalid JSON response" };
    }
  } catch (err) {
    const msg = redact(err instanceof Error ? `${err.name}: ${err.message}` : String(err), secrets);
    return { ok: false, error: msg };
  }
}

module.exports = { redact, requestJson };

"use strict";

/**
 * Reads credential entries from OpenCode Desktop's sidecar server (main process only).
 */
async function readCredentials(ctx, requestJsonFn) {
  const sidecar = ctx.serverEndpoints.get("sidecar");
  if (!sidecar) throw new Error("sidecar not ready");

  if (requestJsonFn) {
    const res = await requestJsonFn(`${sidecar.url}/api/credential`, {
      headers: sidecar.headers,
      timeoutMs: 6000,
    });
    if (!res.ok) throw new Error(`credential list: ${res.error}`);
    const body = res.json;
    return Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
  }

  const doFetch =
    typeof globalThis.fetch === "function" ? globalThis.fetch : require("electron").net.fetch;
  const response = await doFetch(`${sidecar.url}/api/credential`, {
    headers: sidecar.headers,
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`credential list ${response.status}`);
  const body = await response.json();
  return Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
}

function getIntegrationId(item) {
  return typeof item?.integrationID === "string"
    ? item.integrationID
    : typeof item?.integrationId === "string"
      ? item.integrationId
      : "";
}

/**
 * Picks the best OAuth entry matching `integrationIds` in priority order.
 */
function pickOAuth(list, integrationIds, opts = {}) {
  const filter = opts.filter;
  for (const id of integrationIds) {
    const candidates = list.filter((item) => {
      if (getIntegrationId(item) !== id) return false;
      const v = item?.value;
      if (!v || v.type !== "oauth" || typeof v.access !== "string" || !v.access.trim()) return false;
      if (filter && !filter(item)) return false;
      return true;
    });
    if (candidates.length > 0) {
      return candidates.find((c) => c.active !== false) ?? candidates[0];
    }
  }
  return undefined;
}

/**
 * Picks the best API-key entry matching `integrationIds`, falling back to env vars.
 */
function pickKey(list, integrationIds, envVars = [], env = process.env) {
  for (const id of integrationIds) {
    const candidates = list.filter((item) => {
      if (getIntegrationId(item) !== id) return false;
      const v = item?.value;
      return Boolean(v && (v.type === "key" || v.type === "api") && typeof v.key === "string" && v.key.trim());
    });
    if (candidates.length > 0) {
      const chosen = candidates.find((c) => c.active !== false) ?? candidates[0];
      return {
        key: chosen.value.key.trim(),
        integrationID: getIntegrationId(chosen),
        source: "credential",
      };
    }
  }
  if (env) {
    for (const name of envVars) {
      const val = env[name];
      if (typeof val === "string" && val.trim()) {
        return { key: val.trim(), integrationID: integrationIds[0] || "", source: `env:${name}` };
      }
    }
  }
  return undefined;
}

/**
 * Fast check whether any credential (OAuth, key, or env var) is present.
 */
function hasAnyCredential(list, integrationIds, envVars = [], env = process.env) {
  const idSet = new Set(integrationIds);
  for (const item of list) {
    if (!idSet.has(getIntegrationId(item))) continue;
    const v = item?.value;
    if (!v) continue;
    if (v.type === "oauth" && typeof v.access === "string" && v.access.trim()) return true;
    if ((v.type === "key" || v.type === "api") && typeof v.key === "string" && v.key.trim()) return true;
  }
  if (env) {
    for (const name of envVars) {
      if (typeof env[name] === "string" && env[name].trim()) return true;
    }
  }
  return false;
}

function parseJwtPayload(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json =
      typeof Buffer !== "undefined"
        ? Buffer.from(b64, "base64").toString("utf8")
        : atob(b64);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

module.exports = {
  readCredentials,
  getIntegrationId,
  pickOAuth,
  pickKey,
  hasAnyCredential,
  parseJwtPayload,
};

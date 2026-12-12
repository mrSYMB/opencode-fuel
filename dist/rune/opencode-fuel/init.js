// opencode-fuel v1.2.0 — OpenCode (Rune) Psychoscript bundle
// Built from src/ with zero external dependencies.
"use strict";
const __modules = {
  "src/config.js": function(module, exports, __req, require) {
"use strict";

const DEFAULT_CONFIG = {
  version: 1,
  display: {
    mode: "used",
    style: "rings",
    size: "md",
    strokeWidth: 1.8,
    placement: "auto",
    resetFormat: "relative",
    language: "auto",
    windows: ["five_hour", "week", "month", "day"],
    hideWhenEmpty: false,
  },
  colors: {
    useTheme: true,
    good: "#6bd586",
    warning: "#f2cf76",
    danger: "#f17471",
    warningAt: 50,
    dangerAt: 80,
  },
  providers: {
    active: "auto",
    disabled: [],
    refreshSeconds: 30,
  },
};

const VALID_MODES = new Set(["used", "remaining"]);
const VALID_STYLES = new Set(["rings", "bars", "text"]);
const VALID_SIZES = new Set(["sm", "md", "lg"]);
const VALID_PLACEMENTS = new Set(["auto", "header", "bottom", "composer", "pill", "titlebar", "both"]);
const VALID_RESET_FORMATS = new Set(["relative", "datetime"]);
const VALID_LANGUAGES = new Set(["auto", "ru", "en"]);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;

function uniqueStrings(list) {
  const seen = Object.create(null);
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (typeof raw !== "string") continue;
    const val = raw.trim();
    if (!val || seen[val]) continue;
    seen[val] = true;
    out.push(val);
  }
  return out;
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function clampNumber(value, min, max, fallback) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function pickEnum(value, allowed, fallback) {
  return typeof value === "string" && allowed.has(value) ? value : fallback;
}

function pickHex(value, fallback) {
  return typeof value === "string" && HEX_COLOR_RE.test(value.trim()) ? value.trim() : fallback;
}

/**
 * Strips // and /* *\/ comments (preserving strings) and trailing commas.
 * @param {string} raw
 * @returns {string}
 */
function stripJsonc(raw) {
  if (typeof raw !== "string") return "";
  const stripped = raw.replace(/"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g, (match) =>
    match.startsWith('"') ? match : "",
  );
  return stripped.replace(/,(\s*[}\]])/g, "$1");
}

function cloneDefaults() {
  return {
    version: 1,
    display: { ...DEFAULT_CONFIG.display, windows: [...DEFAULT_CONFIG.display.windows] },
    colors: { ...DEFAULT_CONFIG.colors },
    providers: { ...DEFAULT_CONFIG.providers, disabled: [] },
  };
}

/**
 * Normalizes and validates a raw config object against DEFAULT_CONFIG.
 * @param {unknown} raw
 */
function normalizeConfig(raw) {
  const out = cloneDefaults();
  if (!isPlainObject(raw)) return out;

  const d = isPlainObject(raw.display) ? raw.display : {};
  out.display.mode = pickEnum(d.mode, VALID_MODES, out.display.mode);
  out.display.style = pickEnum(d.style, VALID_STYLES, out.display.style);
  out.display.size = pickEnum(d.size, VALID_SIZES, out.display.size);
  out.display.strokeWidth =
    Math.round(clampNumber(d.strokeWidth, 1.2, 3.0, out.display.strokeWidth) * 10) / 10;
  out.display.placement = pickEnum(d.placement, VALID_PLACEMENTS, out.display.placement);
  out.display.resetFormat = pickEnum(d.resetFormat, VALID_RESET_FORMATS, out.display.resetFormat);
  out.display.language = pickEnum(d.language, VALID_LANGUAGES, out.display.language);
  out.display.hideWhenEmpty =
    typeof d.hideWhenEmpty === "boolean" ? d.hideWhenEmpty : out.display.hideWhenEmpty;

  if (Array.isArray(d.windows)) {
    const cleaned = uniqueStrings(d.windows);
    if (cleaned.length > 0) {
      out.display.windows = cleaned;
    }
  }

  const c = isPlainObject(raw.colors) ? raw.colors : {};
  out.colors.useTheme = typeof c.useTheme === "boolean" ? c.useTheme : out.colors.useTheme;
  out.colors.good = pickHex(c.good, out.colors.good);
  out.colors.warning = pickHex(c.warning, out.colors.warning);
  out.colors.danger = pickHex(c.danger, out.colors.danger);
  const warningAt = Math.round(clampNumber(c.warningAt, 1, 98, out.colors.warningAt));
  const dangerAt = Math.round(clampNumber(c.dangerAt, warningAt + 1, 100, out.colors.dangerAt));
  out.colors.warningAt = warningAt;
  out.colors.dangerAt = Math.max(warningAt + 1, dangerAt);

  const p = isPlainObject(raw.providers) ? raw.providers : {};
  out.providers.active =
    typeof p.active === "string" && p.active.trim() ? p.active.trim() : out.providers.active;
  if (Array.isArray(p.disabled)) {
    out.providers.disabled = uniqueStrings(p.disabled);
  }
  out.providers.refreshSeconds = Math.round(
    clampNumber(p.refreshSeconds, 15, 600, out.providers.refreshSeconds),
  );

  return out;
}

function deepMerge(base, patch) {
  if (!isPlainObject(patch)) return base;
  const out = { ...base };
  for (const [key, val] of Object.entries(patch)) {
    if (isPlainObject(val) && isPlainObject(base[key])) {
      out[key] = deepMerge(base[key], val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

/**
 * Resolves the config file path lazily (main process only).
 * @param {string} [overridePath]
 * @returns {string}
 */
function getConfigPath(overridePath) {
  if (overridePath) return overridePath;
  const os = require("node:os");
  const path = require("node:path");
  const base =
    process.platform !== "win32" && process.env.XDG_CONFIG_HOME
      ? process.env.XDG_CONFIG_HOME
      : path.join(os.homedir(), ".config");
  return path.join(base, "opencode", "opencode-fuel.json");
}

/**
 * Loads and normalizes config from disk (main process only).
 * @param {string} [overridePath]
 */
function loadConfig(overridePath) {
  const fs = require("node:fs");
  const filePath = getConfigPath(overridePath);
  try {
    if (!fs.existsSync(filePath)) return cloneDefaults();
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(stripJsonc(raw));
    return normalizeConfig(parsed);
  } catch {
    return cloneDefaults();
  }
}

/**
 * Merges, normalizes, and persists config to disk (main process only).
 * @param {unknown} partialOrFull
 * @param {string} [overridePath]
 */
function saveConfig(partialOrFull, overridePath) {
  const fs = require("node:fs");
  const path = require("node:path");
  const filePath = getConfigPath(overridePath);
  const current = loadConfig(filePath);
  const merged = isPlainObject(partialOrFull) ? deepMerge(current, partialOrFull) : current;
  const normalized = normalizeConfig(merged);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
  return normalized;
}

module.exports = {
  DEFAULT_CONFIG,
  stripJsonc,
  normalizeConfig,
  cloneDefaults,
  getConfigPath,
  loadConfig,
  saveConfig,
};

  },
  "src/format.js": function(module, exports, __req, require) {
"use strict";

function clamp(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function roundPercent(n) {
  return Math.round(clamp(n));
}

/**
 * Evaluates severity strictly from % used so 85% used = "danger" in both used & remaining modes.
 * @param {number} usedPercent
 * @param {{ warningAt?: number, dangerAt?: number }} [colors]
 * @returns {"good" | "warning" | "danger"}
 */
function severity(usedPercent, colors) {
  const used = clamp(usedPercent);
  const warningAt = colors?.warningAt ?? 50;
  const dangerAt = colors?.dangerAt ?? 80;
  if (used >= dangerAt) return "danger";
  if (used >= warningAt) return "warning";
  return "good";
}

/**
 * Converts % used into the displayed % according to display.mode ("used" | "remaining").
 * @param {number} usedPercent
 * @param {"used" | "remaining"} mode
 */
function displayPercent(usedPercent, mode) {
  const used = clamp(usedPercent);
  return mode === "remaining" ? clamp(100 - used) : used;
}

function resolveLang(setting, hostLocale) {
  if (setting === "ru" || setting === "en") return setting;
  const candidate =
    (typeof hostLocale === "string" && hostLocale) ||
    (typeof navigator !== "undefined" && navigator.language) ||
    "en";
  return candidate.toLowerCase().startsWith("ru") ? "ru" : "en";
}

const DICT = {
  ru: {
    used: "использовано",
    remaining: "осталось",
    reset: "сброс",
    noData: "нет данных",
    stale: "устаревшие данные",
    refresh: "Обновить",
    refreshing: "Обновление...",
    settings: "Настройки",
    back: "Назад",
    autoModel: "Авто (по модели)",
    inComposer: "В композере",
    shownInComposer: "в композере",
    emptyTitle: "Нет активных провайдеров",
    emptyHint: "Подключите провайдера в OpenCode или проверьте настройки",
    mode: "Проценты",
    modeUsed: "Потрачено",
    modeRemaining: "Осталось",
    style: "Вид",
    styleRings: "Кольца",
    styleBars: "Полосы",
    styleText: "Текст",
    size: "Размер",
    placement: "Позиция",
    placeAuto: "Авто",
    placeBottomAuto: "Под композером — кольца (авто)",
    placeRingsAuto: "Кольца (авто)",
    placeBottom: "Снизу (кольца)",
    placeRingsPill: "Кольца + пилюля",
    placePillAuto: "Над композером (авто)",
    placeHeader: "Шапка сессии",
    placeHeaderAuto: "Шапка сессии (авто)",
    placeHeaderPill: "Шапка + пилюля",
    placeComposer: "Композер",
    placePill: "Пилюля",
    placeTitlebar: "Заголовок",
    placeBoth: "Везде",
    activeProvider: "Отображаемый провайдер",
    openSettings: "Настройки",
    googleUltraHint: "Месячный пул пилота (ai.dev)",
    resetFormat: "Сброс",
    resetRelative: "Через Xч",
    resetDatetime: "Дата",
    language: "Язык",
    windows: "Окна",
    thresholds: "Пороги (% потрачено)",
    refreshSec: "Обновление (сек)",
    providersList: "Провайдеры",
    resetDefaults: "Сбросить",
    useThemeColors: "Цвета темы OpenCode",
    hideWhenEmpty: "Скрывать без данных",
    on: "Вкл",
    off: "Выкл",
    strokeWidth: "Толщина",
    thin: "Тонк.",
    normal: "Норм.",
    bold: "Жирн.",
    colors: "Цвета",
    themeColors: "Тема",
    customColors: "Свои",
    enableAll: "Все",
    onlyDetected: "Найденные",
    justNow: "только что",
    secAgo: "{n}с назад",
    minAgo: "{n}м назад",
  },
  en: {
    used: "used",
    remaining: "left",
    reset: "resets",
    noData: "no data",
    stale: "stale data",
    refresh: "Refresh",
    refreshing: "Refreshing...",
    settings: "Settings",
    back: "Back",
    autoModel: "Auto (follow model)",
    inComposer: "In composer",
    shownInComposer: "in composer",
    emptyTitle: "No active providers",
    emptyHint: "Sign in to a provider in OpenCode or check settings",
    mode: "Percent",
    modeUsed: "Used",
    modeRemaining: "Remaining",
    style: "Style",
    styleRings: "Rings",
    styleBars: "Bars",
    styleText: "Text",
    size: "Size",
    placement: "Placement",
    placeAuto: "Auto",
    placeBottomAuto: "Under composer — rings (auto)",
    placeRingsAuto: "Rings (auto)",
    placeBottom: "Bottom bar (rings)",
    placeRingsPill: "Rings + pill",
    placePillAuto: "Above composer (auto)",
    placeHeader: "Session header",
    placeHeaderAuto: "Session header (auto)",
    placeHeaderPill: "Header + pill",
    placeComposer: "Composer",
    placePill: "Pill",
    placeTitlebar: "Titlebar",
    placeBoth: "Both",
    activeProvider: "Displayed provider",
    openSettings: "Settings",
    googleUltraHint: "Monthly pilot pool (ai.dev)",
    resetFormat: "Reset time",
    resetRelative: "Relative",
    resetDatetime: "Date",
    language: "Language",
    windows: "Windows",
    thresholds: "Thresholds (% used)",
    refreshSec: "Refresh (sec)",
    providersList: "Providers",
    resetDefaults: "Reset",
    useThemeColors: "Use theme colors",
    hideWhenEmpty: "Hide when empty",
    on: "On",
    off: "Off",
    strokeWidth: "Stroke",
    thin: "Thin",
    normal: "Norm",
    bold: "Bold",
    colors: "Colors",
    themeColors: "Theme",
    customColors: "Custom",
    enableAll: "All",
    onlyDetected: "Detected",
    justNow: "just now",
    secAgo: "{n}s ago",
    minAgo: "{n}m ago",
  },
};

function t(lang, key, params) {
  const table = DICT[lang] || DICT.en;
  let str = table[key] ?? DICT.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_RU = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

function formatDateFallback(epochMs, lang) {
  const d = new Date(epochMs);
  const mon = (lang === "ru" ? MONTHS_RU : MONTHS_EN)[d.getMonth()] || "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${mon} ${hh}:${mm}`;
}

const dateFmtCache = new Map();
function getDateFmt(lang) {
  if (typeof Intl === "undefined" || typeof Intl.DateTimeFormat !== "function") {
    return null;
  }
  if (!dateFmtCache.has(lang)) {
    dateFmtCache.set(
      lang,
      new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-US", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
    );
  }
  return dateFmtCache.get(lang);
}

/**
 * Formats a reset timestamp (epoch ms) as relative duration or localized date.
 */
function formatReset(epochMs, format = "relative", lang = "en", nowMs = Date.now()) {
  if (typeof epochMs !== "number" || !Number.isFinite(epochMs) || epochMs <= 0) return "";
  if (format === "datetime") {
    const fmt = getDateFmt(lang);
    return fmt ? fmt.format(epochMs) : formatDateFallback(epochMs, lang);
  }
  const diffMs = epochMs - nowMs;
  if (diffMs <= 0) return lang === "ru" ? "скоро" : "now";
  const totalMinutes = Math.floor(diffMs / 60_000);
  if (totalMinutes < 1) return lang === "ru" ? "<1м" : "<1m";
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (lang === "ru") {
    if (days > 0) return hours > 0 ? `${days}д ${hours}ч` : `${days}д`;
    if (hours > 0) return mins > 0 ? `${hours}ч ${mins}м` : `${hours}ч`;
    return `${mins}м`;
  }
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  return `${mins}m`;
}

function formatUpdatedAgo(updatedAt, lang = "en", nowMs = Date.now()) {
  if (!updatedAt || !Number.isFinite(updatedAt)) return "";
  const sec = Math.max(0, Math.floor((nowMs - updatedAt) / 1000));
  if (sec < 10) return t(lang, "justNow");
  if (sec < 60) return t(lang, "secAgo", { n: sec });
  return t(lang, "minAgo", { n: Math.floor(sec / 60) });
}

function formatCurrency(amount, currency = "USD") {
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (typeof num !== "number" || !Number.isFinite(num)) return "";
  const code = String(currency || "USD").toUpperCase();
  const sym = code === "CNY" || code === "RMB" ? "¥" : code === "EUR" ? "€" : "$";
  const fixed = Math.abs(num) >= 100 ? num.toFixed(0) : num.toFixed(2).replace(/\.00$/, "");
  return `${sym}${fixed}`;
}

function parseTimestamp(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value > 1e12 ? value : value * 1000;
  }
  if (typeof value === "string" && value.trim()) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : undefined;
  }
  return undefined;
}

module.exports = {
  clamp,
  roundPercent,
  severity,
  displayPercent,
  resolveLang,
  t,
  formatReset,
  formatUpdatedAgo,
  formatCurrency,
  parseTimestamp,
};

  },
  "src/http.js": function(module, exports, __req, require) {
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

  },
  "src/credentials.js": function(module, exports, __req, require) {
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

function getDefaultEnv() {
  return typeof process !== "undefined" && process.env ? process.env : {};
}

/**
 * Picks the best API-key entry matching `integrationIds`, falling back to env vars.
 */
function pickKey(list, integrationIds, envVars = [], env = getDefaultEnv()) {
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
function hasAnyCredential(list, integrationIds, envVars = [], env = getDefaultEnv()) {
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

const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeBase64Url(input) {
  const b64 = String(input || "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  let bits = 0;
  let value = 0;
  let out = "";
  for (let i = 0; i < b64.length; i++) {
    const idx = B64_CHARS.indexOf(b64[i]);
    if (idx < 0) continue;
    value = (value << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((value >> bits) & 0xff);
    }
  }
  try {
    return decodeURIComponent(escape(out));
  } catch {
    return out;
  }
}

function parseJwtPayload(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(decodeBase64Url(parts[1]));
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

  },
  "src/providers/opencode-go.js": function(module, exports, __req, require) {
"use strict";

const { pickOAuth, pickKey, hasAnyCredential } = __req("src/credentials.js");
const { clamp, parseTimestamp } = __req("src/format.js");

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

  },
  "src/providers/openai.js": function(module, exports, __req, require) {
"use strict";

const { pickOAuth, pickKey, hasAnyCredential, parseJwtPayload } = __req("src/credentials.js");
const { clamp, parseTimestamp } = __req("src/format.js");

const USAGE_URL = "https://chatgpt.com/backend-api/wham/usage";
const INTEGRATION_IDS = ["openai", "codex", "chatgpt"];
const WINDOW_BY_SEC = {
  18000: { key: "five_hour", label: "5h", title: "5-hour", win: "five_hour" },
  604800: { key: "week", label: "w", title: "Weekly", win: "week" },
  2628000: { key: "month", label: "m", title: "Monthly", win: "month" },
};

function parseReset(win, now) {
  if (typeof win?.reset_at === "number" && Number.isFinite(win.reset_at) && win.reset_at > 0) {
    return Math.round(win.reset_at * 1000);
  }
  if (
    typeof win?.reset_after_seconds === "number" &&
    Number.isFinite(win.reset_after_seconds) &&
    win.reset_after_seconds > 0
  ) {
    return now + Math.round(win.reset_after_seconds * 1000);
  }
  return parseTimestamp(win?.reset_at);
}

module.exports = {
  id: "openai",
  label: "OpenAI",
  shortLabel: "OAI",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return p.includes("openai") || p.includes("chatgpt") || p.includes("codex");
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, requestJson, now = Date.now() }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) {
      const apiKey = pickKey(creds, INTEGRATION_IDS);
      if (apiKey) {
        return {
          status: "status",
          metrics: [
            {
              key: "status",
              label: "OAI",
              title: "OpenAI API Key",
              kind: "status",
              text: "API key (no ChatGPT quota)",
            },
          ],
        };
      }
      return { metrics: [] };
    }

    if (oauth.value?.methodID === "chatgpt-token-sharing") {
      return {
        status: "status",
        metrics: [
          {
            key: "status",
            label: "OAI",
            title: "OpenAI",
            kind: "status",
            text: "Sign in with ChatGPT (no quota API)",
          },
        ],
      };
    }

    const token = oauth.value.access;
    const jwt = parseJwtPayload(token);
    const accountId =
      jwt?.["https://api.openai.com/auth"]?.chatgpt_account_id ??
      oauth.value?.metadata?.accountId ??
      oauth.value?.accountId;

    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "User-Agent": "opencode-fuel/1.0",
      ...(typeof accountId === "string" && accountId ? { "ChatGPT-Account-Id": accountId } : {}),
    };

    const res = await requestJson(USAGE_URL, {
      headers,
      secrets: [token, typeof accountId === "string" ? accountId : ""],
    });
    if (!res.ok) throw new Error(res.error);

    const data = res.json || {};
    const metrics = [];
    for (const w of [data.rate_limit?.primary_window, data.rate_limit?.secondary_window]) {
      if (!w || typeof w.limit_window_seconds !== "number") continue;
      const spec = WINDOW_BY_SEC[w.limit_window_seconds];
      if (!spec || typeof w.used_percent !== "number" || !Number.isFinite(w.used_percent)) continue;
      metrics.push({
        key: spec.key,
        label: spec.label,
        title: spec.title,
        kind: "quota",
        used: Math.round(clamp(w.used_percent)),
        reset: parseReset(w, now),
        window: spec.win,
      });
    }

    const indiv = data.spend_control?.individual_limit;
    if (
      !metrics.some((m) => m.key === "month") &&
      indiv &&
      typeof indiv.remaining_percent === "number" &&
      Number.isFinite(indiv.remaining_percent)
    ) {
      metrics.push({
        key: "month",
        label: "m",
        title: "Monthly",
        kind: "quota",
        used: Math.round(clamp(100 - indiv.remaining_percent)),
        reset: parseReset(indiv, now),
        window: "month",
      });
    }

    if (data.credits && (data.credits.has_credits || data.credits.unlimited)) {
      const text = data.credits.unlimited
        ? "Unlimited"
        : data.credits.balance !== undefined
          ? `${data.credits.balance} cr`
          : "";
      if (text) {
        metrics.push({
          key: "credits",
          label: "Cr",
          title: "Codex credits",
          kind: "balance",
          text,
        });
      }
    }

    return { metrics };
  },
};

  },
  "src/providers/anthropic.js": function(module, exports, __req, require) {
"use strict";

const { pickOAuth, hasAnyCredential } = __req("src/credentials.js");
const { clamp, parseTimestamp } = __req("src/format.js");

const USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
const BETA_HEADER = "oauth-2025-04-20";
const INTEGRATION_IDS = ["anthropic", "claude-code", "claude-agent"];

const cooldowns = new Map();

function readUsedPercent(obj) {
  if (!obj || typeof obj !== "object") return undefined;
  for (const key of ["utilization", "used_percentage", "usedPercentage", "used_percent", "usedPercent"]) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return clamp(val);
  }
  return undefined;
}

function parseCooldownMs(retryAfter, failures) {
  const base = Math.min(15 * 60_000, 30_000 * 2 ** failures);
  if (!retryAfter) return base;
  const sec = Number(retryAfter);
  if (Number.isFinite(sec) && sec > 0) return Math.min(15 * 60_000, Math.max(base, sec * 1000));
  const ms = Date.parse(retryAfter) - Date.now();
  if (Number.isFinite(ms) && ms > 0) return Math.min(15 * 60_000, Math.max(base, ms));
  return base;
}

module.exports = {
  id: "anthropic",
  label: "Anthropic",
  shortLabel: "Claude",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return INTEGRATION_IDS.includes(p);
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  resetCooldowns() {
    cooldowns.clear();
  },

  async fetch({ creds, requestJson, now = Date.now() }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS, {
      filter: (item) => item?.value?.commonAuthPlaceholder !== true,
    });
    if (!oauth) return { metrics: [] };

    const token = oauth.value.access;
    const cd = cooldowns.get(token);
    if (cd && cd.until > now) {
      const sec = Math.ceil((cd.until - now) / 1000);
      throw new Error(`Anthropic rate-limited (429), retry in ${sec}s`);
    }

    const res = await requestJson(USAGE_URL, {
      headers: {
        Authorization: `Bearer ${token}`,
        "anthropic-beta": BETA_HEADER,
        Accept: "application/json",
      },
      secrets: [token],
    });

    if (!res.ok) {
      if (res.status === 429) {
        const failures = cd?.failures ?? 0;
        const waitMs = parseCooldownMs(res.retryAfter, failures);
        cooldowns.set(token, { failures: failures + 1, until: now + waitMs });
      }
      throw new Error(res.error);
    }

    cooldowns.delete(token);
    const root = res.json?.quota ?? res.json?.usage ?? res.json ?? {};
    const metrics = [];

    for (const [key, label, title, raw, win] of [
      ["five_hour", "5h", "5-hour", root.five_hour ?? root.fiveHour, "five_hour"],
      ["week", "w", "Weekly", root.seven_day ?? root.sevenDay, "week"],
      ["month", "m", "Extra usage", root.extra_usage ?? root.extraUsage, "month"],
    ]) {
      const used = readUsedPercent(raw);
      if (used === undefined) continue;
      const reset = parseTimestamp(raw?.resets_at ?? raw?.resetsAt ?? raw?.reset_at);
      metrics.push({
        key,
        label,
        title,
        kind: "quota",
        used: Math.round(used),
        ...(reset !== undefined ? { reset } : {}),
        window: win,
      });
    }

    return { metrics };
  },
};

  },
  "src/providers/google.js": function(module, exports, __req, require) {
"use strict";

const { pickOAuth, hasAnyCredential } = __req("src/credentials.js");
const { clamp, parseTimestamp } = __req("src/format.js");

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

  },
  "src/providers/google-ai-plan.js": function(module, exports, __req, require) {
"use strict";

const { pickOAuth, hasAnyCredential } = __req("src/credentials.js");
const { parseTimestamp } = __req("src/format.js");

const INTEGRATION_IDS = ["google-ai-plan"];

module.exports = {
  id: "google-ai-plan",
  label: "Google AI Ultra",
  shortLabel: "Ultra",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase() === "google-ai-plan";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, now = Date.now() }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) return { metrics: [] };

    const v = oauth.value || {};
    const email =
      typeof v?.metadata?.email === "string" && v.metadata.email.trim()
        ? v.metadata.email.trim()
        : undefined;
    const expires = parseTimestamp(v.expires);
    const hasRefresh = typeof v.refresh === "string" && v.refresh.trim().length > 0;
    const expired = expires !== undefined && expires <= now && !hasRefresh;

    if (expired) {
      return {
        status: "status",
        metrics: [
          {
            key: "status",
            label: "Ultra",
            title: "Google AI Ultra",
            kind: "status",
            text: "Token expired",
            detail: email || "Re-sign in via OpenCode",
          },
        ],
      };
    }

    const detail = [email, "Pilot pool · ai.dev"].filter(Boolean).join(" · ");
    return {
      status: "status",
      metrics: [
        {
          key: "status",
          label: "Ultra",
          title: "Google AI Ultra",
          kind: "status",
          text: "Active",
          detail,
        },
      ],
    };
  },
};

  },
  "src/providers/deepseek.js": function(module, exports, __req, require) {
"use strict";

const { pickKey, hasAnyCredential } = __req("src/credentials.js");
const { formatCurrency } = __req("src/format.js");

const BALANCE_URL = "https://api.deepseek.com/user/balance";
const INTEGRATION_IDS = ["deepseek"];
const ENV_VARS = ["DEEPSEEK_API_KEY"];

module.exports = {
  id: "deepseek",
  label: "DeepSeek",
  shortLabel: "DS",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase().includes("deepseek");
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, ENV_VARS, env);
  },

  async fetch({ creds, env, requestJson }) {
    const keyInfo = pickKey(creds, INTEGRATION_IDS, ENV_VARS, env);
    if (!keyInfo) return { metrics: [] };

    const res = await requestJson(BALANCE_URL, {
      headers: { Authorization: `Bearer ${keyInfo.key}`, Accept: "application/json" },
      secrets: [keyInfo.key],
    });
    if (!res.ok) throw new Error(res.error);

    const infos = Array.isArray(res.json?.balance_infos) ? res.json.balance_infos : [];
    const metrics = [];

    for (const info of infos) {
      const currency = String(info?.currency || "").toUpperCase();
      if (currency !== "USD" && currency !== "CNY") continue;
      const text = formatCurrency(info.total_balance, currency);
      if (!text) continue;
      const parts = [];
      if (info.topped_up_balance !== undefined) {
        parts.push(`topped up ${formatCurrency(info.topped_up_balance, currency)}`);
      }
      if (info.granted_balance !== undefined) {
        parts.push(`granted ${formatCurrency(info.granted_balance, currency)}`);
      }
      metrics.push({
        key: `balance_${currency.toLowerCase()}`,
        label: currency,
        title: `DeepSeek (${currency})`,
        kind: "balance",
        text,
        ...(parts.length ? { detail: parts.join(" · ") } : {}),
      });
    }

    if (metrics.length === 0 && typeof res.json?.is_available === "boolean") {
      metrics.push({
        key: "status",
        label: "DS",
        title: "DeepSeek",
        kind: "status",
        text: res.json.is_available ? "Available" : "Unavailable",
      });
    }

    return { metrics };
  },
};

  },
  "src/providers/openrouter.js": function(module, exports, __req, require) {
"use strict";

const { pickKey, hasAnyCredential } = __req("src/credentials.js");
const { clamp, formatCurrency } = __req("src/format.js");

const KEY_URL = "https://openrouter.ai/api/v1/key";
const INTEGRATION_IDS = ["openrouter"];
const ENV_VARS = ["OPENROUTER_API_KEY"];

module.exports = {
  id: "openrouter",
  label: "OpenRouter",
  shortLabel: "OR",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase() === "openrouter";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, ENV_VARS, env);
  },

  async fetch({ creds, env, requestJson }) {
    const keyInfo = pickKey(creds, INTEGRATION_IDS, ENV_VARS, env);
    if (!keyInfo) return { metrics: [] };

    const res = await requestJson(KEY_URL, {
      headers: { Authorization: `Bearer ${keyInfo.key}`, Accept: "application/json" },
      secrets: [keyInfo.key],
    });
    if (!res.ok) throw new Error(res.error);

    const data = res.json?.data;
    if (!data || typeof data !== "object") throw new Error("Invalid OpenRouter response");

    const limit = typeof data.limit === "number" && Number.isFinite(data.limit) ? data.limit : null;
    const remaining =
      typeof data.limit_remaining === "number" && Number.isFinite(data.limit_remaining)
        ? data.limit_remaining
        : null;
    const usage = typeof data.usage === "number" && Number.isFinite(data.usage) ? data.usage : 0;
    const monthly =
      typeof data.usage_monthly === "number" && Number.isFinite(data.usage_monthly)
        ? data.usage_monthly
        : null;

    if (limit !== null && limit > 0) {
      const rem = remaining !== null ? remaining : Math.max(0, limit - usage);
      const usedPct = clamp(((limit - rem) / limit) * 100);
      return {
        metrics: [
          {
            key: "budget",
            label: "m",
            title: "OpenRouter budget",
            kind: "quota",
            used: Math.round(usedPct),
            detail: `${formatCurrency(rem, "USD")} / ${formatCurrency(limit, "USD")}`,
            window: "month",
          },
        ],
      };
    }

    const spend = monthly !== null ? monthly : usage;
    return {
      metrics: [
        {
          key: "spend",
          label: "OR",
          title: monthly !== null ? "This month spend" : "Total spend",
          kind: "balance",
          text: formatCurrency(spend, "USD"),
          detail: monthly !== null ? "This month" : "All time",
        },
      ],
    };
  },
};

  },
  "src/providers/kimi.js": function(module, exports, __req, require) {
"use strict";

const { pickKey, hasAnyCredential } = __req("src/credentials.js");
const { clamp, parseTimestamp } = __req("src/format.js");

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

  },
  "src/providers/zai.js": function(module, exports, __req, require) {
"use strict";

const { pickKey, hasAnyCredential } = __req("src/credentials.js");
const { clamp, parseTimestamp } = __req("src/format.js");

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

  },
  "src/providers/qwen.js": function(module, exports, __req, require) {
"use strict";

const { hasAnyCredential } = __req("src/credentials.js");
const { clamp, parseTimestamp } = __req("src/format.js");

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

  },
  "src/providers/minimax.js": function(module, exports, __req, require) {
"use strict";

const { pickKey, hasAnyCredential } = __req("src/credentials.js");
const { clamp } = __req("src/format.js");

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

  },
  "src/providers/copilot.js": function(module, exports, __req, require) {
"use strict";

const { pickOAuth, hasAnyCredential } = __req("src/credentials.js");
const { clamp, parseTimestamp } = __req("src/format.js");

const INTEGRATION_IDS = ["github-copilot", "copilot", "copilot-chat", "github-copilot-chat"];

module.exports = {
  id: "copilot",
  label: "GitHub Copilot",
  shortLabel: "Cop",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return INTEGRATION_IDS.includes(p) || p.includes("copilot");
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, requestJson }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) return { metrics: [] };

    const enterprise = oauth.value?.metadata?.enterpriseUrl;
    const base =
      typeof enterprise === "string" && enterprise.includes(".ghe.com")
        ? `https://api.${enterprise.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`
        : "https://api.github.com";

    const res = await requestJson(`${base}/copilot_internal/user`, {
      headers: {
        Accept: "application/json",
        Authorization: `token ${oauth.value.access}`,
        "Editor-Version": "vscode/1.96.2",
        "Editor-Plugin-Version": "copilot-chat/0.26.7",
      },
      secrets: [oauth.value.access],
    });
    if (!res.ok) throw new Error(res.error);

    const data = res.json || {};
    const snap = data.quota_snapshots?.premium_interactions;
    const reset = parseTimestamp(data.quota_reset_date);

    if (snap?.unlimited) {
      return {
        status: "status",
        metrics: [{ key: "allowance", label: "Cop", title: "GitHub Copilot", kind: "status", text: "Unlimited" }],
      };
    }

    const pctRem =
      typeof snap?.percent_remaining === "number" && Number.isFinite(snap.percent_remaining)
        ? snap.percent_remaining
        : typeof snap?.entitlement === "number" &&
            snap.entitlement > 0 &&
            typeof snap?.remaining === "number"
          ? (snap.remaining / snap.entitlement) * 100
          : undefined;

    if (pctRem === undefined) return { metrics: [] };
    const used = Math.round(clamp(100 - pctRem));

    return {
      metrics: [
        {
          key: "month",
          label: "m",
          title: "Premium requests",
          kind: "quota",
          used,
          ...(reset !== undefined ? { reset } : {}),
          window: "month",
        },
      ],
    };
  },
};

  },
  "src/providers/xai.js": function(module, exports, __req, require) {
"use strict";

const { pickOAuth, hasAnyCredential } = __req("src/credentials.js");
const { clamp, parseTimestamp } = __req("src/format.js");

const CREDITS_URL = "https://cli-chat-proxy.grok.com/v1/billing?format=credits";
const INTEGRATION_IDS = ["xai"];

module.exports = {
  id: "xai",
  label: "xAI Grok",
  shortLabel: "xAI",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase() === "xai";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, requestJson }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) return { metrics: [] };

    const res = await requestJson(CREDITS_URL, {
      headers: {
        Authorization: `Bearer ${oauth.value.access}`,
        Accept: "application/json",
        "x-grok-client-surface": "grok-build",
        "x-grok-client-version": "1.0.0",
      },
      secrets: [oauth.value.access],
    });
    if (!res.ok) throw new Error(res.error);

    const cfg = res.json?.config;
    if (!cfg || typeof cfg !== "object") throw new Error("Invalid xAI response");

    const usedPct = typeof cfg.creditUsagePercent === "number" ? cfg.creditUsagePercent : 0;
    const pType = String(cfg.currentPeriod?.type || "").toUpperCase();
    const isWeek = pType.includes("WEEK");
    const isDay = pType.includes("DAY") || pType.includes("DAILY");
    const key = isWeek ? "week" : isDay ? "day" : "month";
    const label = isWeek ? "w" : isDay ? "d" : "m";
    const title = isWeek ? "Weekly" : isDay ? "Daily" : "Monthly";

    return {
      metrics: [
        {
          key,
          label,
          title,
          kind: "quota",
          used: Math.round(clamp(usedPct)),
          reset: parseTimestamp(cfg.currentPeriod?.end ?? cfg.billingPeriodEnd),
          window: key,
        },
      ],
    };
  },
};

  },
  "src/providers/ollama.js": function(module, exports, __req, require) {
"use strict";

const { pickKey, hasAnyCredential } = __req("src/credentials.js");
const { clamp, formatCurrency, parseTimestamp } = __req("src/format.js");

const BALANCE_URL = "https://ollama.com/api/balance";
const INTEGRATION_IDS = ["ollama-cloud"];
const ENV_VARS = ["OLLAMA_API_KEY"];

module.exports = {
  id: "ollama",
  label: "Ollama Cloud",
  shortLabel: "Oll",

  matchesModel(providerId) {
    return String(providerId || "").toLowerCase() === "ollama-cloud";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, ENV_VARS, env);
  },

  async fetch({ creds, env, requestJson }) {
    const keyInfo = pickKey(creds, INTEGRATION_IDS, ENV_VARS, env);
    if (!keyInfo) return { metrics: [] };

    const res = await requestJson(BALANCE_URL, {
      headers: { Authorization: `Bearer ${keyInfo.key}`, Accept: "application/json" },
      secrets: [keyInfo.key],
    });
    if (!res.ok) throw new Error(res.error);

    const inc = res.json?.included || {};
    const metrics = [];

    if (typeof inc.session?.remaining_percent === "number") {
      metrics.push({
        key: "five_hour",
        label: "5h",
        title: "Session",
        kind: "quota",
        used: Math.round(clamp(100 - inc.session.remaining_percent)),
        reset: parseTimestamp(inc.session.resets_at),
        window: "five_hour",
      });
    }
    if (typeof inc.weekly?.remaining_percent === "number") {
      metrics.push({
        key: "week",
        label: "w",
        title: "Weekly",
        kind: "quota",
        used: Math.round(clamp(100 - inc.weekly.remaining_percent)),
        reset: parseTimestamp(inc.weekly.resets_at),
        window: "week",
      });
    }
    if (
      typeof inc.balance_usd === "number" &&
      typeof inc.allowance_usd === "number" &&
      inc.allowance_usd > 0
    ) {
      const usedPct = clamp(((inc.allowance_usd - inc.balance_usd) / inc.allowance_usd) * 100);
      metrics.push({
        key: "month",
        label: "m",
        title: "Monthly credits",
        kind: "quota",
        used: Math.round(usedPct),
        reset: parseTimestamp(inc.period?.until),
        detail: `${formatCurrency(inc.balance_usd, "USD")} / ${formatCurrency(inc.allowance_usd, "USD")}`,
        window: "month",
      });
    }
    if (metrics.length === 0 && typeof res.json?.purchased?.balance_usd === "number") {
      metrics.push({
        key: "purchased",
        label: "USD",
        title: "Purchased credits",
        kind: "balance",
        text: formatCurrency(res.json.purchased.balance_usd, "USD"),
      });
    }

    return { metrics };
  },
};

  },
  "src/providers/opencode-zen.js": function(module, exports, __req, require) {
"use strict";

const { pickOAuth, hasAnyCredential } = __req("src/credentials.js");
const { clamp, formatCurrency } = __req("src/format.js");

const CONSOLE_DEFAULT = "https://opencode.ai/console";
const INTEGRATION_IDS = ["opencode"];
const UNITS_PER_USD = 100_000_000;

module.exports = {
  id: "opencode-zen",
  label: "OpenCode Zen",
  shortLabel: "Zen",

  matchesModel(providerId) {
    const p = String(providerId || "").toLowerCase();
    return p === "opencode" || p === "opencode-zen";
  },

  isConfigured(creds, env) {
    return hasAnyCredential(creds, INTEGRATION_IDS, [], env);
  },

  async fetch({ creds, requestJson }) {
    const oauth = pickOAuth(creds, INTEGRATION_IDS);
    if (!oauth) return { metrics: [] };

    const rawBase =
      typeof oauth.value?.metadata?.server === "string" && oauth.value.metadata.server.trim()
        ? oauth.value.metadata.server.trim()
        : CONSOLE_DEFAULT;
    const base = rawBase.replace(/\/+$/, "");
    const headers = { Authorization: `Bearer ${oauth.value.access}`, Accept: "application/json" };
    if (typeof oauth.value?.metadata?.orgID === "string" && oauth.value.metadata.orgID) {
      headers["x-org-id"] = oauth.value.metadata.orgID;
    }

    const res = await requestJson(`${base}/api/billing`, {
      headers,
      secrets: [oauth.value.access],
    });
    if (!res.ok) {
      if (res.status === 404) return { metrics: [] };
      throw new Error(res.error);
    }

    const data = res.json || {};
    const metrics = [];
    const balanceMicro = Number(data.balanceMicroCents);
    if (Number.isFinite(balanceMicro)) {
      metrics.push({
        key: "balance",
        label: "Zen",
        title: "OpenCode Zen balance",
        kind: "balance",
        text: formatCurrency(Math.max(0, balanceMicro) / UNITS_PER_USD, "USD"),
      });
    }

    const limitMicro = Number(data.creditLimitMicroCents);
    const usageMicro = Number(data.monthlyUsageMicroCents);
    if (Number.isFinite(limitMicro) && limitMicro > 0 && Number.isFinite(usageMicro) && usageMicro >= 0) {
      metrics.push({
        key: "month",
        label: "m",
        title: "Monthly budget",
        kind: "quota",
        used: Math.round(clamp((usageMicro / limitMicro) * 100)),
        window: "month",
      });
    }

    return { metrics };
  },
};

  },
  "src/providers/index.js": function(module, exports, __req, require) {
"use strict";

const { readCredentials } = __req("src/credentials.js");

const PROVIDERS = [
  __req("src/providers/opencode-go.js"),
  __req("src/providers/openai.js"),
  __req("src/providers/anthropic.js"),
  __req("src/providers/google.js"),
  __req("src/providers/google-ai-plan.js"),
  __req("src/providers/deepseek.js"),
  __req("src/providers/openrouter.js"),
  __req("src/providers/kimi.js"),
  __req("src/providers/zai.js"),
  __req("src/providers/qwen.js"),
  __req("src/providers/minimax.js"),
  __req("src/providers/copilot.js"),
  __req("src/providers/xai.js"),
  __req("src/providers/ollama.js"),
  __req("src/providers/opencode-zen.js"),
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

  },
  "src/rune/view.js": function(module, exports, __req, require) {
"use strict";

const ui = require("@opencode/ui");
const { displayPercent, formatReset, formatUpdatedAgo, severity, t } = __req("src/format.js");
const { PROVIDERS } = __req("src/providers/index.js");

const RING_DIMS = {
  sm: { ringSize: 20, labelSize: 7.5, strokeWidth: 1.4 },
  md: { ringSize: 22, labelSize: 8.5, strokeWidth: 1.5 },
  lg: { ringSize: 24, labelSize: 9, strokeWidth: 1.6 },
};

function toneFor(used, colors) {
  const sev = severity(used, colors);
  return sev === "danger" ? "danger" : sev === "warning" ? "warning" : "success";
}

function colorFor(used, colors) {
  const sev = severity(used, colors);
  if (sev === "danger") return "status-danger";
  if (sev === "warning") return "status-warning";
  return "status-success";
}

function selectHeaderMetrics(provider, config, compact) {
  const list = Array.isArray(provider?.metrics) ? provider.metrics : [];
  const allowed = new Set(config.display.windows || []);
  const quotas = list.filter((m) => m.kind === "quota" && (!m.window || allowed.has(m.window)));
  if (quotas.length > 0) {
    return compact ? quotas.slice(0, 2) : quotas;
  }
  const other = list.filter((m) => m.kind === "balance" || m.kind === "status");
  return other.length > 0 ? other.slice(0, compact ? 1 : 2) : list.slice(0, compact ? 1 : 2);
}

function buildHeaderTooltip(provider, metrics, config) {
  if (!provider) return "OpenCode Fuel";
  const parts = [];
  for (const m of metrics) {
    if (m.kind === "quota" && typeof m.used === "number") {
      parts.push(`${m.label} ${Math.round(displayPercent(m.used, config.display.mode))}%`);
    } else if (m.text) {
      parts.push(m.text);
    }
  }
  return parts.length > 0 ? `${provider.label}: ${parts.join(" · ")}` : `${provider.label} · OpenCode Fuel`;
}

function renderRingsTrigger(view, { triggerKey, provider, config, lang, compact, onTogglePopover }) {
  if (config.display.hideWhenEmpty && (!provider || !provider.metrics?.length)) {
    return null;
  }

  const metrics = selectHeaderMetrics(provider, config, compact);
  const quotas = metrics.filter((m) => m.kind === "quota" && typeof m.used === "number");
  const dims = RING_DIMS[config.display.size] || RING_DIMS.md;
  const children = [];

  if (quotas.length > 0) {
    for (const m of quotas) {
      const shown = Math.round(displayPercent(m.used, config.display.mode));
      const keyName = m.key || m.window || m.label || "q";
      children.push(
        ui.box({ key: `${triggerKey}-ring-${keyName}`, w: dims.ringSize, h: dims.ringSize, center: true }, [
          ui.progressCircle({
            percentage: shown,
            size: dims.ringSize,
            strokeWidth: dims.strokeWidth,
            track: "surface-4",
            progress: colorFor(m.used, config.colors),
          }),
          ui.box({ pin: { left: 0, top: 0, right: 0, bottom: 0 }, center: true }, [
            ui.text(m.label, {
              size: dims.labelSize,
              weight: "semibold",
              color: "text-muted",
              noWrap: true,
            }),
          ]),
        ]),
      );
    }
  } else if (provider && metrics.length > 0) {
    const first = metrics[0];
    const textVal = String(first.text || first.label || "");
    const isExpired = /expired|error/i.test(textVal);
    const dotColor = isExpired ? "status-warning" : "status-success";
    const shortName = provider.shortLabel || provider.label;
    const labelText =
      textVal && shortName && !textVal.toLowerCase().includes(shortName.toLowerCase())
        ? `${shortName} · ${textVal}`
        : textVal || shortName;
    children.push(ui.box({ key: `${triggerKey}-dot`, w: 6, h: 6, radius: 3, fill: dotColor }));
    children.push(
      ui.text(labelText, {
        size: 11.5,
        color: "text-muted",
        noWrap: true,
      }),
    );
  } else {
    children.push(
      ui.text("Fuel", {
        size: 11.5,
        color: "text-muted",
        noWrap: true,
      }),
    );
  }

  return ui.row(
    {
      key: triggerKey,
      role: "button",
      label: "OpenCode Fuel",
      help: buildHeaderTooltip(provider, metrics, config),
      h: 26,
      px: 6,
      gap: 5,
      align: "center",
      radius: 6,
      hover: "surface-hover",
      press: "surface-press",
      cursor: "pointer",
      onPress: onTogglePopover,
    },
    children,
  );
}

function renderHeaderSlot(view, opts) {
  return renderRingsTrigger(view, { ...opts, triggerKey: "fuel-header-trigger" });
}

function renderBottomSlot(view, opts) {
  const trigger = renderRingsTrigger(view, { ...opts, compact: false, triggerKey: "fuel-bottom-trigger" });
  if (!trigger) return null;
  return ui.col(
    {
      key: "fuel-bottom-bar",
      role: "group",
      label: "OpenCode Fuel",
      w: "full",
      px: 12,
      py: 3,
      clip: true,
    },
    [ui.row({ key: "fuel-bottom-row", w: "full", align: "center" }, [ui.spacer(), trigger])],
  );
}

function renderProviderCard(p, config, lang) {
  const pinned = config.providers.active;
  const isPinned = pinned && pinned !== "auto" && pinned === p.id;
  const headerChildren = [
    ui.text(p.label, { size: 12, weight: "semibold", color: "text-base" }),
    ui.spacer(),
  ];
  if (isPinned) {
    headerChildren.push(ui.badge({ text: t(lang, "shownInComposer") }));
  }

  const body = [ui.row({ w: "full", align: "center", gap: 6 }, headerChildren)];

  const metrics = Array.isArray(p.metrics) ? p.metrics : [];
  for (const m of metrics) {
    if (m.kind === "quota" && typeof m.used === "number") {
      const shown = Math.round(displayPercent(m.used, config.display.mode));
      const word = config.display.mode === "remaining" ? t(lang, "remaining") : t(lang, "used");
      const reset = m.reset ? ` · ${formatReset(m.reset, config.display.resetFormat, lang)}` : "";
      const metricColChildren = [
        ui.row({ w: "full", align: "center", gap: 6 }, [
          ui.text(m.title, { size: 12, color: "text-base" }),
          ui.spacer(),
          ui.text(`${shown}% ${word}`, { size: 11, color: "text-muted" }),
        ]),
      ];
      if (reset) {
        metricColChildren.push(
          ui.text(`${t(lang, "reset")}${reset}`, { size: 10.5, color: "text-faint" }),
        );
      }
      body.push(
        ui.row({ w: "full", align: "center", gap: 8 }, [
          ui.progressCircle({
            percentage: shown,
            size: 22,
            strokeWidth: 2.2,
            track: "surface-3",
            progress: colorFor(m.used, config.colors),
          }),
          ui.col({ grow: 1, minW: 0, gap: 1 }, metricColChildren),
        ]),
      );
    } else {
      const otherColChildren = [
        ui.row({ w: "full", align: "center", gap: 6 }, [
          ui.text(m.title, { size: 12, color: "text-base" }),
          ui.spacer(),
          ui.badge({ text: m.text || t(lang, "noData") }),
        ]),
      ];
      if (m.detail) {
        otherColChildren.push(
          ui.text(m.detail, { size: 10.5, color: "text-faint", wrap: true }),
        );
      }
      body.push(ui.col({ w: "full", gap: 2 }, otherColChildren));
    }
  }

  if (p.error) {
    body.push(ui.text(p.error, { size: 10.5, color: "status-danger", wrap: true }));
  }

  return ui.frame(
    {
      key: `card-${p.id}`,
      w: "full",
      pad: 10,
      gap: 8,
      radius: 8,
      fill: "bg-base",
      border: "border-base",
    },
    body,
  );
}

function renderProvidersList(snapshot, config, lang) {
  const providers = Array.isArray(snapshot?.providers) ? snapshot.providers : [];
  if (providers.length === 0) {
    return ui.col({ w: "full", pad: 12, gap: 4, align: "center" }, [
      ui.text(t(lang, "emptyTitle"), { size: 12, weight: "medium", color: "text-base" }),
      ui.text(t(lang, "emptyHint"), { size: 11, color: "text-muted", wrap: true }),
    ]);
  }
  return ui.col(
    { w: "full", gap: 8 },
    providers.map((p) => renderProviderCard(p, config, lang)),
  );
}

function renderPopover(view, { snapshot, config, lang, refreshing, framed = false, onRefresh, onOpenSettings }) {
  const ago = formatUpdatedAgo(snapshot?.updatedAt, lang) || "—";
  const statusText = snapshot?.error ? t(lang, "stale") : "OK";
  const containerProps = framed
    ? {
        key: "fuel-popover-card",
        w: 300,
        pad: 10,
        gap: 10,
        radius: 10,
        fill: "surface-1",
        border: "border-base",
        shadow: "floating",
      }
    : {
        key: "fuel-popover-body",
        w: 300,
        pad: 10,
        gap: 10,
      };

  return ui.col(containerProps, [
    ui.row({ w: "full", align: "center", gap: 6 }, [
      ui.text("OpenCode Fuel", { size: 13, weight: "semibold", color: "text-base" }),
      ui.spacer(),
      ui.button({
        key: "fuel-pop-refresh",
        text: refreshing ? t(lang, "refreshing") : t(lang, "refresh"),
        size: "small",
        variant: "ghost",
        loading: Boolean(refreshing),
        onPress: view.Handler(onRefresh),
      }),
      ui.button({
        key: "fuel-pop-settings",
        text: "⚙",
        label: t(lang, "openSettings"),
        size: "small",
        variant: "ghost",
        onPress: view.Handler(onOpenSettings),
      }),
    ]),
    renderProvidersList(snapshot, config, lang),
    ui.divider(),
    ui.row({ w: "full", align: "center" }, [
      ui.text(ago, { size: 10.5, color: "text-faint" }),
      ui.spacer(),
      ui.text(statusText, { size: 10.5, color: snapshot?.error ? "status-warning" : "text-faint" }),
    ]),
  ]);
}

function renderDialog(view, { snapshot, config, lang, refreshing, onRefresh, onOpenSettings }) {
  const ago = formatUpdatedAgo(snapshot?.updatedAt, lang) || "—";
  return ui.col({ w: "full", pad: 16, gap: 12 }, [
    ui.dialogHeader({
      title: "OpenCode Fuel",
      description: snapshot?.error ? `${ago} · ${t(lang, "stale")}` : ago,
    }),
    renderProvidersList(snapshot, config, lang),
    ui.row({ w: "full", align: "center", gap: 8 }, [
      ui.spacer(),
      ui.button({
        key: "fuel-dlg-settings",
        text: t(lang, "openSettings"),
        size: "small",
        variant: "outline",
        onPress: view.Handler(onOpenSettings),
      }),
      ui.button({
        key: "fuel-dlg-refresh",
        text: refreshing ? t(lang, "refreshing") : t(lang, "refresh"),
        size: "small",
        variant: "primary",
        loading: Boolean(refreshing),
        onPress: view.Handler(onRefresh),
      }),
    ]),
  ]);
}

function renderSettings(
  view,
  { snapshot, knownDetectedIds = [], config, lang, onUpdateConfig, onToggleProvider, onResetConfig },
) {
  const detectedIds = new Set(knownDetectedIds);
  for (const p of snapshot?.providers || []) {
    if (p && p.id) detectedIds.add(p.id);
  }
  const disabled = new Set(config.providers.disabled || []);

  const composerOptions = [{ value: "auto", label: t(lang, "autoModel") }];
  const seen = new Set(["auto"]);
  for (const p of snapshot?.providers || []) {
    seen.add(p.id);
    composerOptions.push({ value: p.id, label: p.label });
  }
  if (config.providers.active && !seen.has(config.providers.active)) {
    composerOptions.push({ value: config.providers.active, label: config.providers.active });
  }

  const orderedProviders = [
    ...PROVIDERS.filter((p) => detectedIds.has(p.id)),
    ...PROVIDERS.filter((p) => !detectedIds.has(p.id)),
  ];

  const placementValue =
    config.display.placement === "pill" || config.display.placement === "composer"
      ? "auto"
      : config.display.placement;

  const generalRows = [
    ui.settingsRow(
      { id: "fuel-active", title: t(lang, "activeProvider") },
      ui.select({
        key: "fuel-select-active",
        label: t(lang, "activeProvider"),
        value: config.providers.active || "auto",
        options: composerOptions,
        onChange: (ev) => {
          if (ev && ev.value) onUpdateConfig({ providers: { active: ev.value } });
        },
      }),
    ),
    ui.settingsRow(
      { id: "fuel-placement", title: t(lang, "placement") },
      ui.select({
        key: "fuel-select-placement",
        label: t(lang, "placement"),
        value: placementValue,
        options: [
          { value: "auto", label: t(lang, "placePillAuto") },
          { value: "header", label: t(lang, "placeHeader") },
          { value: "bottom", label: t(lang, "placeBottom") },
          { value: "titlebar", label: t(lang, "placeTitlebar") },
          { value: "both", label: t(lang, "placeHeaderPill") },
        ],
        onChange: (ev) => {
          if (ev && ev.value) onUpdateConfig({ display: { placement: ev.value } });
        },
      }),
    ),
    ui.settingsRow(
      { id: "fuel-size", title: t(lang, "size") },
      ui.select({
        key: "fuel-select-size",
        label: t(lang, "size"),
        value: config.display.size || "md",
        options: [
          { value: "sm", label: "S" },
          { value: "md", label: "M" },
          { value: "lg", label: "L" },
        ],
        onChange: (ev) => {
          if (ev && ev.value) onUpdateConfig({ display: { size: ev.value } });
        },
      }),
    ),
    ui.settingsRow(
      { id: "fuel-mode", title: t(lang, "mode") },
      ui.select({
        key: "fuel-select-mode",
        label: t(lang, "mode"),
        value: config.display.mode,
        options: [
          { value: "used", label: t(lang, "modeUsed") },
          { value: "remaining", label: t(lang, "modeRemaining") },
        ],
        onChange: (ev) => {
          if (ev && ev.value) onUpdateConfig({ display: { mode: ev.value } });
        },
      }),
    ),
    ui.settingsRow(
      { id: "fuel-reset-format", title: t(lang, "resetFormat") },
      ui.select({
        key: "fuel-select-reset",
        label: t(lang, "resetFormat"),
        value: config.display.resetFormat,
        options: [
          { value: "relative", label: t(lang, "resetRelative") },
          { value: "datetime", label: t(lang, "resetDatetime") },
        ],
        onChange: (ev) => {
          if (ev && ev.value) onUpdateConfig({ display: { resetFormat: ev.value } });
        },
      }),
    ),
    ui.settingsRow(
      { id: "fuel-language", title: t(lang, "language") },
      ui.select({
        key: "fuel-select-language",
        label: t(lang, "language"),
        value: config.display.language,
        options: [
          { value: "auto", label: "Auto" },
          { value: "ru", label: "RU" },
          { value: "en", label: "EN" },
        ],
        onChange: (ev) => {
          if (ev && ev.value) onUpdateConfig({ display: { language: ev.value } });
        },
      }),
    ),
    ui.settingsRow(
      { id: "fuel-refresh-seconds", title: t(lang, "refreshSec") },
      ui.select({
        key: "fuel-select-refresh",
        label: t(lang, "refreshSec"),
        value: String(config.providers.refreshSeconds),
        options: [
          { value: "15", label: "15s" },
          { value: "30", label: "30s" },
          { value: "60", label: "60s" },
          { value: "120", label: "120s" },
          { value: "300", label: "300s" },
        ],
        onChange: (ev) => {
          if (ev && ev.value) {
            onUpdateConfig({ providers: { refreshSeconds: Number(ev.value) || 30 } });
          }
        },
      }),
    ),
    ui.settingsRow(
      { id: "fuel-hide-empty", title: t(lang, "hideWhenEmpty") },
      ui.switch({
        key: "fuel-switch-hide-empty",
        label: t(lang, "hideWhenEmpty"),
        checked: Boolean(config.display.hideWhenEmpty),
        onChange: (ev) => {
          onUpdateConfig({ display: { hideWhenEmpty: ev?.checked === true } });
        },
      }),
    ),
  ];

  const providerRows = orderedProviders.map((p) => {
    const isDetected = detectedIds.has(p.id);
    const enabled = !disabled.has(p.id);
    return ui.settingsRow(
      {
        id: `fuel-prov-${p.id}`,
        title: p.label,
        description: isDetected ? t(lang, "onlyDetected") : undefined,
      },
      ui.switch({
        key: `fuel-switch-prov-${p.id}`,
        label: p.label,
        checked: enabled,
        onChange: (ev) => {
          const nextChecked = ev?.checked === true;
          if (typeof onToggleProvider === "function") {
            onToggleProvider(p.id, nextChecked);
          } else {
            const cur = Array.isArray(config.providers.disabled) ? config.providers.disabled : [];
            const next = nextChecked ? cur.filter((x) => x !== p.id) : cur.includes(p.id) ? cur.slice() : cur.concat([p.id]);
            onUpdateConfig({ providers: { disabled: next } });
          }
        },
      }),
    );
  });

  const quickActions = [
    ui.button({
      key: "fuel-set-enable-all",
      text: t(lang, "enableAll"),
      size: "small",
      variant: "ghost",
      onPress: () => onUpdateConfig({ providers: { disabled: [] } }),
    }),
  ];
  if (detectedIds.size > 0) {
    quickActions.push(
      ui.button({
        key: "fuel-set-only-detected",
        text: t(lang, "onlyDetected"),
        size: "small",
        variant: "ghost",
        onPress: () => {
          const next = PROVIDERS.filter((p) => !detectedIds.has(p.id)).map((p) => p.id);
          onUpdateConfig({ providers: { disabled: next } });
        },
      }),
    );
  }

  return ui.col({ w: "full", pad: 16, gap: 16 }, [
    ui.settingsList({ key: "fuel-settings-general" }, generalRows),
    ui.row({ w: "full", align: "center", gap: 6 }, [
      ui.text(t(lang, "providersList"), { size: 13, weight: "semibold", color: "text-base" }),
      ui.spacer(),
      ...quickActions,
    ]),
    ui.settingsList({ key: "fuel-settings-providers" }, providerRows),
    ui.row({ w: "full", align: "center" }, [
      ui.spacer(),
      ui.button({
        key: "fuel-set-reset",
        text: t(lang, "resetDefaults"),
        size: "small",
        variant: "outline",
        onPress: view.Handler(onResetConfig),
      }),
    ]),
  ]);
}

module.exports = {
  toneFor,
  colorFor,
  renderHeaderSlot,
  renderBottomSlot,
  renderPopover,
  renderDialog,
  renderSettings,
};

  },
  "src/rune/init.js": function(module, exports, __req, require) {
"use strict";

const plugin = require("@opencode/plugin");
const { cloneDefaults, normalizeConfig } = __req("src/config.js");
const { displayPercent, resolveLang, severity, t } = __req("src/format.js");
const { redact } = __req("src/http.js");
const { fetchAllProviders, matchProviderForModel } = __req("src/providers/index.js");
const {
  renderBottomSlot,
  renderDialog,
  renderHeaderSlot,
  renderPopover,
  renderSettings,
} = __req("src/rune/view.js");

function mergeConfigPatch(base, patch) {
  if (!patch || typeof patch !== "object") return base;
  const out = {
    version: 1,
    display: { ...base.display, ...(patch.display || {}) },
    colors: { ...base.colors, ...(patch.colors || {}) },
    providers: { ...base.providers, ...(patch.providers || {}) },
  };
  return normalizeConfig(out);
}

function pickActiveProvider(snapshot, config, currentModel) {
  const providers = Array.isArray(snapshot?.providers) ? snapshot.providers : [];
  if (providers.length === 0) return undefined;
  const pinned = config.providers.active;
  if (pinned && pinned !== "auto") {
    return providers.find((p) => p.id === pinned) ?? providers[0];
  }
  const provId = currentModel?.providerId || currentModel?.providerID;
  if (provId) {
    const matched = matchProviderForModel(provId, currentModel?.modelId || currentModel?.modelID);
    if (matched) {
      const found = providers.find((p) => p.id === matched.id);
      if (found) return found;
    }
  }
  return providers.find((p) => p.id === "opencode-go") ?? providers[0];
}

function selectSummaryMetrics(provider, config) {
  const list = Array.isArray(provider?.metrics) ? provider.metrics : [];
  const allowed = new Set(config.display.windows || []);
  const quotas = list.filter((m) => m.kind === "quota" && (!m.window || allowed.has(m.window)));
  if (quotas.length > 0) return quotas;
  const other = list.filter((m) => m.kind === "balance" || m.kind === "status");
  return other.length > 0 ? other.slice(0, 2) : list.slice(0, 3);
}

function formatSummaryLabel(provider, config) {
  if (!provider) return "Fuel";
  const metrics = selectSummaryMetrics(provider, config);
  if (metrics.length === 0) return provider.label;
  const shortName = provider.shortLabel || provider.label;
  const parts = metrics.map((m) => {
    if (m.kind === "quota" && typeof m.used === "number") {
      return `${m.label} ${Math.round(displayPercent(m.used, config.display.mode))}%`;
    }
    const textVal = String(m.text || m.label || "");
    if (shortName && textVal && !textVal.toLowerCase().includes(shortName.toLowerCase())) {
      return `${shortName} · ${textVal}`;
    }
    return textVal || shortName;
  });
  return parts.join(" · ");
}

function worstTone(provider, config) {
  const metrics = selectSummaryMetrics(provider, config);
  const maxUsed = metrics.reduce(
    (max, m) => (m.kind === "quota" && typeof m.used === "number" ? Math.max(max, m.used) : max),
    0,
  );
  const sev = severity(maxUsed, config.colors);
  return sev === "danger" ? "danger" : sev === "warning" ? "warning" : "success";
}

module.exports = plugin.defineWindow((ctx) => {
  const Server = ctx.GetService("Server");
  const Http = ctx.GetService("Http");
  const Store = ctx.GetService("Store");
  const Composer = ctx.GetService("Composer");
  const Dialog = ctx.GetService("Dialog");
  const Popover = ctx.GetService("Popover");
  const Layout = ctx.GetService("Layout");
  const I18n = ctx.GetService("I18n");
  const Models = ctx.GetService("Models");
  const Sessions = ctx.GetService("Sessions");
  const Theme = ctx.GetService("Theme");

  const configStore = Store.Value("config", cloneDefaults());
  const changed = ctx.CreateSignal();
  const lastById = new Map();
  const knownDetected = Object.create(null);

  let config = normalizeConfig(configStore.Get());
  let snapshot = { providers: [], updatedAt: 0 };
  let refreshing = false;
  let pending = null;
  let lastFetchAt = 0;
  let pollId = null;

  function getLang() {
    let hostLoc;
    try {
      hostLoc = I18n?.Locale?.()?.id;
    } catch {}
    return resolveLang(config.display.language, hostLoc);
  }

  function getModel() {
    try {
      return Composer?.Model?.() || null;
    } catch {
      return null;
    }
  }

  function notify() {
    changed.Fire();
  }

  function updateConfig(patch) {
    config = mergeConfigPatch(config, patch);
    try {
      configStore.Set(config);
    } catch (err) {
      console.warn("[opencode-fuel] configStore.Set failed:", err);
    }
    restartTimer();
    notify();
    if (patch && patch.providers) {
      void refresh(true);
    }
  }

  function toggleProvider(id, enabled) {
    const cur = Array.isArray(config.providers.disabled) ? config.providers.disabled : [];
    const next = enabled
      ? cur.filter((x) => x !== id)
      : cur.includes(id)
        ? cur.slice()
        : cur.concat([id]);
    updateConfig({ providers: { disabled: next } });
  }

  function resetConfig() {
    config = cloneDefaults();
    try {
      configStore.Set(config);
    } catch (err) {
      console.warn("[opencode-fuel] configStore.Set reset failed:", err);
    }
    restartTimer();
    notify();
    void refresh(true);
  }

  function openSettings() {
    try {
      Popover?.Close?.();
    } catch {}
    try {
      Dialog?.Close?.();
    } catch {}
    try {
      Layout?.OpenSettings?.("opencode-fuel");
    } catch {}
  }

  async function requestJson(url, opts = {}) {
    const { method = "GET", headers = {}, body, timeoutMs = 8000, secrets = [] } = opts;
    try {
      const res = await Http.FetchAsync({
        url,
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
        timeout: Math.max(1, Math.ceil(timeoutMs / 1000)),
      });
      const retryAfter = res?.headers?.["retry-after"] ?? res?.headers?.["Retry-After"];
      if (!res || !res.ok) {
        const rawErr = res?.error || String(res?.text || "").replace(/\s+/g, " ").trim().slice(0, 140);
        const snippet = redact(rawErr, secrets);
        const status = res?.status || 0;
        return {
          ok: false,
          status,
          retryAfter,
          error: snippet ? `HTTP ${status}: ${snippet}` : `HTTP ${status}`,
        };
      }
      if (res.json !== undefined) {
        return { ok: true, status: res.status, json: res.json, headers: res.headers };
      }
      try {
        const parsed = res.text ? JSON.parse(res.text) : {};
        return { ok: true, status: res.status, json: parsed, headers: res.headers };
      } catch {
        return { ok: false, status: res.status, error: "Invalid JSON response" };
      }
    } catch (err) {
      const msg = redact(err instanceof Error ? `${err.name}: ${err.message}` : String(err), secrets);
      return { ok: false, error: msg };
    }
  }

  async function readCreds() {
    const res = await Server.RequestAsync("GET", "/api/credential", null, { timeout: 6 });
    if (!res || !res.ok) {
      throw new Error(`credential list ${res?.status ?? 0}`);
    }
    const body = res.json;
    return Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
  }

  async function refresh(force = false) {
    if (!Server?.IsLive?.()) return snapshot;
    const now = Date.now();
    const cacheMs = Math.min(20_000, (config.providers.refreshSeconds || 30) * 1000);
    if (!force && lastFetchAt > 0 && now - lastFetchAt < (snapshot.error ? 5000 : cacheMs)) {
      return snapshot;
    }

    if (!pending) {
      refreshing = true;
      notify();
      pending = (async () => {
        try {
          const creds = await readCreds();
          const result = await fetchAllProviders({
            ctx: { log: { write() {} } },
            config,
            creds,
            requestJson,
            lastById,
            env: {},
            now: Date.now(),
          });
          for (let i = 0; i < result.providers.length; i++) {
            const p = result.providers[i];
            if (p && p.id) knownDetected[p.id] = true;
          }
          snapshot = { providers: result.providers, updatedAt: result.updatedAt };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const prevProviders = [];
          lastById.forEach((v) => prevProviders.push(v));
          snapshot = {
            providers: prevProviders,
            updatedAt: Date.now(),
            error: msg,
          };
        } finally {
          lastFetchAt = Date.now();
          refreshing = false;
          pending = null;
          notify();
        }
        return snapshot;
      })();
    }
    return await pending;
  }

  function restartTimer() {
    if (pollId != null && typeof clearInterval === "function") {
      clearInterval(pollId);
      pollId = null;
    }
    if (typeof setInterval === "function") {
      const ms = Math.max(15_000, (config.providers.refreshSeconds || 30) * 1000);
      pollId = setInterval(() => void refresh(false), ms);
    }
  }

  function isNarrow() {
    try {
      return Boolean(Layout?.Narrow?.());
    } catch {
      return false;
    }
  }

  function showHeader() {
    const p = config.display.placement;
    return (p === "header" || p === "both") && !isNarrow();
  }

  function showBottom() {
    return config.display.placement === "bottom";
  }

  function showPill() {
    const p = config.display.placement;
    return (
      p === "auto" ||
      p === "pill" ||
      p === "composer" ||
      p === "both" ||
      (p === "header" && isNarrow())
    );
  }

  function showTitlebar() {
    const p = config.display.placement;
    return p === "titlebar" || p === "both";
  }

  function memoKey(prefix, extra = "") {
    let themeId = "";
    try {
      themeId = Theme?.Current?.()?.id || "";
    } catch {}
    const modelProv = getModel()?.providerId || getModel()?.providerID || "";
    const widthFlag = isNarrow() ? "n" : "w";
    const disabledKey = Array.isArray(config.providers.disabled)
      ? config.providers.disabled.join(",")
      : "";
    return `${prefix}:${changed.Version()}:${configStore.Version()}:${refreshing ? 1 : 0}:${themeId}:${getLang()}:${modelProv}:${widthFlag}:${config.display.placement}:${disabledKey}:${extra}`;
  }

  function toggleHeaderPopover() {
    try {
      Popover?.Toggle?.({
        id: "fuel",
        anchorKey: "session-header-anchor",
        triggerKey: "fuel-header-trigger",
        side: "bottom",
        align: "end",
        gap: 8,
      });
    } catch (err) {
      console.warn("[opencode-fuel] Popover.Toggle failed:", err);
    }
  }

  function toggleBottomPopover() {
    try {
      Popover?.Toggle?.({
        id: "fuel",
        anchorKey: "fuel-bottom-trigger",
        triggerKey: "fuel-bottom-trigger",
        side: "top",
        align: "end",
        gap: 6,
      });
    } catch (err) {
      console.warn("[opencode-fuel] Popover.Toggle bottom failed:", err);
    }
  }

  if (typeof ctx.AddPopover === "function") {
    ctx.AddPopover({
      id: "fuel",
      title: "OpenCode Fuel",
      width: 320,
      render: (view) =>
        view.Memo("fuel-popover", memoKey("pop"), () =>
          renderPopover(view, {
            snapshot,
            config,
            lang: getLang(),
            refreshing,
            framed: true,
            onRefresh: () => void refresh(true),
            onOpenSettings: openSettings,
          }),
        ),
    });
  }

  if (typeof ctx.AddSlot === "function") {
    ctx.AddSlot({
      id: "header",
      at: "session.header",
      order: 5,
      render: (view, props) => {
        if (!showHeader()) return null;
        const compact = Boolean(props?.compact);
        return view.Memo("fuel-header", memoKey("hdr", compact ? "c" : "f"), () =>
          renderHeaderSlot(view, {
            provider: pickActiveProvider(snapshot, config, getModel()),
            config,
            lang: getLang(),
            compact,
            onTogglePopover: toggleHeaderPopover,
          }),
        );
      },
    });

    ctx.AddSlot({
      id: "bottom",
      at: "window.bottom",
      order: 50,
      render: (view, props) => {
        if (!showBottom()) return null;
        const hasSession = Boolean(props?.sessionId);
        return view.Memo("fuel-bottom", memoKey("btm", hasSession ? "s" : "d"), () =>
          renderBottomSlot(view, {
            provider: pickActiveProvider(snapshot, config, getModel()),
            config,
            lang: getLang(),
            onTogglePopover: toggleBottomPopover,
          }),
        );
      },
    });
  }

  ctx.AddComposerPill({
    id: "fuel",
    order: 50,
    show: () => {
      if (!showPill()) return null;
      const provider = pickActiveProvider(snapshot, config, getModel());
      if (config.display.hideWhenEmpty && (!provider || !provider.metrics?.length)) return null;
      return {
        label: formatSummaryLabel(provider, config),
        icon: "fuel",
        tone: worstTone(provider, config),
        title: provider ? `${provider.label} · OpenCode Fuel` : "OpenCode Fuel",
      };
    },
    renderMenu: (view) =>
      view.Memo("fuel-popover", memoKey("pop"), () =>
        renderPopover(view, {
          snapshot,
          config,
          lang: getLang(),
          refreshing,
          framed: false,
          onRefresh: () => void refresh(true),
          onOpenSettings: openSettings,
        }),
      ),
  });

  ctx.AddTitlebarItem({
    id: "fuel",
    show: () => {
      if (!showTitlebar()) return null;
      const provider = pickActiveProvider(snapshot, config, getModel());
      if (config.display.hideWhenEmpty && (!provider || !provider.metrics?.length)) return null;
      return {
        label: formatSummaryLabel(provider, config),
        icon: "fuel",
        title: provider ? `${provider.label} · OpenCode Fuel` : "OpenCode Fuel",
        busy: refreshing,
      };
    },
    run: () => {
      try {
        Dialog?.Open?.("main");
      } catch {}
    },
  });

  ctx.AddDialog({
    id: "main",
    title: "OpenCode Fuel",
    size: "normal",
    render: (view) =>
      view.Memo("fuel-dialog", memoKey("dlg"), () =>
        renderDialog(view, {
          snapshot,
          config,
          lang: getLang(),
          refreshing,
          onRefresh: () => void refresh(true),
          onOpenSettings: openSettings,
        }),
      ),
  });

  ctx.AddSettingsPage({
    id: "opencode-fuel",
    title: "OpenCode Fuel",
    icon: "fuel",
    render: (view) =>
      view.Memo("fuel-settings", memoKey("set"), () =>
        renderSettings(view, {
          snapshot,
          knownDetectedIds: Object.keys(knownDetected),
          config,
          lang: getLang(),
          onUpdateConfig: updateConfig,
          onToggleProvider: toggleProvider,
          onResetConfig: resetConfig,
        }),
      ),
  });

  ctx.AddCommand({
    id: "open",
    title: "OpenCode Fuel",
    description: "View multi-provider quota and balance status",
    slash: { name: "fuel" },
    run: () => {
      try {
        Dialog?.Open?.("main");
      } catch {}
      void refresh(true);
    },
  });

  if (configStore.Changed?.Connect) {
    configStore.Changed.Connect(() => {
      config = normalizeConfig(configStore.Get());
      restartTimer();
      notify();
    });
  }
  Server?.Connected?.Connect?.(() => void refresh(true));
  Server?.OnEvent?.("credential.updated")?.Connect?.(() => void refresh(true));
  Server?.OnEvent?.("credential.switched")?.Connect?.(() => void refresh(true));
  Server?.OnEvent?.("session.execution.succeeded")?.Connect?.(() => void refresh(false));
  Models?.Changed?.Connect?.(() => notify());
  Sessions?.RoutedChanged?.Connect?.(() => notify());
  I18n?.Changed?.Connect?.(() => notify());

  restartTimer();
  void refresh(true);

  ctx.Disposing?.Connect?.(() => {
    if (pollId != null && typeof clearInterval === "function") {
      clearInterval(pollId);
      pollId = null;
    }
  });
});

  },
};
const __cache = Object.create(null);
function __req(id) {
  if (__cache[id]) return __cache[id].exports;
  const factory = __modules[id];
  if (!factory) throw new Error("Unknown bundled module: " + id);
  const mod = { exports: {} };
  __cache[id] = mod;
  factory(mod, mod.exports, __req, require);
  return mod.exports;
}
module.exports = __req("src/rune/init.js");

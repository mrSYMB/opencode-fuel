// opencode-fuel v1.1.5 — OpenCode Desktop (Electron) bundle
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
  "src/schema.js": function(module, exports, __req, require) {
"use strict";

const { Ipc } = require("@opencode/plugin/gui");
const { Schema } = require("effect");

const Metric = Schema.Struct({
  key: Schema.String,
  label: Schema.String,
  title: Schema.String,
  kind: Schema.String,
  used: Schema.optional(Schema.Number),
  text: Schema.optional(Schema.String),
  detail: Schema.optional(Schema.String),
  reset: Schema.optional(Schema.Number),
  window: Schema.optional(Schema.String),
});

const ProviderState = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  status: Schema.String,
  metrics: Schema.Array(Metric),
  error: Schema.optional(Schema.String),
  updatedAt: Schema.Number,
});

const SnapshotPayload = Schema.Struct({
  providers: Schema.Array(ProviderState),
  updatedAt: Schema.Number,
  error: Schema.optional(Schema.String),
});

const SnapshotInput = Schema.Struct({
  force: Schema.optional(Schema.Boolean),
});

const SaveConfigInput = Schema.Struct({
  json: Schema.String,
});

const ConfigOutput = Schema.Struct({
  json: Schema.String,
});

let cachedIpc;

/**
 * Returns the memoized IPC contract scoped to the host-assigned plugin id.
 * @param {{ id?: string }} [ctx]
 */
function createFuelIpc(ctx) {
  if (!cachedIpc) {
    const base = ctx && typeof ctx.id === "string" && ctx.id ? ctx.id : "opencode-fuel";
    cachedIpc = Ipc.define({
      id: `${base}.fuel`,
      methods: {
        snapshot: { input: SnapshotInput, output: SnapshotPayload },
        getConfig: { output: ConfigOutput },
        saveConfig: { input: SaveConfigInput, output: ConfigOutput },
      },
    });
  }
  return cachedIpc;
}

module.exports = {
  Metric,
  ProviderState,
  SnapshotPayload,
  SnapshotInput,
  SaveConfigInput,
  ConfigOutput,
  createFuelIpc,
};

  },
  "src/ui/indicators.js": function(module, exports, __req, require) {
"use strict";

const { clamp, displayPercent, formatReset, severity, t } = __req("src/format.js");

const DEFAULT_FALLBACK_METRICS = [
  { key: "five_hour", label: "5h", title: "5-hour", kind: "quota" },
  { key: "week", label: "w", title: "Weekly", kind: "quota" },
  { key: "month", label: "m", title: "Monthly", kind: "quota" },
];

const SIZE_PX = { sm: 24, md: 28, lg: 32 };
const SVG_PX = { sm: 22, md: 26, lg: 30 };

function selectDisplayMetrics(provider, config) {
  if (!provider || !Array.isArray(provider.metrics) || provider.metrics.length === 0) {
    return DEFAULT_FALLBACK_METRICS;
  }
  const allowed = new Set(config.display.windows || []);
  const quotas = provider.metrics.filter(
    (m) => m.kind === "quota" && (!m.window || allowed.has(m.window)),
  );
  if (quotas.length > 0) return quotas;
  const balances = provider.metrics.filter((m) => m.kind === "balance" || m.kind === "status");
  return balances.length > 0 ? balances.slice(0, 2) : provider.metrics.slice(0, 3);
}

function buildTooltip(provider, metric, config, lang) {
  const prefix = provider ? `${provider.label} · ` : "";
  if (metric.kind === "balance" || metric.kind === "status") {
    const val = metric.text || t(lang, "noData");
    const detail = metric.detail ? ` (${metric.detail})` : "";
    const stale = provider?.error ? ` · ${t(lang, "stale")}` : "";
    return `${prefix}${metric.title}: ${val}${detail}${stale}`;
  }
  if (typeof metric.used !== "number") {
    return `${prefix}${metric.title}: ${t(lang, "noData")}`;
  }
  const pct = Math.round(displayPercent(metric.used, config.display.mode));
  const word = config.display.mode === "remaining" ? t(lang, "remaining") : t(lang, "used");
  const resetStr = metric.reset ? formatReset(metric.reset, config.display.resetFormat, lang) : "";
  const resetPart = resetStr ? ` · ${t(lang, "reset")} ${resetStr}` : "";
  const stale = provider?.error ? ` · ${t(lang, "stale")}` : "";
  return `${prefix}${metric.title}: ${pct}% ${word}${resetPart}${stale}`;
}

function renderKeyFor(provider, metrics, config, lang) {
  const parts = [
    provider?.id || "none",
    provider?.error ? "1" : "0",
    config.display.mode,
    config.display.style,
    config.display.size,
    config.display.strokeWidth,
    config.display.resetFormat,
    config.colors.useTheme ? "t" : `${config.colors.good},${config.colors.warning},${config.colors.danger}`,
    `${config.colors.warningAt}:${config.colors.dangerAt}`,
    lang,
    ...metrics.map((m) => `${m.key}:${m.kind}:${m.used ?? ""}:${m.text ?? ""}:${m.reset ?? ""}`),
  ];
  return parts.join("|");
}

function applyColorVars(wrap, colors) {
  if (colors.useTheme) {
    wrap.style.removeProperty("--of-good");
    wrap.style.removeProperty("--of-warning");
    wrap.style.removeProperty("--of-danger");
  } else {
    wrap.style.setProperty("--of-good", colors.good);
    wrap.style.setProperty("--of-warning", colors.warning);
    wrap.style.setProperty("--of-danger", colors.danger);
  }
}

function createMetricButton(metric, style, size, strokeWidth, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.dataset.key = metric.key;
  btn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    onClick(btn);
  });

  if (metric.kind === "balance" || metric.kind === "status") {
    btn.className = "of-btn of-btn--pill";
    btn.innerHTML = `<span class="of-dot"></span><span class="of-pill-text"></span>`;
    return btn;
  }

  if (style === "bars") {
    btn.className = "of-btn of-btn--bar";
    btn.innerHTML = `<span class="of-bar-label"></span><span class="of-bar-track"><span class="of-bar-fill"></span></span>`;
    return btn;
  }

  if (style === "text") {
    btn.className = "of-btn of-btn--text";
    btn.innerHTML = `<span class="of-dot"></span><span class="of-text-val"></span>`;
    return btn;
  }

  const box = SIZE_PX[size] || 28;
  const svgBox = SVG_PX[size] || 26;
  btn.className = "of-btn of-btn--ring";
  btn.style.cssText = `width:${box}px;height:${box}px;padding:0;border:0;flex:none`;
  btn.innerHTML = `
    <svg viewBox="0 0 20 20" width="${svgBox}" height="${svgBox}" aria-hidden="true">
      <circle class="of-track" cx="10" cy="10" r="8" stroke-width="${strokeWidth}"></circle>
      <circle class="of-fill" cx="10" cy="10" r="8" pathLength="100" stroke-width="${strokeWidth}"></circle>
      <text class="of-label" x="10" y="10.4" font-size="7.2" text-anchor="middle" dominant-baseline="middle"></text>
    </svg>
  `;
  return btn;
}

/**
 * Paints indicators into `wrap` only when the render fingerprint actually changed.
 */
function paintWrap(wrap, provider, config, lang, onClick) {
  const metrics = selectDisplayMetrics(provider, config);
  const nextKey = renderKeyFor(provider, metrics, config, lang);
  if (wrap.dataset.renderKey === nextKey) return;
  wrap.dataset.renderKey = nextKey;

  wrap.dataset.size = config.display.size;
  applyColorVars(wrap, config.colors);

  const shapeSig = `${config.display.style}:${config.display.size}:${config.display.strokeWidth}:${metrics.map((m) => `${m.key}:${m.kind}`).join(",")}`;
  if (wrap.dataset.shapeSig !== shapeSig) {
    wrap.dataset.shapeSig = shapeSig;
    wrap.textContent = "";
    for (const m of metrics) {
      wrap.append(
        createMetricButton(m, config.display.style, config.display.size, config.display.strokeWidth, onClick),
      );
    }
  }

  const buttons = wrap.querySelectorAll(".of-btn");
  metrics.forEach((m, idx) => {
    const btn = buttons[idx];
    if (!btn) return;
    const tip = buildTooltip(provider, m, config, lang);
    btn.title = tip;
    btn.setAttribute("aria-label", tip);
    if (provider?.error) btn.dataset.stale = "true";
    else delete btn.dataset.stale;

    if (m.kind === "balance" || m.kind === "status") {
      btn.dataset.level = m.kind === "status" && !provider?.metrics?.length ? "none" : "good";
      const txt = btn.querySelector(".of-pill-text");
      if (txt) txt.textContent = m.text || m.label;
      return;
    }

    if (typeof m.used !== "number") {
      btn.dataset.level = "none";
      const fill = btn.querySelector(".of-fill");
      if (fill) {
        fill.style.strokeDashoffset = "100";
        fill.style.opacity = "0";
      }
      const lbl = btn.querySelector(".of-label");
      if (lbl) lbl.textContent = m.label;
      const bar = btn.querySelector(".of-bar-fill");
      if (bar) bar.style.width = "0%";
      const bLbl = btn.querySelector(".of-bar-label");
      if (bLbl) bLbl.textContent = m.label;
      const tVal = btn.querySelector(".of-text-val");
      if (tVal) tVal.textContent = `${m.label} --`;
      return;
    }

    const used = clamp(m.used);
    const shown = Math.round(displayPercent(used, config.display.mode));
    btn.dataset.level = severity(used, config.colors);

    if (config.display.style === "bars") {
      const bar = btn.querySelector(".of-bar-fill");
      const bLbl = btn.querySelector(".of-bar-label");
      if (bar) bar.style.width = `${shown}%`;
      if (bLbl) bLbl.textContent = `${m.label} ${shown}%`;
    } else if (config.display.style === "text") {
      const tVal = btn.querySelector(".of-text-val");
      if (tVal) tVal.textContent = `${m.label} ${shown}%`;
    } else {
      const fill = btn.querySelector(".of-fill");
      const lbl = btn.querySelector(".of-label");
      if (fill) {
        fill.style.strokeDashoffset = String(100 - shown);
        fill.style.opacity = shown <= 0 ? "0" : "";
      }
      if (lbl) lbl.textContent = m.label;
    }
  });
}

module.exports = {
  selectDisplayMetrics,
  buildTooltip,
  paintWrap,
};

  },
  "src/ui/popover.js": function(module, exports, __req, require) {
"use strict";

const { cloneDefaults } = __req("src/config.js");
const { displayPercent, formatReset, formatUpdatedAgo, severity, t } = __req("src/format.js");
const { PROVIDERS } = __req("src/providers/index.js");

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeSegmented(options, current, onPick) {
  const seg = el("div", "of-seg");
  for (const [val, label] of options) {
    const btn = el("button", "", label);
    btn.type = "button";
    btn.dataset.active = String(current === val);
    btn.addEventListener("click", () => onPick(val));
    seg.append(btn);
  }
  return seg;
}

function createPopoverController({ onRefresh, onSaveConfig }) {
  let root = null;
  let anchorEl = null;
  let tab = "status";
  let refreshing = false;
  let latestSnapshot = { providers: [], updatedAt: 0 };
  let latestConfig = cloneDefaults();
  let latestLang = "en";

  function close() {
    if (!root) return;
    root.remove();
    root = null;
    anchorEl = null;
    document.removeEventListener("pointerdown", onOutside, true);
    document.removeEventListener("keydown", onKey);
  }

  function onOutside(ev) {
    if (!root) return;
    if (root.contains(ev.target) || (anchorEl && anchorEl.contains(ev.target))) return;
    close();
  }

  function onKey(ev) {
    if (ev.key === "Escape") close();
  }

  function position() {
    if (!root || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const popRect = root.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = rect.left + rect.width / 2 - popRect.width / 2;
    left = Math.max(8, Math.min(vw - popRect.width - 8, left));
    let top = rect.top - popRect.height - 8;
    if (top < 8) top = Math.min(vh - popRect.height - 8, rect.bottom + 8);
    root.style.left = `${Math.round(left)}px`;
    root.style.top = `${Math.round(top)}px`;
  }

  function renderStatus(body) {
    const providers = latestSnapshot.providers || [];
    if (providers.length === 0) {
      const empty = el("div", "of-empty");
      empty.append(el("div", "", t(latestLang, "emptyTitle")));
      empty.append(el("div", "of-metric-meta", t(latestLang, "emptyHint")));
      body.append(empty);
      return;
    }

    const pinned = latestConfig.providers.active;
    for (const p of providers) {
      const card = el("div", "of-card");
      const head = el("div", "of-card-head");
      head.append(el("span", "of-card-name", p.label));
      if (pinned && pinned !== "auto" && pinned === p.id) {
        const badge = el("span", "of-badge", t(latestLang, "shownInComposer"));
        badge.dataset.pinned = "true";
        head.append(badge);
      }
      card.append(head);

      for (const m of p.metrics || []) {
        const row = el("div", "of-metric-row");
        const top = el("div", "of-metric-top");
        top.append(el("span", "", m.title));

        if (m.kind === "quota" && typeof m.used === "number") {
          const shown = Math.round(displayPercent(m.used, latestConfig.display.mode));
          const word =
            latestConfig.display.mode === "remaining"
              ? t(latestLang, "remaining")
              : t(latestLang, "used");
          const reset = m.reset
            ? ` · ${formatReset(m.reset, latestConfig.display.resetFormat, latestLang)}`
            : "";
          top.append(el("span", "of-metric-meta", `${shown}% ${word}${reset}`));
          row.append(top);
          const meter = el("div", "of-meter");
          meter.dataset.level = severity(m.used, latestConfig.colors);
          const bar = el("span");
          bar.style.width = `${shown}%`;
          meter.append(bar);
          row.append(meter);
        } else {
          top.append(el("span", "of-metric-meta", m.text || t(latestLang, "noData")));
          row.append(top);
          if (m.detail) row.append(el("div", "of-metric-meta", m.detail));
        }
        card.append(row);
      }

      if (p.error) {
        card.append(el("div", "of-err", p.error));
      }
      body.append(card);
    }
  }

  function addRow(body, label, control) {
    const r = el("div", "of-set-row");
    r.append(el("span", "", label));
    r.append(control);
    body.append(r);
  }

  function renderSettings(body) {
    const cfg = latestConfig;
    const select = el("select", "of-select");
    const autoOpt = el("option", "", t(latestLang, "autoModel"));
    autoOpt.value = "auto";
    select.append(autoOpt);
    const seenIds = new Set(["auto"]);
    for (const p of latestSnapshot.providers || []) {
      seenIds.add(p.id);
      const opt = el("option", "", p.label);
      opt.value = p.id;
      select.append(opt);
    }
    if (cfg.providers.active && !seenIds.has(cfg.providers.active)) {
      const customOpt = el("option", "", cfg.providers.active);
      customOpt.value = cfg.providers.active;
      select.append(customOpt);
    }
    select.value = cfg.providers.active || "auto";
    select.addEventListener("change", () => {
      onSaveConfig({ providers: { active: select.value } });
    });
    addRow(body, t(latestLang, "inComposer"), select);

    addRow(
      body,
      t(latestLang, "mode"),
      makeSegmented(
        [
          ["used", t(latestLang, "modeUsed")],
          ["remaining", t(latestLang, "modeRemaining")],
        ],
        cfg.display.mode,
        (mode) => onSaveConfig({ display: { mode } }),
      ),
    );
    addRow(
      body,
      t(latestLang, "style"),
      makeSegmented(
        [
          ["rings", t(latestLang, "styleRings")],
          ["bars", t(latestLang, "styleBars")],
          ["text", t(latestLang, "styleText")],
        ],
        cfg.display.style,
        (style) => onSaveConfig({ display: { style } }),
      ),
    );
    addRow(
      body,
      t(latestLang, "size"),
      makeSegmented(
        [
          ["sm", "S"],
          ["md", "M"],
          ["lg", "L"],
        ],
        cfg.display.size,
        (size) => onSaveConfig({ display: { size } }),
      ),
    );
    addRow(
      body,
      t(latestLang, "placement"),
      makeSegmented(
        [
          ["auto", t(latestLang, "placeAuto")],
          ["composer", t(latestLang, "placeComposer")],
          ["pill", t(latestLang, "placePill")],
        ],
        cfg.display.placement,
        (placement) => onSaveConfig({ display: { placement } }),
      ),
    );
    addRow(
      body,
      t(latestLang, "resetFormat"),
      makeSegmented(
        [
          ["relative", t(latestLang, "resetRelative")],
          ["datetime", t(latestLang, "resetDatetime")],
        ],
        cfg.display.resetFormat,
        (resetFormat) => onSaveConfig({ display: { resetFormat } }),
      ),
    );
    addRow(
      body,
      t(latestLang, "language"),
      makeSegmented(
        [
          ["auto", "Auto"],
          ["ru", "RU"],
          ["en", "EN"],
        ],
        cfg.display.language,
        (language) => onSaveConfig({ display: { language } }),
      ),
    );
    addRow(
      body,
      t(latestLang, "strokeWidth"),
      makeSegmented(
        [
          [1.4, t(latestLang, "thin")],
          [1.8, t(latestLang, "normal")],
          [2.4, t(latestLang, "bold")],
        ],
        cfg.display.strokeWidth,
        (strokeWidth) => onSaveConfig({ display: { strokeWidth } }),
      ),
    );
    addRow(
      body,
      t(latestLang, "hideWhenEmpty"),
      makeSegmented(
        [
          [false, t(latestLang, "off")],
          [true, t(latestLang, "on")],
        ],
        cfg.display.hideWhenEmpty,
        (hideWhenEmpty) => onSaveConfig({ display: { hideWhenEmpty } }),
      ),
    );
    addRow(
      body,
      t(latestLang, "colors"),
      makeSegmented(
        [
          [true, t(latestLang, "themeColors")],
          [false, t(latestLang, "customColors")],
        ],
        cfg.colors.useTheme,
        (useTheme) => onSaveConfig({ colors: { useTheme } }),
      ),
    );
    if (!cfg.colors.useTheme) {
      const colorRow = el("div", "of-color-row");
      for (const [key, label] of [
        ["good", "OK"],
        ["warning", "Warn"],
        ["danger", "High"],
      ]) {
        const wrap = el("label", "of-color-item");
        const inp = el("input", "of-color");
        inp.type = "color";
        inp.value = cfg.colors[key];
        inp.addEventListener("change", () => onSaveConfig({ colors: { [key]: inp.value } }));
        wrap.append(inp, el("span", "of-metric-meta", label));
        colorRow.append(wrap);
      }
      body.append(colorRow);
    }

    const threshWrap = el("div", "");
    threshWrap.style.cssText = "display:flex;align-items:center;gap:4px";
    const warnIn = el("input", "of-num");
    warnIn.type = "number";
    warnIn.min = "1";
    warnIn.max = "98";
    warnIn.value = String(cfg.colors.warningAt);
    warnIn.addEventListener("change", () =>
      onSaveConfig({ colors: { warningAt: Number(warnIn.value) || 50 } }),
    );
    const dangIn = el("input", "of-num");
    dangIn.type = "number";
    dangIn.min = "2";
    dangIn.max = "100";
    dangIn.value = String(cfg.colors.dangerAt);
    dangIn.addEventListener("change", () =>
      onSaveConfig({ colors: { dangerAt: Number(dangIn.value) || 80 } }),
    );
    threshWrap.append(warnIn, el("span", "", "/"), dangIn);
    addRow(body, t(latestLang, "thresholds"), threshWrap);

    const refIn = el("input", "of-num");
    refIn.type = "number";
    refIn.min = "15";
    refIn.max = "600";
    refIn.value = String(cfg.providers.refreshSeconds);
    refIn.addEventListener("change", () =>
      onSaveConfig({ providers: { refreshSeconds: Number(refIn.value) || 30 } }),
    );
    addRow(body, t(latestLang, "refreshSec"), refIn);

    const winTitle = el("div", "of-metric-meta", t(latestLang, "windows"));
    body.append(winTitle);
    const winChips = el("div", "of-chips");
    const winSet = new Set(cfg.display.windows);
    for (const [key, label] of [
      ["five_hour", "5h"],
      ["week", "w"],
      ["month", "m"],
      ["day", "d"],
    ]) {
      const chip = el("button", "of-chip", label);
      chip.type = "button";
      chip.dataset.active = String(winSet.has(key));
      chip.addEventListener("click", () => {
        const next = new Set(cfg.display.windows);
        if (next.has(key) && next.size > 1) next.delete(key);
        else next.add(key);
        onSaveConfig({ display: { windows: Array.from(next) } });
      });
      winChips.append(chip);
    }
    body.append(winChips);

    const detectedIds = new Set((latestSnapshot.providers || []).map((p) => p.id));
    const provHead = el("div", "of-prov-head");
    provHead.append(el("span", "of-metric-meta", t(latestLang, "providersList")));
    const provQuick = el("div", "of-pop-actions");
    const allBtn = el("button", "of-icon-btn", t(latestLang, "enableAll"));
    allBtn.type = "button";
    allBtn.addEventListener("click", () => onSaveConfig({ providers: { disabled: [] } }));
    provQuick.append(allBtn);
    if (detectedIds.size > 0) {
      const detBtn = el("button", "of-icon-btn", t(latestLang, "onlyDetected"));
      detBtn.type = "button";
      detBtn.addEventListener("click", () => {
        const next = PROVIDERS.filter((p) => !detectedIds.has(p.id)).map((p) => p.id);
        onSaveConfig({ providers: { disabled: next } });
      });
      provQuick.append(detBtn);
    }
    provHead.append(provQuick);
    body.append(provHead);

    const provChips = el("div", "of-chips");
    const disabled = new Set(cfg.providers.disabled);
    const orderedProviders = [
      ...PROVIDERS.filter((p) => detectedIds.has(p.id)),
      ...PROVIDERS.filter((p) => !detectedIds.has(p.id)),
    ];
    for (const p of orderedProviders) {
      const chip = el("button", "of-chip");
      chip.type = "button";
      chip.dataset.active = String(!disabled.has(p.id));
      if (detectedIds.has(p.id)) {
        chip.append(el("span", "of-chip-dot"));
      }
      chip.append(document.createTextNode(p.label));
      chip.addEventListener("click", () => {
        const next = new Set(cfg.providers.disabled);
        if (next.has(p.id)) next.delete(p.id);
        else next.add(p.id);
        onSaveConfig({ providers: { disabled: Array.from(next) } });
      });
      provChips.append(chip);
    }
    body.append(provChips);

    const resetBtn = el("button", "of-icon-btn", t(latestLang, "resetDefaults"));
    resetBtn.type = "button";
    resetBtn.style.alignSelf = "flex-end";
    resetBtn.addEventListener("click", () => onSaveConfig(cloneDefaults()));
    body.append(resetBtn);
  }

  function render(opts = {}) {
    if (!root) return;
    const prevScroll = opts.resetScroll ? 0 : (root.querySelector(".of-pop-body")?.scrollTop ?? 0);
    root.textContent = "";

    const head = el("div", "of-pop-head");
    head.append(el("div", "of-pop-title", "OpenCode Fuel"));

    const actions = el("div", "of-pop-actions");
    const refBtn = el(
      "button",
      "of-icon-btn",
      refreshing ? t(latestLang, "refreshing") : `↻ ${t(latestLang, "refresh")}`,
    );
    refBtn.type = "button";
    refBtn.disabled = refreshing;
    refBtn.addEventListener("click", async () => {
      refreshing = true;
      render();
      try {
        await onRefresh();
      } finally {
        refreshing = false;
        render();
      }
    });

    const setBtn = el(
      "button",
      "of-icon-btn",
      tab === "settings" ? t(latestLang, "back") : "⚙",
    );
    setBtn.type = "button";
    setBtn.title = t(latestLang, "settings");
    setBtn.dataset.active = String(tab === "settings");
    setBtn.addEventListener("click", () => {
      tab = tab === "settings" ? "status" : "settings";
      render({ resetScroll: true });
    });

    actions.append(refBtn, setBtn);
    head.append(actions);

    const body = el("div", "of-pop-body");
    if (tab === "settings") renderSettings(body);
    else renderStatus(body);

    const foot = el("div", "of-pop-foot");
    const ago = formatUpdatedAgo(latestSnapshot.updatedAt, latestLang);
    foot.append(el("span", "", ago || "—"));
    foot.append(el("span", "", latestSnapshot.error ? t(latestLang, "stale") : "OK"));

    root.append(head, body, foot);
    position();
    body.scrollTop = prevScroll;
  }

  return {
    toggle(anchor, snapshot, config, lang) {
      if (root && anchorEl === anchor) {
        close();
        return;
      }
      close();
      anchorEl = anchor;
      latestSnapshot = snapshot;
      latestConfig = config;
      latestLang = lang;
      root = el("div", "of-popover");
      document.body.append(root);
      render({ resetScroll: true });
      document.addEventListener("pointerdown", onOutside, true);
      document.addEventListener("keydown", onKey);
    },
    update(snapshot, config, lang) {
      latestSnapshot = snapshot;
      latestConfig = config;
      latestLang = lang;
      if (root) render();
    },
    close,
  };
}

module.exports = { createPopoverController };

  },
  "src/ui/styles.js": function(module, exports, __req, require) {
"use strict";

const CSS = `
.of-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  flex: 1 1 0;
  margin: 0;
  padding: 0;
}
.of-wrap[data-size="sm"] { gap: 2px; }
.of-wrap[data-size="lg"] { gap: 4px; }

.of-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--v2-text-text-muted, #9aa0a6);
  font: inherit;
  line-height: 1;
  cursor: pointer;
  flex: none;
  transition: background-color 140ms ease, color 140ms ease, opacity 140ms ease;
}
.of-btn:hover, .of-btn:focus-visible {
  color: var(--v2-text-text-base, #e8eaed);
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.08));
  outline: none;
}

.of-btn--ring { width: 28px; height: 28px; }
.of-wrap[data-size="sm"] .of-btn--ring { width: 24px; height: 24px; }
.of-wrap[data-size="lg"] .of-btn--ring { width: 32px; height: 32px; }

.of-btn--ring svg { width: 26px; height: 26px; overflow: visible; }
.of-wrap[data-size="sm"] .of-btn--ring svg { width: 22px; height: 22px; }
.of-wrap[data-size="lg"] .of-btn--ring svg { width: 30px; height: 30px; }

.of-track, .of-fill {
  transform: rotate(-90deg);
  transform-origin: 50% 50%;
}
.of-track {
  fill: none;
  stroke: var(--v2-border-border-strong, color-mix(in srgb, currentColor 18%, transparent));
}
.of-fill {
  fill: none;
  stroke: var(--of-good, var(--v2-state-fg-success, #6bd586));
  stroke-linecap: round;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  transition: stroke-dashoffset 260ms ease, stroke 260ms ease;
}
.of-label {
  fill: currentColor;
  font-family: inherit;
  font-size: 7.2px;
  font-weight: 600;
  letter-spacing: -0.2px;
  pointer-events: none;
  user-select: none;
}

.of-btn--bar {
  flex-direction: column;
  gap: 2px;
  min-width: 28px;
  height: 26px;
  padding: 2px 5px;
}
.of-bar-label {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: -0.2px;
  line-height: 1;
}
.of-bar-track {
  width: 100%;
  height: 3px;
  border-radius: 2px;
  background: var(--v2-border-border-strong, rgba(255, 255, 255, 0.16));
  overflow: hidden;
}
.of-bar-fill {
  height: 100%;
  border-radius: 2px;
  background: var(--of-good, var(--v2-state-fg-success, #6bd586));
  transition: width 260ms ease, background-color 260ms ease;
}

.of-btn--text, .of-btn--pill {
  height: 24px;
  padding: 0 7px;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.12));
  border-radius: 999px;
}
.of-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--of-good, var(--v2-state-fg-success, #6bd586));
  flex: none;
}

.of-btn[data-level="warning"] .of-fill { stroke: var(--of-warning, var(--v2-state-fg-warning, #f2cf76)); }
.of-btn[data-level="warning"] .of-bar-fill,
.of-btn[data-level="warning"] .of-dot { background: var(--of-warning, var(--v2-state-fg-warning, #f2cf76)); }

.of-btn[data-level="danger"] .of-fill { stroke: var(--of-danger, var(--v2-state-fg-danger, #f17471)); }
.of-btn[data-level="danger"] .of-bar-fill,
.of-btn[data-level="danger"] .of-dot { background: var(--of-danger, var(--v2-state-fg-danger, #f17471)); }

.of-btn[data-level="none"] { opacity: 0.45; }
.of-btn[data-level="none"] .of-fill { stroke: currentColor; }

.of-btn[data-stale="true"]::after {
  content: "";
  position: absolute;
  top: 2px;
  right: 2px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--of-warning, var(--v2-state-fg-warning, #f2cf76));
}

.of-popover {
  position: fixed;
  z-index: 9999;
  width: 316px;
  max-width: calc(100vw - 16px);
  max-height: min(460px, calc(100vh - 24px));
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.14));
  background: var(--v2-background-bg-layer-01, #1b1d21);
  color: var(--v2-text-text-base, #e8eaed);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.42);
  font-family: inherit;
  font-size: 12px;
  overflow: hidden;
}
.of-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.1));
}
.of-pop-title {
  font-weight: 600;
  font-size: 12.5px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.of-pop-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}
.of-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  min-width: 24px;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--v2-text-text-muted, #9aa0a6);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.of-icon-btn:hover {
  color: var(--v2-text-text-base, #e8eaed);
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.08));
}
.of-icon-btn[data-active="true"] {
  color: var(--v2-text-text-base, #e8eaed);
  border-color: var(--v2-border-border-strong, rgba(255, 255, 255, 0.16));
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.08));
}
.of-pop-body {
  padding: 10px 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.of-card {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.04));
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.08));
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.of-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.of-card-name {
  font-weight: 600;
  font-size: 12px;
}
.of-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  color: var(--v2-text-text-muted, #9aa0a6);
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.14));
}
.of-badge[data-pinned="true"] {
  color: var(--v2-state-fg-success, #6bd586);
  border-color: var(--v2-state-fg-success, #6bd586);
}
.of-metric-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.of-metric-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
.of-metric-meta {
  color: var(--v2-text-text-muted, #9aa0a6);
  font-size: 10.5px;
}
.of-meter {
  width: 100%;
  height: 4px;
  border-radius: 3px;
  background: var(--v2-border-border-strong, rgba(255, 255, 255, 0.12));
  overflow: hidden;
}
.of-meter > span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--of-good, var(--v2-state-fg-success, #6bd586));
}
.of-meter[data-level="warning"] > span { background: var(--of-warning, var(--v2-state-fg-warning, #f2cf76)); }
.of-meter[data-level="danger"] > span { background: var(--of-danger, var(--v2-state-fg-danger, #f17471)); }

.of-err {
  font-size: 10.5px;
  color: var(--of-danger, var(--v2-state-fg-danger, #f17471));
  word-break: break-word;
}
.of-empty {
  text-align: center;
  padding: 16px 8px;
  color: var(--v2-text-text-muted, #9aa0a6);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.of-set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
.of-seg {
  display: inline-flex;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.14));
  border-radius: 6px;
  overflow: hidden;
}
.of-seg button {
  border: 0;
  background: transparent;
  color: var(--v2-text-text-muted, #9aa0a6);
  font: inherit;
  font-size: 11px;
  padding: 3px 7px;
  cursor: pointer;
}
.of-seg button[data-active="true"] {
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.12));
  color: var(--v2-text-text-base, #e8eaed);
  font-weight: 600;
}
.of-num {
  width: 48px;
  padding: 2px 5px;
  border-radius: 5px;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.16));
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 11px;
  text-align: center;
}
.of-select {
  max-width: 160px;
  padding: 3px 6px;
  border-radius: 6px;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.16));
  background: var(--v2-background-bg-layer-02, #25282e);
  color: var(--v2-text-text-base, #e8eaed);
  font: inherit;
  font-size: 11px;
}
.of-select option {
  background: var(--v2-background-bg-layer-01, #1b1d21);
  color: var(--v2-text-text-base, #e8eaed);
}
.of-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.of-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.14));
  background: transparent;
  color: var(--v2-text-text-muted, #9aa0a6);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.of-chip[data-active="true"] {
  color: var(--v2-text-text-base, #e8eaed);
  border-color: var(--v2-state-fg-success, #6bd586);
}
.of-chip-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--v2-state-fg-success, #6bd586);
  flex: none;
}
.of-prov-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.of-color-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}
.of-color-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}
.of-color {
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.18));
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}
.of-pop-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  font-size: 10.5px;
  color: var(--v2-text-text-muted, #9aa0a6);
  border-top: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.08));
}
`;

module.exports = { CSS };

  },
  "src/ui/renderer.js": function(module, exports, __req, require) {
"use strict";

const gui = require("@opencode/plugin/gui");
const { cloneDefaults, normalizeConfig } = __req("src/config.js");
const { displayPercent, resolveLang, severity, t } = __req("src/format.js");
const { matchProviderForModel } = __req("src/providers/index.js");
const { createFuelIpc } = __req("src/schema.js");
const { paintWrap, selectDisplayMetrics } = __req("src/ui/indicators.js");
const { createPopoverController } = __req("src/ui/popover.js");
const { CSS } = __req("src/ui/styles.js");

const CONTROLS = '[data-slot="composer-controls"]';
const ACTIONS = '[data-slot="composer-actions"]';
const SUBMIT = '[data-action="composer-submit"]';
const ALTERNATE = '[data-action="composer-alternate-delivery"]';
const WRAP_CLASS = "of-wrap";

function pickActiveProvider(snapshot, config, currentModel) {
  const providers = snapshot?.providers || [];
  if (providers.length === 0) return undefined;
  const pinned = config.providers.active;
  if (pinned && pinned !== "auto") {
    return providers.find((p) => p.id === pinned) ?? providers[0];
  }
  if (currentModel?.providerID) {
    const matched = matchProviderForModel(currentModel.providerID, currentModel.modelID);
    if (matched) {
      const found = providers.find((p) => p.id === matched.id);
      if (found) return found;
    }
  }
  return providers.find((p) => p.id === "opencode-go") ?? providers[0];
}

function setupRenderer(ctx) {
  if (gui.Style) ctx.add(gui.Style, CSS);

  let stopped = false;
  let config = cloneDefaults();
  let snapshot = { providers: [], updatedAt: 0 };
  let timer = 0;
  let frame = 0;
  let busy = null;
  let pillFallbackActive = false;

  const wraps = new Map();
  const touched = new Set();

  function getLang() {
    const hostLoc = typeof ctx.locale?.locale === "function" ? ctx.locale.locale() : undefined;
    return resolveLang(config.display.language, hostLoc);
  }

  function getModel() {
    try {
      return ctx.screen?.current?.()?.composer?.model?.();
    } catch {
      return undefined;
    }
  }

  const popover = createPopoverController({
    onRefresh: () => refresh(true),
    onSaveConfig: async (patch) => {
      try {
        const res = await ctx.main(createFuelIpc(ctx)).saveConfig({ json: JSON.stringify(patch) });
        config = normalizeConfig(JSON.parse(res.json));
        repaintAll();
        popover.update(snapshot, config, getLang());
        if (patch && typeof patch === "object" && "providers" in patch) {
          void refresh(true);
        }
      } catch {}
    },
  });

  function repaintAll() {
    const lang = getLang();
    const provider = pickActiveProvider(snapshot, config, getModel());
    const hide = config.display.hideWhenEmpty && (!provider || !provider.metrics?.length);

    for (const wrap of wraps.values()) {
      if (!wrap.isConnected) continue;
      wrap.style.display = hide || config.display.placement === "pill" ? "none" : "flex";
      paintWrap(wrap, provider, config, lang, (btn) => {
        popover.toggle(btn, snapshot, config, getLang());
      });
    }
  }

  async function refresh(force = false) {
    if (stopped) return;
    clearTimeout(timer);
    if (!busy) {
      busy = (async () => {
        try {
          const res = await ctx.main(createFuelIpc(ctx)).snapshot({ force });
          if (res && Array.isArray(res.providers)) {
            snapshot = res;
            repaintAll();
            popover.update(snapshot, config, getLang());
          }
        } catch {}
      })();
      busy.then(
        () => {
          busy = null;
        },
        () => {
          busy = null;
        },
      );
    }
    await busy;
    if (!stopped) {
      const ms = (config.providers.refreshSeconds || 30) * 1000;
      timer = setTimeout(() => void refresh(false), ms);
    }
  }

  function placeGap(controls, wrap) {
    if (wrap.parentElement !== controls.parentElement || wrap.previousElementSibling !== controls) {
      controls.after(wrap);
    }
    if (controls.style.flex !== "0 1 auto") controls.style.flex = "0 1 auto";
    touched.add(controls);

    const alternate = Boolean(controls.parentElement?.querySelector(ALTERNATE));
    const modeKey = `${alternate ? "alt" : "norm"}:${config.display.placement}:${config.display.hideWhenEmpty}`;
    if (wrap.dataset.placeKey !== modeKey) {
      wrap.dataset.placeKey = modeKey;
      wrap.style.visibility = alternate ? "hidden" : "";
      wrap.style.minWidth = alternate ? "0" : "80px";
      wrap.style.flex = "1 1 0";
      wrap.style.marginInlineEnd = "";
    }
  }

  function placeFallback(actions, wrap) {
    if (wrap.parentElement !== actions) {
      const submit = actions.querySelector(SUBMIT);
      actions.insertBefore(wrap, submit ?? actions.firstElementChild ?? null);
    }
    if (wrap.dataset.placeKey !== "fallback") {
      wrap.dataset.placeKey = "fallback";
      wrap.style.visibility = "";
      wrap.style.minWidth = "0";
      wrap.style.flex = "0 0 auto";
      wrap.style.marginInlineEnd = "12px";
    }
  }

  function pruneDuplicates(parent, ownWrap) {
    if (!parent) return;
    for (const orphan of parent.querySelectorAll('[data-slot="opencode-fuel"], [data-slot="opencode-go-rings"]')) {
      if (orphan !== ownWrap) orphan.remove();
    }
  }

  function ensure() {
    if (stopped) return;
    if (config.display.placement === "pill") {
      for (const wrap of wraps.values()) wrap.remove();
      wraps.clear();
      return;
    }

    const controls = Array.from(document.querySelectorAll(CONTROLS));
    const keys = controls.length ? controls : Array.from(document.querySelectorAll(ACTIONS));
    const alive = new Set(keys);
    const lang = getLang();
    const provider = pickActiveProvider(snapshot, config, getModel());

    for (const key of keys) {
      let wrap = wraps.get(key);
      if (!wrap) {
        wrap = document.createElement("div");
        wrap.className = WRAP_CLASS;
        wrap.dataset.slot = "opencode-fuel";
        wraps.set(key, wrap);
      }
      pruneDuplicates(key.parentElement, wrap);
      if (controls.length) placeGap(key, wrap);
      else placeFallback(key, wrap);

      const hide = config.display.hideWhenEmpty && (!provider || !provider.metrics?.length);
      wrap.style.display = hide ? "none" : "flex";
      paintWrap(wrap, provider, config, lang, (btn) => {
        popover.toggle(btn, snapshot, config, getLang());
      });
    }

    for (const [key, wrap] of wraps) {
      if (alive.has(key) && key.isConnected) continue;
      wrap.remove();
      wraps.delete(key);
    }

    for (const ctrl of touched) {
      if (!ctrl.isConnected) touched.delete(ctrl);
    }
  }

  function scheduleEnsure() {
    if (frame || stopped) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      ensure();
    });
  }

  // Official ComposerPill fallback when placement="pill" or composer DOM anchor is missing.
  if (gui.ComposerPill) {
    try {
      ctx.add(gui.ComposerPill, {
        id: "fuel",
        order: 50,
        show() {
          const usePill =
            config.display.placement === "pill" ||
            (config.display.placement === "auto" && pillFallbackActive && wraps.size === 0);
          if (!usePill) return undefined;
          const provider = pickActiveProvider(snapshot, config, getModel());
          if (config.display.hideWhenEmpty && (!provider || !provider.metrics?.length)) return undefined;

          const lang = getLang();
          const metrics = selectDisplayMetrics(provider, config);
          const labelParts = metrics.map((m) => {
            if (m.kind === "quota" && typeof m.used === "number") {
              return `${m.label} ${Math.round(displayPercent(m.used, config.display.mode))}%`;
            }
            return m.text || m.label;
          });

          const worstUsed = metrics.reduce(
            (max, m) => (m.kind === "quota" && typeof m.used === "number" ? Math.max(max, m.used) : max),
            0,
          );
          const sev = severity(worstUsed, config.colors);
          const tone = sev === "danger" ? "danger" : sev === "warning" ? "warning" : "success";

          const rows = (snapshot.providers || []).map((p) => ({
            id: p.id,
            label: p.label,
            detail: (p.metrics || [])
              .map((m) =>
                m.kind === "quota" && typeof m.used === "number"
                  ? `${m.label} ${Math.round(displayPercent(m.used, config.display.mode))}%`
                  : m.text || "",
              )
              .filter(Boolean)
              .join(" · "),
            run: () => void refresh(true),
          }));
          rows.push({ id: "refresh", label: t(lang, "refresh"), run: () => void refresh(true) });

          return {
            label: `${provider ? provider.label : "Fuel"}: ${labelParts.join(" · ")}`,
            tone,
            rows,
          };
        },
      });
    } catch {}
  }

  if (typeof gui.createEffect === "function") {
    try {
      gui.createEffect(() => {
        getModel();
        repaintAll();
      });
    } catch {}
  }

  for (const orphan of document.querySelectorAll('[data-slot="opencode-fuel"], [data-slot="opencode-go-rings"]')) {
    orphan.remove();
  }

  ensure();
  const observer = new MutationObserver(scheduleEnsure);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  const missingTimer = setTimeout(() => {
    if (!wraps.size && config.display.placement !== "pill") {
      pillFallbackActive = true;
      if (!gui.ComposerPill) {
        console.warn("[opencode-fuel] composer anchor not found");
      }
    }
  }, 3000);

  const onFocus = () => void refresh(false);
  window.addEventListener("focus", onFocus);

  void (async () => {
    try {
      const cfgRes = await ctx.main(createFuelIpc(ctx)).getConfig();
      if (cfgRes?.json) config = normalizeConfig(JSON.parse(cfgRes.json));
    } catch {}
    await refresh(false);
  })();

  return () => {
    stopped = true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    clearTimeout(missingTimer);
    window.removeEventListener("focus", onFocus);
    popover.close();
    for (const ctrl of touched) ctrl.style.flex = "";
    touched.clear();
    for (const wrap of wraps.values()) wrap.remove();
    wraps.clear();
  };
}

module.exports = { setupRenderer, pickActiveProvider };

  },
  "src/index.js": function(module, exports, __req, require) {
"use strict";

const { Plugin } = require("@opencode/plugin/gui");
const { loadConfig, saveConfig } = __req("src/config.js");
const { requestJson } = __req("src/http.js");
const { fetchAllProviders } = __req("src/providers/index.js");
const { createFuelIpc } = __req("src/schema.js");
const { setupRenderer } = __req("src/ui/renderer.js");

const VERSION = "1.0.0";

exports.default = Plugin.define({
  async main(ctx) {
    let config = loadConfig();
    let cached = null;
    let pending = null;
    let announced = false;
    const lastById = new Map();

    ctx.log.write("info", "opencode-fuel: main ready", { version: VERSION });

    async function snapshot(input) {
      const force = Boolean(input?.force);
      const now = Date.now();
      const cacheMs = Math.min(20_000, (config.providers.refreshSeconds || 30) * 1000);
      if (!force && cached && now - cached.at < (cached.value.error ? 5000 : cacheMs)) {
        return cached.value;
      }

      if (!pending) {
        pending = (async () => {
          let value;
          try {
            const result = await fetchAllProviders({
              ctx,
              config,
              requestJson,
              lastById,
            });
            value = { providers: result.providers, updatedAt: result.updatedAt };
            if (!announced) {
              announced = true;
              ctx.log.write("info", "opencode-fuel: snapshot ready", {
                providers: result.providers.length,
              });
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            ctx.log.write("warn", "opencode-fuel: snapshot failed", { error: msg });
            value = {
              providers: Array.from(lastById.values()),
              updatedAt: Date.now(),
              error: msg,
            };
          }
          cached = { at: Date.now(), value };
          pending = null;
          return value;
        })();
      }
      return await pending;
    }

    async function getConfig() {
      config = loadConfig();
      return { json: JSON.stringify(config) };
    }

    async function saveConfigHandler(input) {
      const parsed = JSON.parse(input.json);
      config = saveConfig(parsed);
      cached = null;
      return { json: JSON.stringify(config) };
    }

    ctx.provide(createFuelIpc(ctx), {
      snapshot,
      getConfig,
      saveConfig: saveConfigHandler,
    });
  },

  setup(ctx) {
    return setupRenderer(ctx);
  },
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
module.exports = __req("src/index.js");

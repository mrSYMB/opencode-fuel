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

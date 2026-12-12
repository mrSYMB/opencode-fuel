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

"use strict";

const { clamp, displayPercent, formatReset, severity, t } = require("../format");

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

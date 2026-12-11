"use strict";

const { cloneDefaults } = require("../config");
const { displayPercent, formatReset, formatUpdatedAgo, severity, t } = require("../format");
const { PROVIDERS } = require("../providers");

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

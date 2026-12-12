"use strict";

const ui = require("@opencode/ui");
const { displayPercent, formatReset, formatUpdatedAgo, severity, t } = require("../format");
const { PROVIDERS } = require("../providers");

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

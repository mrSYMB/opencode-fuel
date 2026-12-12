"use strict";

const ui = require("@opencode/ui");
const { displayPercent, formatReset, formatUpdatedAgo, severity, t } = require("../format");
const { PROVIDERS } = require("../providers");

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
      body.push(
        ui.row({ w: "full", align: "center", gap: 8 }, [
          ui.progressCircle({
            percentage: shown,
            size: 22,
            strokeWidth: 2.2,
            track: "surface-3",
            progress: colorFor(m.used, config.colors),
          }),
          ui.col({ grow: 1, minW: 0, gap: 1 }, [
            ui.row({ w: "full", align: "center", gap: 6 }, [
              ui.text(m.title, { size: 12, color: "text-base" }),
              ui.spacer(),
              ui.text(`${shown}% ${word}`, { size: 11, color: "text-muted" }),
            ]),
            reset
              ? ui.text(`${t(lang, "reset")}${reset}`, { size: 10.5, color: "text-faint" })
              : null,
          ]),
        ]),
      );
    } else {
      body.push(
        ui.col({ w: "full", gap: 2 }, [
          ui.row({ w: "full", align: "center", gap: 6 }, [
            ui.text(m.title, { size: 12, color: "text-base" }),
            ui.spacer(),
            ui.badge({ text: m.text || t(lang, "noData") }),
          ]),
          m.detail ? ui.text(m.detail, { size: 10.5, color: "text-faint", wrap: true }) : null,
        ]),
      );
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

function renderPopover(view, { snapshot, config, lang, refreshing, onRefresh, onOpenSettings }) {
  const ago = formatUpdatedAgo(snapshot?.updatedAt, lang) || "—";
  const statusText = snapshot?.error ? t(lang, "stale") : "OK";

  return ui.col({ w: 300, pad: 10, gap: 10 }, [
    ui.row({ w: "full", align: "center", gap: 6 }, [
      ui.text("OpenCode Fuel", { size: 13, weight: "semibold", color: "text-base" }),
      ui.spacer(),
      ui.button({
        text: refreshing ? t(lang, "refreshing") : t(lang, "refresh"),
        size: "small",
        variant: "ghost",
        loading: Boolean(refreshing),
        onPress: view.Handler(onRefresh),
      }),
      ui.button({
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
        text: t(lang, "openSettings"),
        size: "small",
        variant: "outline",
        onPress: view.Handler(onOpenSettings),
      }),
      ui.button({
        text: refreshing ? t(lang, "refreshing") : t(lang, "refresh"),
        size: "small",
        variant: "primary",
        loading: Boolean(refreshing),
        onPress: view.Handler(onRefresh),
      }),
    ]),
  ]);
}

function renderSettings(view, { snapshot, config, lang, onUpdateConfig, onResetConfig }) {
  const detectedIds = new Set((snapshot?.providers || []).map((p) => p.id));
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

  const generalRows = [
    ui.settingsRow(
      { id: "active", title: t(lang, "inComposer") },
      ui.select({
        value: config.providers.active || "auto",
        options: composerOptions,
        onChange: view.Handler((ev) => {
          if (ev && ev.value) onUpdateConfig({ providers: { active: ev.value } });
        }),
      }),
    ),
    ui.settingsRow(
      { id: "placement", title: t(lang, "placement") },
      ui.select({
        value: config.display.placement,
        options: [
          { value: "auto", label: t(lang, "placeAuto") },
          { value: "pill", label: t(lang, "placePill") },
          { value: "titlebar", label: t(lang, "placeTitlebar") },
          { value: "both", label: t(lang, "placeBoth") },
        ],
        onChange: view.Handler((ev) => {
          if (ev && ev.value) onUpdateConfig({ display: { placement: ev.value } });
        }),
      }),
    ),
    ui.settingsRow(
      { id: "mode", title: t(lang, "mode") },
      ui.select({
        value: config.display.mode,
        options: [
          { value: "used", label: t(lang, "modeUsed") },
          { value: "remaining", label: t(lang, "modeRemaining") },
        ],
        onChange: view.Handler((ev) => {
          if (ev && ev.value) onUpdateConfig({ display: { mode: ev.value } });
        }),
      }),
    ),
    ui.settingsRow(
      { id: "resetFormat", title: t(lang, "resetFormat") },
      ui.select({
        value: config.display.resetFormat,
        options: [
          { value: "relative", label: t(lang, "resetRelative") },
          { value: "datetime", label: t(lang, "resetDatetime") },
        ],
        onChange: view.Handler((ev) => {
          if (ev && ev.value) onUpdateConfig({ display: { resetFormat: ev.value } });
        }),
      }),
    ),
    ui.settingsRow(
      { id: "language", title: t(lang, "language") },
      ui.select({
        value: config.display.language,
        options: [
          { value: "auto", label: "Auto" },
          { value: "ru", label: "RU" },
          { value: "en", label: "EN" },
        ],
        onChange: view.Handler((ev) => {
          if (ev && ev.value) onUpdateConfig({ display: { language: ev.value } });
        }),
      }),
    ),
    ui.settingsRow(
      { id: "refreshSeconds", title: t(lang, "refreshSec") },
      ui.select({
        value: String(config.providers.refreshSeconds),
        options: [
          { value: "15", label: "15s" },
          { value: "30", label: "30s" },
          { value: "60", label: "60s" },
          { value: "120", label: "120s" },
          { value: "300", label: "300s" },
        ],
        onChange: view.Handler((ev) => {
          if (ev && ev.value) {
            onUpdateConfig({ providers: { refreshSeconds: Number(ev.value) || 30 } });
          }
        }),
      }),
    ),
    ui.settingsRow(
      { id: "hideWhenEmpty", title: t(lang, "hideWhenEmpty") },
      ui.switch({
        checked: Boolean(config.display.hideWhenEmpty),
        onChange: view.Handler((ev) => {
          onUpdateConfig({ display: { hideWhenEmpty: Boolean(ev?.checked) } });
        }),
      }),
    ),
  ];

  const providerRows = orderedProviders.map((p) => {
    const isDetected = detectedIds.has(p.id);
    const enabled = !disabled.has(p.id);
    return ui.settingsRow(
      {
        id: `prov-${p.id}`,
        title: p.label,
        description: isDetected ? t(lang, "onlyDetected") : undefined,
      },
      ui.switch({
        checked: enabled,
        onChange: view.Handler((ev) => {
          const next = new Set(config.providers.disabled || []);
          if (ev?.checked) next.delete(p.id);
          else next.add(p.id);
          onUpdateConfig({ providers: { disabled: Array.from(next) } });
        }),
      }),
    );
  });

  const quickActions = [
    ui.button({
      text: t(lang, "enableAll"),
      size: "small",
      variant: "ghost",
      onPress: view.Handler(() => onUpdateConfig({ providers: { disabled: [] } })),
    }),
  ];
  if (detectedIds.size > 0) {
    quickActions.push(
      ui.button({
        text: t(lang, "onlyDetected"),
        size: "small",
        variant: "ghost",
        onPress: view.Handler(() => {
          const next = PROVIDERS.filter((p) => !detectedIds.has(p.id)).map((p) => p.id);
          onUpdateConfig({ providers: { disabled: next } });
        }),
      }),
    );
  }

  return ui.col({ w: "full", pad: 16, gap: 16 }, [
    ui.settingsList({}, generalRows),
    ui.row({ w: "full", align: "center", gap: 6 }, [
      ui.text(t(lang, "providersList"), { size: 13, weight: "semibold", color: "text-base" }),
      ui.spacer(),
      ...quickActions,
    ]),
    ui.settingsList({}, providerRows),
    ui.row({ w: "full", align: "center" }, [
      ui.spacer(),
      ui.button({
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
  renderPopover,
  renderDialog,
  renderSettings,
};

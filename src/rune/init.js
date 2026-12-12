"use strict";

const plugin = require("@opencode/plugin");
const { cloneDefaults, normalizeConfig } = require("../config");
const { displayPercent, resolveLang, severity, t } = require("../format");
const { redact } = require("../http");
const { fetchAllProviders, matchProviderForModel } = require("../providers");
const {
  renderBottomSlot,
  renderDialog,
  renderHeaderSlot,
  renderPopover,
  renderSettings,
} = require("./view");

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

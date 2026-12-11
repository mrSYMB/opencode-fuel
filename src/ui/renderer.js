"use strict";

const gui = require("@opencode/plugin/gui");
const { cloneDefaults, normalizeConfig } = require("../config");
const { displayPercent, resolveLang, severity, t } = require("../format");
const { matchProviderForModel } = require("../providers");
const { createFuelIpc } = require("../schema");
const { paintWrap, selectDisplayMetrics } = require("./indicators");
const { createPopoverController } = require("./popover");
const { CSS } = require("./styles");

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

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");

const RUNE_DIR = path.resolve(__dirname, "..", "dist", "rune", "opencode-fuel");

function makeSignal() {
  let ver = 0;
  const listeners = [];
  return {
    Version: () => ver,
    Fire: (...args) => {
      ver++;
      for (const fn of listeners) fn(...args);
    },
    Connect: (fn) => {
      listeners.push(fn);
      return { Dispose: () => {} };
    },
  };
}

function makeUiMock() {
  const mk = (type) => (a, b) => ({ type, props: a, children: b });
  return {
    col: mk("col"),
    row: mk("row"),
    frame: mk("frame"),
    box: mk("box"),
    text: (content, props) => ({ type: "text", content, props }),
    spacer: () => ({ type: "spacer" }),
    divider: () => ({ type: "divider" }),
    badge: (props) => ({ type: "badge", props }),
    button: (props) => ({ type: "button", props }),
    progressCircle: (props) => ({ type: "progressCircle", props }),
    select: (props) => ({ type: "select", props }),
    switch: (props) => ({ type: "switch", props }),
    settingsRow: (props, control) => ({ type: "settingsRow", props, control }),
    settingsList: (props, rows) => ({ type: "settingsList", props, rows }),
    dialogHeader: (props) => ({ type: "dialogHeader", props }),
  };
}

function collectNodes(node, out = []) {
  if (!node || typeof node !== "object") return out;
  out.push(node);
  if (node.control) collectNodes(node.control, out);
  if (Array.isArray(node.rows)) {
    for (const r of node.rows) collectNodes(r, out);
  }
  if (Array.isArray(node.children)) {
    for (const c of node.children) collectNodes(c, out);
  }
  return out;
}

function assertNoNullChildren(node, label) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node.children)) {
    for (let i = 0; i < node.children.length; i++) {
      assert.ok(node.children[i] != null, `${label}: null/undefined child at index ${i} in ${node.type}`);
      assertNoNullChildren(node.children[i], label);
    }
  }
  if (node.control) assertNoNullChildren(node.control, label);
  if (Array.isArray(node.rows)) {
    for (const r of node.rows) assertNoNullChildren(r, label);
  }
}

function findNode(node, type) {
  return collectNodes(node).some((n) => n.type === type);
}

test("dist/rune/opencode-fuel builds cleanly and runs in strict Psychoscript-like sandbox", async () => {
  const initPath = path.join(RUNE_DIR, "init.js");
  assert.ok(fs.existsSync(path.join(RUNE_DIR, "plugin.toml")));
  assert.ok(fs.existsSync(path.join(RUNE_DIR, "icons", "fuel.svg")));
  assert.ok(fs.existsSync(initPath));
  execFileSync(process.execPath, ["--check", initPath], { stdio: "pipe" });

  const code = fs.readFileSync(initPath, "utf8");
  const mod = { exports: {} };
  const fakeUi = makeUiMock();
  let windowInitFn = null;

  const fakePlugin = {
    defineWindow: (fn) => {
      windowInitFn = fn;
      return { __runeWindow: true };
    },
  };

  function psychoscriptRequire(id) {
    if (id === "@opencode/plugin") return fakePlugin;
    if (id === "@opencode/ui") return fakeUi;
    throw new Error(`Psychoscript sandbox blocked require("${id}")`);
  }

  // Strictly NO process, Buffer, window, document, Intl, or node:* modules!
  // Also mimic rune-psychoscript where Array.from(Set/Map) returns [].
  const strictArray = {
    isArray: Array.isArray,
    from: (src, mapFn, thisArg) => {
      if (src instanceof Set || src instanceof Map) return [];
      return Array.from(src, mapFn, thisArg);
    },
  };
  const fn = vm.runInNewContext(
    `(function(module, exports, require) {\n${code}\n})`,
    {
      console,
      Date,
      Math,
      Number,
      String,
      Boolean,
      Array: strictArray,
      Object,
      Map,
      Set,
      Promise,
      Error,
      JSON,
      setInterval: () => 1,
      clearInterval: () => {},
      setTimeout: () => 1,
      clearTimeout: () => {},
    },
  );
  fn(mod, mod.exports, psychoscriptRequire);

  assert.equal(typeof windowInitFn, "function");

  const registered = {
    slots: {},
    popover: null,
    pill: null,
    titlebar: null,
    dialog: null,
    settings: null,
    command: null,
  };
  let popoverToggleCall = null;
  let storedConfig = null;
  let currentModel = { providerId: "opencode-go", modelId: "default" };
  let narrowMode = false;
  const storeSig = makeSignal();

  const ctx = {
    CreateSignal: makeSignal,
    Disposing: makeSignal(),
    AddSlot: (spec) => (registered.slots[spec.at] = spec),
    AddPopover: (spec) => (registered.popover = spec),
    AddComposerPill: (spec) => (registered.pill = spec),
    AddTitlebarItem: (spec) => (registered.titlebar = spec),
    AddDialog: (spec) => (registered.dialog = spec),
    AddSettingsPage: (spec) => (registered.settings = spec),
    AddCommand: (spec) => (registered.command = spec),
    GetService: (name) => {
      if (name === "Server") {
        return {
          IsLive: () => true,
          Connected: makeSignal(),
          OnEvent: () => makeSignal(),
          RequestAsync: async (_m, p) => {
            if (p === "/api/credential") {
              return {
                ok: true,
                status: 200,
                json: {
                  data: [
                    { integrationID: "opencode-go", value: { type: "key", key: "sk-go-test" } },
                    {
                      integrationID: "google-ai-plan",
                      value: {
                        type: "oauth",
                        access: "g_tok",
                        expires: Date.now() + 3600_000,
                        metadata: { email: "test@gmail.com" },
                      },
                    },
                  ],
                },
              };
            }
            return { ok: false, status: 404 };
          },
        };
      }
      if (name === "Http") {
        return {
          FetchAsync: async ({ url }) => {
            if (url === "https://opencode.ai/zen/go/v1/usage") {
              return {
                ok: true,
                status: 200,
                headers: {},
                text: "",
                json: {
                  usage: {
                    rolling: { percent: 10 },
                    weekly: { percent: 55 },
                    monthly: { percent: 2 },
                  },
                },
              };
            }
            return { ok: false, status: 404, headers: {}, text: "" };
          },
        };
      }
      if (name === "Store") {
        return {
          Value: (_k, def) => {
            storedConfig = def;
            return {
              Get: () => storedConfig,
              Set: (v) => {
                storedConfig = v;
                // Match Rune watch.rs where Store.<name>.Changed passes Data::Nil (null).
                storeSig.Fire(null);
              },
              Version: () => storeSig.Version(),
              Changed: storeSig,
            };
          },
        };
      }
      if (name === "Composer") return { Model: () => currentModel };
      if (name === "Dialog") return { Open: () => {}, Close: () => {} };
      if (name === "Popover") {
        return {
          Toggle: (spec) => (popoverToggleCall = spec),
          Open: () => {},
          Close: () => {},
          IsOpen: () => false,
        };
      }
      if (name === "Layout") return { OpenSettings: () => {}, Narrow: () => narrowMode };
      if (name === "I18n") return { Locale: () => ({ id: "en" }), Changed: makeSignal() };
      if (name === "Models") return { Changed: makeSignal() };
      if (name === "Sessions") return { RoutedChanged: makeSignal() };
      if (name === "Theme") return { Current: () => ({ id: "dark" }) };
      throw new Error("Unknown service: " + name);
    },
  };

  windowInitFn(ctx);
  // Wait for initial async refresh to settle.
  await new Promise((r) => setTimeout(r, 30));

  const headerSlot = registered.slots["session.header"];
  const bottomSlot = registered.slots["window.bottom"];
  assert.ok(headerSlot, "session.header Slot must be registered");
  assert.equal(headerSlot.order, 5);
  assert.ok(bottomSlot, "window.bottom Slot must be registered");
  assert.ok(registered.popover, "Popover must be registered");
  assert.equal(registered.popover.id, "fuel");
  assert.ok(registered.pill, "ComposerPill must be registered");
  assert.ok(registered.titlebar, "TitlebarItem must be registered");
  assert.ok(registered.dialog, "Dialog must be registered");
  assert.ok(registered.settings, "SettingsPage must be registered");
  assert.ok(registered.command, "Command /fuel must be registered");

  const viewHelper = {
    Memo: (_k, _v, fn2) => fn2(),
    Handler: (fn2) => fn2,
  };

  // Under default "auto" placement:
  // window.bottom renders native (5h)(w)(m) rings in BOTH wide and narrow windows;
  // session.header and ComposerPill stay hidden unless explicitly selected.
  assert.equal(headerSlot.render(viewHelper, { sessionId: "s1", directory: "/", compact: false }), null);
  assert.equal(registered.pill.show({ sessionId: "s1", directory: "/" }), null);
  const wideBottom = bottomSlot.render(viewHelper, { sessionId: "s1", directory: "/" });
  assert.ok(wideBottom, "window.bottom must render rings by default when wide + in session");
  assert.ok(findNode(wideBottom, "progressCircle"), "window.bottom must render ui.progressCircle rings");
  assertNoNullChildren(wideBottom, "bottom-wide");
  const bottomTrigger = collectNodes(wideBottom).find((n) => n.props?.key === "fuel-bottom-trigger");
  assert.ok(bottomTrigger);
  bottomTrigger.props.onPress();
  assert.ok(popoverToggleCall, "Clicking bottom rings must toggle popover");
  assert.equal(popoverToggleCall.id, "fuel");
  assert.equal(popoverToggleCall.anchorKey, "fuel-bottom-trigger");
  assert.equal(popoverToggleCall.side, "top");

  narrowMode = true;
  assert.ok(bottomSlot.render(viewHelper, { sessionId: "s1", directory: "/" }), "window.bottom must render rings in narrow mode");
  narrowMode = false;

  const draftBottom = bottomSlot.render(viewHelper, { sessionId: "", directory: "/" });
  assert.ok(draftBottom, "window.bottom must render rings on draft screen");

  // Popover rendered by AddPopover must be self-framed with fill & shadow and no null children.
  const popTree = registered.popover.render(viewHelper, {});
  assert.equal(popTree.props.fill, "surface-1");
  assert.equal(popTree.props.shadow, "floating");
  assert.ok(findNode(popTree, "progressCircle"), "Popover should render native ui.progressCircle");
  assertNoNullChildren(popTree, "popover");

  // ComposerPill renderMenu must not double-frame and have no null children.
  const menuTree = registered.pill.renderMenu(viewHelper, { sessionId: "s1", directory: "/" });
  assert.equal(menuTree.props.fill, undefined);
  assertNoNullChildren(menuTree, "pillMenu");

  const dialogTree = registered.dialog.render(viewHelper, {});
  assert.ok(findNode(dialogTree, "dialogHeader"), "Dialog should render ui.dialogHeader");
  assertNoNullChildren(dialogTree, "dialog");

  const settingsTree = registered.settings.render(viewHelper, {});
  assertNoNullChildren(settingsTree, "settings");
  const allSettingsNodes = collectNodes(settingsTree);
  const keyedWidgets = allSettingsNodes.filter((n) =>
    ["select", "switch", "settingsList", "button"].includes(n.type),
  );
  assert.ok(keyedWidgets.length >= 20, "Settings page should render selects, switches, lists, and buttons");
  const seenKeys = new Set();
  for (const w of keyedWidgets) {
    assert.ok(typeof w.props?.key === "string" && w.props.key.length > 0, `Widget ${w.type} must have a key`);
    assert.ok(!seenKeys.has(w.props.key), `Duplicate widget key detected: ${w.props.key}`);
    seenKeys.add(w.props.key);
  }

  // Test explicit "header" placement shows rings in session.header when wide and falls back to window.bottom when narrow.
  const placementSelect = keyedWidgets.find((w) => w.props.key === "fuel-select-placement");
  assert.ok(placementSelect);
  placementSelect.props.onChange({ value: "header" });
  assert.equal(storedConfig.display.placement, "header");
  const hdrWide = headerSlot.render(viewHelper, { sessionId: "s1", directory: "/", compact: false });
  assert.ok(hdrWide, "session.header must render when placement is header and window is wide");
  assert.equal(hdrWide.props.menuTrigger, undefined);
  assert.ok(findNode(hdrWide, "progressCircle"));
  assert.equal(bottomSlot.render(viewHelper, { sessionId: "s1", directory: "/" }), null);
  hdrWide.props.onPress();
  assert.equal(popoverToggleCall.anchorKey, "session-header-anchor");
  narrowMode = true;
  assert.equal(headerSlot.render(viewHelper, { sessionId: "s1", directory: "/", compact: false }), null);
  assert.ok(bottomSlot.render(viewHelper, { sessionId: "s1", directory: "/" }));
  narrowMode = false;

  // Test explicit "pill" placement shows ComposerPill with compact shortLabel.
  placementSelect.props.onChange({ value: "pill" });
  assert.equal(storedConfig.display.placement, "pill");
  const defaultPill = registered.pill.show({ sessionId: "s1", directory: "/" });
  assert.ok(defaultPill);
  assert.equal(defaultPill.tone, "warning");
  assert.ok(defaultPill.label.includes("5h 10%"));
  assert.ok(defaultPill.label.includes("w 55%"));
  currentModel = { providerId: "google-ai-plan", modelId: "gemini-4-neon" };
  const ultraPill = registered.pill.show({ sessionId: "s1", directory: "/" });
  assert.equal(ultraPill.label, "Ultra · Active");
  currentModel = { providerId: "opencode-go", modelId: "default" };

  // Test provider switch OFF and back ON survives Store.Changed(null) and Array.from(Set) => [].
  const deepseekSwitch = keyedWidgets.find((w) => w.props.key === "fuel-switch-prov-deepseek");
  assert.ok(deepseekSwitch);
  deepseekSwitch.props.onChange({ checked: false });
  assert.equal(JSON.stringify(storedConfig.providers.disabled), JSON.stringify(["deepseek"]));
  const rerendered = collectNodes(registered.settings.render(viewHelper, {}));
  const dsAfterOff = rerendered.find((n) => n.props?.key === "fuel-switch-prov-deepseek");
  assert.equal(dsAfterOff.props.checked, false, "Switch must remain unchecked after Store.Changed(null)");
  dsAfterOff.props.onChange({ checked: true });
  assert.equal(JSON.stringify(storedConfig.providers.disabled), JSON.stringify([]));
});

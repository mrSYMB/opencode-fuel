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
  const fn = vm.runInNewContext(
    `(function(module, exports, require) {\n${code}\n})`,
    {
      console,
      Date,
      Math,
      Number,
      String,
      Boolean,
      Array,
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
    slot: null,
    popover: null,
    pill: null,
    titlebar: null,
    dialog: null,
    settings: null,
    command: null,
  };
  let popoverToggleCall = null;
  let storedConfig = null;
  const storeSig = makeSignal();

  const ctx = {
    CreateSignal: makeSignal,
    Disposing: makeSignal(),
    AddSlot: (spec) => (registered.slot = spec),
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
                storeSig.Fire(v);
              },
              Version: () => storeSig.Version(),
              Changed: storeSig,
            };
          },
        };
      }
      if (name === "Composer") return { Model: () => ({ providerId: "opencode-go", modelId: "default" }) };
      if (name === "Dialog") return { Open: () => {}, Close: () => {} };
      if (name === "Popover") {
        return {
          Toggle: (spec) => (popoverToggleCall = spec),
          Open: () => {},
          Close: () => {},
          IsOpen: () => false,
        };
      }
      if (name === "Layout") return { OpenSettings: () => {} };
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

  assert.ok(registered.slot, "session.header Slot must be registered");
  assert.equal(registered.slot.at, "session.header");
  assert.equal(registered.slot.order, 5);
  assert.ok(registered.popover, "Popover must be registered");
  assert.equal(registered.popover.id, "fuel");
  assert.ok(registered.pill, "ComposerPill must be registered");
  assert.ok(registered.titlebar, "TitlebarItem must be registered");
  assert.ok(registered.dialog, "Dialog must be registered");
  assert.ok(registered.settings, "SettingsPage must be registered");
  assert.ok(registered.command, "Command /fuel must be registered");

  // Under default "auto" placement, rings live in session.header and pill stays hidden.
  assert.equal(registered.pill.show({ sessionId: "s1", directory: "/" }), null);

  const viewHelper = {
    Memo: (_k, _v, fn2) => fn2(),
    Handler: (fn2) => fn2,
  };

  const headerTree = registered.slot.render(viewHelper, { sessionId: "s1", directory: "/", compact: false });
  assert.ok(headerTree, "session.header slot must render");
  assert.ok(findNode(headerTree, "progressCircle"), "Header slot should render native ui.progressCircle rings");
  headerTree.props.onPress();
  assert.ok(popoverToggleCall, "Clicking header rings must toggle popover");
  assert.equal(popoverToggleCall.id, "fuel");
  assert.equal(popoverToggleCall.anchorKey, "fuel-header-trigger");

  const popTree = registered.popover.render(viewHelper, {});
  assert.ok(findNode(popTree, "progressCircle"), "Popover should render native ui.progressCircle");

  const dialogTree = registered.dialog.render(viewHelper, {});
  assert.ok(findNode(dialogTree, "dialogHeader"), "Dialog should render ui.dialogHeader");

  const settingsTree = registered.settings.render(viewHelper, {});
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

  // Test interactive controls: switching placement to "both" reveals ComposerPill.
  const placementSelect = keyedWidgets.find((w) => w.props.key === "fuel-select-placement");
  assert.ok(placementSelect);
  placementSelect.props.onChange({ value: "both" });
  assert.equal(storedConfig.display.placement, "both");

  const pillView = registered.pill.show({ sessionId: "s1", directory: "/" });
  assert.ok(pillView);
  assert.equal(pillView.tone, "warning");
  assert.ok(pillView.label.includes("5h 10%"));
  assert.ok(pillView.label.includes("w 55%"));

  // Test provider switch persists disabled state.
  const deepseekSwitch = keyedWidgets.find((w) => w.props.key === "fuel-switch-prov-deepseek");
  assert.ok(deepseekSwitch);
  deepseekSwitch.props.onChange({ checked: false });
  assert.ok(storedConfig.providers.disabled.includes("deepseek"));
});

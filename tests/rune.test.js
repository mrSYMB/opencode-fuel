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

function findNode(node, type) {
  if (!node || typeof node !== "object") return false;
  if (node.type === type) return true;
  if (Array.isArray(node.children)) {
    return node.children.some((c) => findNode(c, type));
  }
  return false;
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

  const registered = { pill: null, titlebar: null, dialog: null, settings: null, command: null };
  let storedConfig = null;
  const storeSig = makeSignal();

  const ctx = {
    CreateSignal: makeSignal,
    Disposing: makeSignal(),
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

  assert.ok(registered.pill, "ComposerPill must be registered");
  assert.ok(registered.titlebar, "TitlebarItem must be registered");
  assert.ok(registered.dialog, "Dialog must be registered");
  assert.ok(registered.settings, "SettingsPage must be registered");
  assert.ok(registered.command, "Command /fuel must be registered");

  const pillView = registered.pill.show({ sessionId: "s1", directory: "/" });
  assert.ok(pillView);
  assert.equal(pillView.tone, "warning");
  assert.ok(pillView.label.includes("5h 10%"));
  assert.ok(pillView.label.includes("w 55%"));

  const viewHelper = {
    Memo: (_k, _v, fn2) => fn2(),
    Handler: (fn2) => fn2,
  };
  const menuTree = registered.pill.renderMenu(viewHelper, { sessionId: "s1", directory: "/" });
  assert.ok(findNode(menuTree, "progressCircle"), "Popover should render native ui.progressCircle");

  const dialogTree = registered.dialog.render(viewHelper, {});
  assert.ok(findNode(dialogTree, "dialogHeader"), "Dialog should render ui.dialogHeader");

  const settingsTree = registered.settings.render(viewHelper, {});
  assert.ok(findNode(settingsTree, "settingsList"), "Settings page should render ui.settingsList");
});

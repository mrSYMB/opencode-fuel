"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");

const BUNDLE_PATH = path.resolve(__dirname, "..", "dist", "gui-experimental.cjs");

test("dist/gui-experimental.cjs exists, passes syntax check, and loads in browser-like renderer sandbox", () => {
  assert.ok(fs.existsSync(BUNDLE_PATH), "dist/gui-experimental.cjs must exist");
  execFileSync(process.execPath, ["--check", BUNDLE_PATH], { stdio: "pipe" });

  const code = fs.readFileSync(BUNDLE_PATH, "utf8");
  const mod = { exports: {} };

  const fakePluginGui = {
    Plugin: { define: (def) => ({ __isPlugin: true, def }) },
    Style: Symbol("Style"),
    ComposerPill: Symbol("ComposerPill"),
    Ipc: { define: (spec) => spec },
  };
  const fakeEffect = {
    Schema: {
      String: "String",
      Number: "Number",
      Boolean: "Boolean",
      Struct: (s) => s,
      Array: (a) => a,
      optional: (x) => x,
    },
  };

  // Simulate renderer sandbox: any top-level require("node:*") or require("electron") throws!
  function browserLikeRequire(id) {
    if (id === "@opencode/plugin/gui") return fakePluginGui;
    if (id === "effect") return fakeEffect;
    throw new Error(`Renderer sandbox blocked require("${id}")`);
  }

  const fn = vm.runInNewContext(
    `(function(module, exports, require) {\n${code}\n})`,
    {
      console,
      Intl,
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
      setTimeout,
      clearTimeout,
    },
  );
  fn(mod, mod.exports, browserLikeRequire);

  assert.equal(mod.exports.default.__isPlugin, true);
  assert.equal(typeof mod.exports.default.def.main, "function");
  assert.equal(typeof mod.exports.default.def.setup, "function");
});

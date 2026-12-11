"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { DEFAULT_CONFIG, stripJsonc, normalizeConfig, loadConfig, saveConfig } = require("../src/config");

test("stripJsonc removes comments and trailing commas while keeping URLs in strings", () => {
  const input = `{
    // line comment
    "url": "https://opencode.ai/zen",
    /* block
       comment */
    "arr": [1, 2,],
  }`;
  const parsed = JSON.parse(stripJsonc(input));
  assert.equal(parsed.url, "https://opencode.ai/zen");
  assert.deepEqual(parsed.arr, [1, 2]);
});

test("normalizeConfig clamps thresholds, intervals, strokeWidth and rejects invalid enums", () => {
  const cfg = normalizeConfig({
    display: {
      mode: "bogus",
      style: "bars",
      size: "lg",
      strokeWidth: 9.9,
      placement: "pill",
      windows: ["five_hour", "", "week", "five_hour"],
    },
    colors: {
      useTheme: false,
      good: "not-a-color",
      warning: "#123456",
      warningAt: 95,
      dangerAt: 50,
    },
    providers: {
      active: "openai",
      disabled: ["xai", "xai"],
      refreshSeconds: 2,
    },
  });

  assert.equal(cfg.display.mode, DEFAULT_CONFIG.display.mode);
  assert.equal(cfg.display.style, "bars");
  assert.equal(cfg.display.size, "lg");
  assert.equal(cfg.display.strokeWidth, 3.0);
  assert.equal(cfg.display.placement, "pill");
  assert.deepEqual(cfg.display.windows, ["five_hour", "week"]);

  assert.equal(cfg.colors.useTheme, false);
  assert.equal(cfg.colors.good, DEFAULT_CONFIG.colors.good);
  assert.equal(cfg.colors.warning, "#123456");
  assert.equal(cfg.colors.warningAt, 95);
  assert.equal(cfg.colors.dangerAt, 96);

  assert.equal(cfg.providers.active, "openai");
  assert.deepEqual(cfg.providers.disabled, ["xai"]);
  assert.equal(cfg.providers.refreshSeconds, 15);
});

test("loadConfig and saveConfig round-trip partial updates safely", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "of-cfg-"));
  const cfgPath = path.join(tmpDir, "opencode-fuel.json");
  try {
    const initial = loadConfig(cfgPath);
    assert.deepEqual(initial, DEFAULT_CONFIG);

    const saved = saveConfig({ display: { mode: "remaining", style: "text" } }, cfgPath);
    assert.equal(saved.display.mode, "remaining");
    assert.equal(saved.display.style, "text");
    assert.equal(saved.colors.warningAt, 50);

    const reloaded = loadConfig(cfgPath);
    assert.equal(reloaded.display.mode, "remaining");
    assert.equal(reloaded.display.style, "text");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

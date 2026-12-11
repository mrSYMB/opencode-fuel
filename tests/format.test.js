"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { clamp, severity, displayPercent, formatReset, formatCurrency } = require("../src/format");

test("severity always evaluates against used percent regardless of display mode", () => {
  assert.equal(severity(10, { warningAt: 50, dangerAt: 80 }), "good");
  assert.equal(severity(50, { warningAt: 50, dangerAt: 80 }), "warning");
  assert.equal(severity(85, { warningAt: 50, dangerAt: 80 }), "danger");
  assert.equal(displayPercent(85, "used"), 85);
  assert.equal(displayPercent(85, "remaining"), 15);
  assert.equal(clamp(150), 100);
  assert.equal(clamp(-5), 0);
});

test("formatReset formats relative durations in RU and EN", () => {
  const now = 1_700_000_000_000;
  assert.equal(formatReset(now + 2 * 3600_000 + 15 * 60_000, "relative", "ru", now), "2ч 15м");
  assert.equal(formatReset(now + 2 * 3600_000 + 15 * 60_000, "relative", "en", now), "2h 15m");
  assert.equal(formatReset(now + 3 * 86400_000 + 4 * 3600_000, "relative", "en", now), "3d 4h");
  assert.equal(formatReset(now + 20_000, "relative", "ru", now), "<1м");
  assert.ok(formatReset(now + 3600_000, "datetime", "en", now).length > 3);
});

test("formatCurrency formats USD and CNY cleanly", () => {
  assert.equal(formatCurrency(4.2, "USD"), "$4.20");
  assert.equal(formatCurrency("12.00", "CNY"), "¥12");
  assert.equal(formatCurrency(150.4, "USD"), "$150");
});

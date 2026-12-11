"use strict";

const { Plugin } = require("@opencode/plugin/gui");
const { loadConfig, saveConfig } = require("./config");
const { requestJson } = require("./http");
const { fetchAllProviders } = require("./providers");
const { createFuelIpc } = require("./schema");
const { setupRenderer } = require("./ui/renderer");

const VERSION = "1.0.0";

exports.default = Plugin.define({
  async main(ctx) {
    let config = loadConfig();
    let cached = null;
    let pending = null;
    let announced = false;
    const lastById = new Map();

    ctx.log.write("info", "opencode-fuel: main ready", { version: VERSION });

    async function snapshot(input) {
      const force = Boolean(input?.force);
      const now = Date.now();
      const cacheMs = Math.min(20_000, (config.providers.refreshSeconds || 30) * 1000);
      if (!force && cached && now - cached.at < (cached.value.error ? 5000 : cacheMs)) {
        return cached.value;
      }

      if (!pending) {
        pending = (async () => {
          let value;
          try {
            const result = await fetchAllProviders({
              ctx,
              config,
              requestJson,
              lastById,
            });
            value = { providers: result.providers, updatedAt: result.updatedAt };
            if (!announced) {
              announced = true;
              ctx.log.write("info", "opencode-fuel: snapshot ready", {
                providers: result.providers.length,
              });
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            ctx.log.write("warn", "opencode-fuel: snapshot failed", { error: msg });
            value = {
              providers: Array.from(lastById.values()),
              updatedAt: Date.now(),
              error: msg,
            };
          }
          cached = { at: Date.now(), value };
          pending = null;
          return value;
        })();
      }
      return await pending;
    }

    async function getConfig() {
      config = loadConfig();
      return { json: JSON.stringify(config) };
    }

    async function saveConfigHandler(input) {
      const parsed = JSON.parse(input.json);
      config = saveConfig(parsed);
      cached = null;
      return { json: JSON.stringify(config) };
    }

    ctx.provide(createFuelIpc(ctx), {
      snapshot,
      getConfig,
      saveConfig: saveConfigHandler,
    });
  },

  setup(ctx) {
    return setupRenderer(ctx);
  },
});

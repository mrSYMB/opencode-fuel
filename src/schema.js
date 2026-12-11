"use strict";

const { Ipc } = require("@opencode/plugin/gui");
const { Schema } = require("effect");

const Metric = Schema.Struct({
  key: Schema.String,
  label: Schema.String,
  title: Schema.String,
  kind: Schema.String,
  used: Schema.optional(Schema.Number),
  text: Schema.optional(Schema.String),
  detail: Schema.optional(Schema.String),
  reset: Schema.optional(Schema.Number),
  window: Schema.optional(Schema.String),
});

const ProviderState = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  status: Schema.String,
  metrics: Schema.Array(Metric),
  error: Schema.optional(Schema.String),
  updatedAt: Schema.Number,
});

const SnapshotPayload = Schema.Struct({
  providers: Schema.Array(ProviderState),
  updatedAt: Schema.Number,
  error: Schema.optional(Schema.String),
});

const SnapshotInput = Schema.Struct({
  force: Schema.optional(Schema.Boolean),
});

const SaveConfigInput = Schema.Struct({
  json: Schema.String,
});

const ConfigOutput = Schema.Struct({
  json: Schema.String,
});

let cachedIpc;

/**
 * Returns the memoized IPC contract scoped to the host-assigned plugin id.
 * @param {{ id?: string }} [ctx]
 */
function createFuelIpc(ctx) {
  if (!cachedIpc) {
    const base = ctx && typeof ctx.id === "string" && ctx.id ? ctx.id : "opencode-fuel";
    cachedIpc = Ipc.define({
      id: `${base}.fuel`,
      methods: {
        snapshot: { input: SnapshotInput, output: SnapshotPayload },
        getConfig: { output: ConfigOutput },
        saveConfig: { input: SaveConfigInput, output: ConfigOutput },
      },
    });
  }
  return cachedIpc;
}

module.exports = {
  Metric,
  ProviderState,
  SnapshotPayload,
  SnapshotInput,
  SaveConfigInput,
  ConfigOutput,
  createFuelIpc,
};

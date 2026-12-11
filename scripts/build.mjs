import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC_DIR = path.join(ROOT, "src");
const ENTRY = path.join(SRC_DIR, "index.js");
const DIST_DIR = path.join(ROOT, "dist");
export const OUT_FILE = path.join(DIST_DIR, "gui-experimental.cjs");
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));

function toModuleId(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

function resolveLocal(fromFile, spec) {
  if (!spec.startsWith("./") && !spec.startsWith("../")) return null;
  const base = path.resolve(path.dirname(fromFile), spec);
  const candidates = [base, `${base}.js`, `${base}.cjs`, path.join(base, "index.js")];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      const rel = path.relative(SRC_DIR, candidate);
      if (!rel.startsWith("..") && !path.isAbsolute(rel)) {
        return candidate;
      }
    }
  }
  throw new Error(`Cannot resolve local require "${spec}" from ${toModuleId(fromFile)}`);
}

function collectModules(entryFile) {
  const visited = new Map();
  const order = [];

  function visit(filePath) {
    const id = toModuleId(filePath);
    if (visited.has(id)) return;
    visited.set(id, true);

    const raw = fs.readFileSync(filePath, "utf8");
    const deps = [];
    const transformed = raw.replace(/\brequire\s*\(\s*(["'])([^"']+)\1\s*\)/g, (full, _quote, spec) => {
      const resolved = resolveLocal(filePath, spec);
      if (!resolved) return full;
      deps.push(resolved);
      return `__req(${JSON.stringify(toModuleId(resolved))})`;
    });

    for (const dep of deps) visit(dep);
    order.push({ id, code: transformed });
  }

  visit(entryFile);
  return order;
}

export function build() {
  if (!fs.existsSync(ENTRY)) {
    throw new Error(`Missing entry file: ${ENTRY}`);
  }
  const modules = collectModules(ENTRY);
  const entryId = toModuleId(ENTRY);

  const lines = [
    `// ${PKG.name} v${PKG.version} — built from src/`,
    `// Self-contained CommonJS bundle for OpenCode Desktop (main + renderer).`,
    `"use strict";`,
    `const __modules = {`,
  ];

  for (const mod of modules) {
    lines.push(`  ${JSON.stringify(mod.id)}: function(module, exports, __req, require) {`);
    lines.push(mod.code);
    lines.push(`  },`);
  }

  lines.push(`};`);
  lines.push(`const __cache = Object.create(null);`);
  lines.push(`function __req(id) {`);
  lines.push(`  if (__cache[id]) return __cache[id].exports;`);
  lines.push(`  const factory = __modules[id];`);
  lines.push(`  if (!factory) throw new Error("Unknown bundled module: " + id);`);
  lines.push(`  const mod = { exports: {} };`);
  lines.push(`  __cache[id] = mod;`);
  lines.push(`  factory(mod, mod.exports, __req, require);`);
  lines.push(`  return mod.exports;`);
  lines.push(`}`);
  lines.push(`module.exports = __req(${JSON.stringify(entryId)});`);
  lines.push("");

  fs.mkdirSync(DIST_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, lines.join("\n"), "utf8");

  execFileSync(process.execPath, ["--check", OUT_FILE], { stdio: "pipe" });
  const sizeKb = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
  console.log(`Built ${toModuleId(OUT_FILE)} (${modules.length} modules, ${sizeKb} KB)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build();
}

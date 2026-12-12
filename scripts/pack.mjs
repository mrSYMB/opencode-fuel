import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build, OUT_FILE, RUNE_OUT_DIR } from "./build.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const BUNDLE_DIR = path.join(ROOT, "dist", "bundle");
const ZIP_FILE = path.join(ROOT, "dist", "opencode-fuel-bundle.zip");

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

export function pack() {
  build();

  fs.rmSync(BUNDLE_DIR, { recursive: true, force: true });
  fs.mkdirSync(BUNDLE_DIR, { recursive: true });

  const files = [
    [OUT_FILE, "gui-experimental.cjs"],
    [path.join(ROOT, "install.ps1"), "install.ps1"],
    [path.join(ROOT, "install.cmd"), "install.cmd"],
    [path.join(ROOT, "install.sh"), "install.sh"],
    [path.join(ROOT, "README.md"), "README.md"],
    [path.join(ROOT, "README.ru.md"), "README.ru.md"],
    [path.join(ROOT, "LICENSE"), "LICENSE"],
  ];

  for (const [src, name] of files) {
    if (!fs.existsSync(src)) {
      throw new Error(`Missing file for bundle: ${src}`);
    }
    fs.copyFileSync(src, path.join(BUNDLE_DIR, name));
  }

  copyDir(RUNE_OUT_DIR, path.join(BUNDLE_DIR, "rune", "opencode-fuel"));

  if (fs.existsSync(ZIP_FILE)) fs.rmSync(ZIP_FILE, { force: true });

  if (process.platform === "win32") {
    const psCmd = `Compress-Archive -Path '${BUNDLE_DIR}\\*' -DestinationPath '${ZIP_FILE}' -Force`;
    execFileSync("powershell.exe", ["-NoProfile", "-Command", psCmd], { stdio: "pipe" });
  } else {
    execFileSync("zip", ["-r", "-q", ZIP_FILE, "."], { cwd: BUNDLE_DIR, stdio: "pipe" });
  }

  const zipKb = (fs.statSync(ZIP_FILE).size / 1024).toFixed(1);
  console.log(`Packed dist/bundle/ and dist/opencode-fuel-bundle.zip (${zipKb} KB)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  pack();
}

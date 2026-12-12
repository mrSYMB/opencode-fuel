# opencode-fuel

[![CI](https://github.com/mrSYMB/opencode-fuel/actions/workflows/ci.yml/badge.svg)](https://github.com/mrSYMB/opencode-fuel/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/mrSYMB/opencode-fuel)](https://github.com/mrSYMB/opencode-fuel/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

**English** | [Русский](README.ru.md)

A self-contained, zero-dependency multi-provider quota and balance indicator plugin for **OpenCode Desktop (Electron)** and **OpenCode (Rune)**.

![OpenCode Fuel in OpenCode Desktop](docs/screenshots/hero.png)

## Features

- **3 Indicator Styles:** circular `rings`, compact `bars`, and `text` chips in `S / M / L` sizes, configurable stroke width, and theme-native or custom hex colors.
- **Native UX for Both Clients:** inline `5h / w / m` rings next to `↑` in **OpenCode Desktop (Electron)**; compact `ComposerPill` above the composer by default in **OpenCode (Rune)** (works at any window width alongside `Shell`, opens native ring popover on click, with optional `Session header`, `Bottom bar`, and `Titlebar` placements in Settings).
- **Model-Aware Tracking:** automatically displays the quota of your active composer model (`auto`), or locks to any provider from Settings.
- **Interactive Popover:** click any indicator to inspect all active providers, reset timers, trigger a live force-refresh (`↻`), and tweak settings without restarting Desktop.
- **Resilient Across OpenCode Updates:** uses only the official `@opencode/plugin/gui` + `effect` runtime, requires no third-party quota plugins, and falls back to the official `ComposerPill` slot if composer DOM selectors ever change.
- **Zero Wasted Requests:** only polls providers that actually have credentials configured in OpenCode, with per-provider error isolation and stale-data preservation.

| Popover & Quota Breakdown | Display Settings | Provider Toggles |
|---|---|---|
| ![Popover status](docs/screenshots/popover-status.png) | ![Display settings](docs/screenshots/settings-display.png) | ![Provider toggles](docs/screenshots/settings-providers.png) |

### OpenCode (Rune)

| Composer Pill (default) | Session Header Rings (optional) | Native Settings Page |
|---|---|---|
| ![Rune composer pill](docs/screenshots/rune-pill.png) | ![Rune session header rings](docs/screenshots/rune-header-rings.png) | ![Rune settings](docs/screenshots/rune-settings.png) |

## Supported Providers (15)

| Provider | Metrics | Verification Status |
|---|---|---|
| **OpenCode Go** | Quotas (`5h / w / m`) | Live-tested on Desktop & Rune + unit tests |
| **Google AI Ultra** (`google-ai-plan`) | Connection & token status* | Live-tested on Rune + unit tests |
| **DeepSeek** | Balance (`USD / CNY`) | Unit-tested against API spec |
| **OpenAI** (Plus/Pro/Codex) | Quotas + credits | Unit-tested against API spec |
| **Anthropic** (Claude OAuth) | Quotas (`5h / w / m`) | Unit-tested against API spec |
| **Google Gemini** (CLI / AGY) | Tier/window quotas | Unit-tested against API spec |
| **OpenRouter** | Budget / spend | Unit-tested against API spec |
| **Kimi Code** (Global / CN) | Quotas | Unit-tested against API spec |
| **Z.ai / Zhipu GLM** | Quotas (`5h / w / mcp`) | Unit-tested against API spec |
| **Qwen / Alibaba** (`bl` CLI) | Quotas | Unit-tested against CLI spec |
| **MiniMax** (Intl / CN) | Quotas (`5h / w`) | Unit-tested against API spec |
| **GitHub Copilot** | Premium requests | Unit-tested against API spec |
| **xAI Grok** | Period credits | Unit-tested against API spec |
| **Ollama Cloud** | Quotas / balance | Unit-tested against API spec |
| **OpenCode Zen** | Balance / budget | Unit-tested against API spec |

<sub>*Google's `google-ai-plan` pilot does not expose a public remaining-percentage GET endpoint yet; OpenCode Fuel shows account/token status (`Active` / `Token expired`).</sub>

## Quick Install

Download the latest ready-to-run archive from **[Releases](https://github.com/mrSYMB/opencode-fuel/releases/latest)** (no Node.js required) or clone the repository. The installer auto-detects both **OpenCode Desktop (Electron)** and **OpenCode (Rune)**.

### Windows
1. Double-click `install.cmd`, or run in PowerShell:
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
   ```
   Optional flags: `-Target auto|desktop|rune|all`, `-CleanLegacy` (migrates from `@slkiser/opencode-quota` / `opencode-go-rings`), `-Uninstall`.
2. Restart OpenCode. In **OpenCode (Rune)**, approve `opencode-fuel` in the one-click trust prompt on first launch, then use the pill above the composer, titlebar item, Settings → OpenCode Fuel, or `/fuel`.

Uninstall:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Uninstall
```

### macOS / Linux
```bash
chmod +x ./install.sh
./install.sh
```
Uninstall: `./install.sh --uninstall`.

## Portable Bundle

```bash
npm run pack
```
Creates `dist/opencode-fuel-bundle.zip` containing `gui-experimental.cjs`, `rune/opencode-fuel/`, `install.ps1`, `install.cmd`, `install.sh`, `README.md`, `README.ru.md`, and `LICENSE`.

## Configuration

Stored at `~/.config/opencode/opencode-fuel.json` (`%USERPROFILE%\.config\opencode\opencode-fuel.json` on Windows). Edit directly from the popover (`⚙`) or by hand (JSONC comments and trailing commas are supported).

- `display`: `mode` (`used` | `remaining`), `style` (`rings` | `bars` | `text`), `size` (`sm` | `md` | `lg`), `strokeWidth` (`1.2..3.0`), `placement` (`auto` | `composer` | `pill`), `resetFormat` (`relative` | `datetime`), `language` (`auto` | `ru` | `en`), `windows`, `hideWhenEmpty`.
- `colors`: `useTheme` (`true`/`false`), `good`, `warning`, `danger`, `warningAt`, `dangerAt`.
- `providers`: `active` (`auto` or provider id), `disabled` (array of ids), `refreshSeconds` (`15..600`).

## Development & Tests

```bash
npm run check   # builds dist/gui-experimental.cjs and runs node --test
npm run pack    # builds portable zip bundle
```

## License

[MIT](LICENSE)

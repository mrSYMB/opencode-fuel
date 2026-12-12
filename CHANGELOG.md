# Changelog

## v1.2.0 — 2026-12-12

- **Finalized dual-client UX:**
  - **OpenCode Desktop (Electron):** inline `5h / w / m` rings inside the composer next to `↑` with interactive popover and settings.
  - **OpenCode (Rune):** compact `ComposerPill` above the composer by default (works cleanly alongside `Shell` at any window width, opens native ring popover on click), with optional **Session header** (`session.header` rings + narrow fallback), **Bottom bar (rings)** (`window.bottom`), and **Titlebar** placements in `Settings → OpenCode Fuel`.
- **Google AI Ultra (`google-ai-plan`):** refresh-token-aware OAuth status (`Active` / `Token expired`) with compact `Ultra · Active` label.
- **Psychoscript compatibility & stable Settings:** fixed `Store.Changed(null)` resets, removed `Array.from(Set)` calls, added unique widget keys, and preserved provider list order when toggling providers OFF.

## v1.1.5 — 2026-12-12

- **OpenCode (Rune) default placement restored to `ComposerPill`:** removes the separate `window.bottom` strip from default `"auto"` mode so the plugin sits cleanly beside `Shell` and other pills above the composer. `Session header` and `Bottom bar (rings)` remain selectable options in Settings.
- **Stable provider order when toggling OFF:** remembers detected providers in `knownDetected` so turning a provider OFF switches it cleanly in place instead of jumping to the bottom of the list after refresh.

## v1.1.4 — 2026-12-12

- **OpenCode (Rune) Settings persistence root cause fixed:** `Store.<name>.Changed` in `anomalyco/opencode-rune` (`services/watch.rs`) passes `Data::Nil` (`null`), which bypassed `val !== undefined` and reset `config` via `normalizeConfig(null)` on every toggle/dropdown click. The listener now always reads `configStore.Get()`.
- **OpenCode (Rune) default placement set to `window.bottom` rings:** native GPU `(5h) (w) (m)` rings without percentages render right under the composer in both wide and narrow windows by default (no rings in top-right `session.header` unless explicitly selected).

## v1.1.3 — 2026-12-12

- **OpenCode (Rune) Settings toggles fixed:** removed all `Array.from(Set)` / `Array.from(Map.values())` calls in `src/config.js`, `src/providers/google.js`, `src/rune/init.js`, and `src/rune/view.js` because `rune-psychoscript` returns `[]` for `Array.from` on sets/iterators — previously wiping `disabled` back to `[]` on every toggle.
- **OpenCode (Rune) native `(5h) (w) (m)` rings everywhere:** added adaptive `window.bottom` slot paired with `session.header` under default `"auto"` placement. Wide active sessions show rings in `session.header` (zero extra vertical space); narrow windows and new-session screens show the exact same native GPU `(5h) (w) (m)` rings without percentages in a sleek bottom strip right under the composer. Also added explicit **Bottom bar (rings)** placement option.
- **Tests:** simulated `rune-psychoscript`'s `Array.from(Set) => []` behavior inside `tests/rune.test.js` and verified adaptive header/bottom ring switching plus provider switch ON/OFF persistence.

## v1.1.2 — 2026-12-12

- **OpenCode (Rune) default placement switched to `ComposerPill`:** always visible above the composer alongside built-in pills (Subagents, Todos, Shell) with compact labels (`5h 0% · w 2% · m 1%` or `Ultra · Active`). Switching to **Session header** automatically falls back to `ComposerPill` in narrow windows (`Layout.Narrow()`).
- **OpenCode (Rune) header popover fixed:** anchored to `"session-header-anchor"`, removed `menuTrigger: true`, added self-framing (`surface-1` + `floating` shadow) for `AddPopover`, removed `null` child entries in provider cards, and bumped manifest to `contract = "1.13"` with `scope = "global"` on the config store.
- **Compact `shortLabel` propagation:** included `shortLabel` in provider snapshots so status/balance providers display concisely (`Ultra · Active` instead of `Google AI Ultra · Active`).

## v1.1.1 — 2026-12-12

- **OpenCode (Rune) native rings in session header:** added `session.header` slot (`order: 5`) rendering native GPU `ui.progressCircle` rings (`5h`, `w`, `m`) or a compact status pill directly beside the context usage ring (`353k · $0.07`), clickable to open the native `Popover`. Default `"auto"` placement no longer shows a duplicate text pill above the composer.
- **OpenCode (Rune) Settings controls fixed:** added unique `key` and `label` props to every `ui.select`, `ui.switch`, `ui.settingsList`, and `ui.button` so controls no longer collide on default host keys (`"select"` / `"switch"`). Added Ring Size selector and switched provider toggles to live `onToggleProvider`.
- **Google AI Ultra refresh token check:** stopped showing false `Token expired` when the 1-hour OAuth access token is expired but a `refresh` token is present for lazy renewal.

## v1.1.0 — 2026-12-12

- **OpenCode (Rune) support:** native Psychoscript JS plugin (`dist/rune/opencode-fuel/`) sharing the same provider core and formatting logic as OpenCode Desktop (Electron).
  - Native `ComposerPill` above the composer (switchable to `Titlebar` or `Both`), native `ui.progressCircle` ring popover, `/fuel` slash command dialog, and native `SettingsPage`.
- **Google AI Ultra (`google-ai-plan`) detection:** recognizes OpenCode's official `google-ai-plan` OAuth connection (email + token expiry status), kept distinct from Gemini CLI / AGY.
- **Unified installers:** `install.ps1` and `install.sh` now auto-detect and install/uninstall for both OpenCode Desktop (Electron) and OpenCode (Rune) (`--target auto|desktop|rune|all`).
- **Psychoscript compatibility:** pure-JS base64url JWT decoding, guarded `Intl.DateTimeFormat` fallback, and guarded `process.env` defaults.
- **Tests:** added strict Psychoscript sandbox test (`tests/rune.test.js`) and `google-ai-plan` unit tests.

## v1.0.0 — 2026-12-12

Initial public release of **opencode-fuel**.

- Self-contained zero-dependency GUI plugin (`dist/gui-experimental.cjs`) using only `@opencode/plugin/gui` and `effect`.
- 14 built-in provider adapters: OpenCode Go, OpenAI, Anthropic, Google Gemini (CLI / AGY), DeepSeek, OpenRouter, Kimi Code (Global / CN), Z.ai / Zhipu GLM, Qwen / Alibaba, MiniMax (Intl / CN), GitHub Copilot, xAI Grok, Ollama Cloud, and OpenCode Zen.
- Auto-detection of configured credentials and active composer model tracking (`auto` or pinned provider).
- 3 indicator styles (`rings`, `bars`, `text`), 3 sizes (`sm`, `md`, `lg`), theme-native or custom hex colors, `used` / `remaining` modes, and RU / EN localization.
- Interactive popover with live force-refresh, scroll-preserving settings panel, quick `All` / `Detected` provider toggles, and `ComposerPill` fallback.
- Cross-platform installers (`install.ps1`, `install.cmd`, `install.sh`) and portable bundle packager (`npm run pack`).

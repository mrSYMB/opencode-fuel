# Changelog

## v1.0.0 — 2026-12-12

Initial public release of **opencode-fuel**.

- Self-contained zero-dependency GUI plugin (`dist/gui-experimental.cjs`) using only `@opencode/plugin/gui` and `effect`.
- 14 built-in provider adapters: OpenCode Go, OpenAI, Anthropic, Google Gemini (CLI / AGY), DeepSeek, OpenRouter, Kimi Code (Global / CN), Z.ai / Zhipu GLM, Qwen / Alibaba, MiniMax (Intl / CN), GitHub Copilot, xAI Grok, Ollama Cloud, and OpenCode Zen.
- Auto-detection of configured credentials and active composer model tracking (`auto` or pinned provider).
- 3 indicator styles (`rings`, `bars`, `text`), 3 sizes (`sm`, `md`, `lg`), theme-native or custom hex colors, `used` / `remaining` modes, and RU / EN localization.
- Interactive popover with live force-refresh, scroll-preserving settings panel, quick `All` / `Detected` provider toggles, and `ComposerPill` fallback.
- Cross-platform installers (`install.ps1`, `install.cmd`, `install.sh`) and portable bundle packager (`npm run pack`).

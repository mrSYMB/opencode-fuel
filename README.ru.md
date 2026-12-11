# opencode-fuel

[![CI](https://github.com/mrSYMB/opencode-fuel/actions/workflows/ci.yml/badge.svg)](https://github.com/mrSYMB/opencode-fuel/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/mrSYMB/opencode-fuel)](https://github.com/mrSYMB/opencode-fuel/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

[English](README.md) | **Русский**

Самостоятельный, лёгкий и расширяемый плагин индикаторов квот и балансов для **OpenCode Desktop** с **нулевыми внешними зависимостями**.

![OpenCode Fuel в OpenCode Desktop](docs/screenshots/hero.png)

## Возможности

- **3 стиля индикатора:** кольца (`rings`), полосы (`bars`) и компактный текст (`text`), размеры `S / M / L`, настройка толщины линий и кастомных цветов.
- **Авто-отслеживание модели:** в режиме `auto` показывает квоту провайдера текущей выбранной модели (или выбранного провайдера в настройках «В композере»).
- **Интерактивный поповер по клику:** все активные провайдеры с деталями, временем до сброса, принудительным обновлением (`↻`) и панелью настроек без перезапуска Desktop.
- **Устойчивость к обновлениям OpenCode:** использует только официальный `@opencode/plugin/gui`, не зависит от сторонних плагинов, а при изменении разметки композера автоматически переключается на официальный слот `ComposerPill`.
- **Ноль лишних запросов:** опрашиваются только провайдеры, для которых в OpenCode найдены ключи или OAuth-сессия.

| Поповер и детали квоты | Настройки отображения | Выбор провайдеров |
|---|---|---|
| ![Поповер](docs/screenshots/popover-status.png) | ![Настройки](docs/screenshots/settings-display.png) | ![Провайдеры](docs/screenshots/settings-providers.png) |

## Поддерживаемые провайдеры (14)

| Провайдер | Тип | Статус проверки |
|---|---|---|
| **OpenCode Go** | Квоты (`5h / w / m`) | Проверен вживую на Desktop + юнит-тесты |
| **DeepSeek** | Баланс (`USD / CNY`) | Юнит-тесты по спецификации API |
| **OpenAI** (Plus/Pro/Codex) | Квоты + кредиты | Юнит-тесты по спецификации API |
| **Anthropic** (Claude OAuth) | Квоты (`5h / w / m`) | Юнит-тесты по спецификации API |
| **Google Gemini** (CLI / AGY) | Квоты по тирам/окнам | Юнит-тесты по спецификации API |
| **OpenRouter** | Бюджет / расходы | Юнит-тесты по спецификации API |
| **Kimi Code** (Global / CN) | Квоты | Юнит-тесты по спецификации API |
| **Z.ai / Zhipu GLM** | Квоты (`5h / w / mcp`) | Юнит-тесты по спецификации API |
| **Qwen / Alibaba** (`bl` CLI) | Квоты | Юнит-тесты по спецификации CLI |
| **MiniMax** (Intl / CN) | Квоты (`5h / w`) | Юнит-тесты по спецификации API |
| **GitHub Copilot** | Premium requests | Юнит-тесты по спецификации API |
| **xAI Grok** | Кредиты периода | Юнит-тесты по спецификации API |
| **Ollama Cloud** | Квоты / баланс | Юнит-тесты по спецификации API |
| **OpenCode Zen** | Баланс / бюджет | Юнит-тесты по спецификации API |

## Быстрая установка

Скачай готовый архив со страницы **[Releases](https://github.com/mrSYMB/opencode-fuel/releases/latest)** (Node.js не нужен) или клонируй репозиторий.

### Windows
1. Запусти `install.cmd` (двойной клик) или в PowerShell:
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
   ```
   Если переходишь с `@slkiser/opencode-quota` или `opencode-go-rings`, добавь `-CleanLegacy`:
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -CleanLegacy
   ```
2. Полностью перезапусти OpenCode Desktop.

Удаление:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Uninstall
```

### macOS / Linux
```bash
chmod +x ./install.sh
./install.sh
```
Удаление: `./install.sh --uninstall`.

## Перенос на другой компьютер

```powershell
npm run pack
```
Готовый архив `dist/opencode-fuel-bundle.zip` содержит всё необходимое (`gui-experimental.cjs`, `install.ps1`, `install.cmd`, `install.sh`, `README.md`, `README.ru.md`, `LICENSE`).

## Настройки

Настройки хранятся в `~/.config/opencode/opencode-fuel.json` (`%USERPROFILE%\.config\opencode\opencode-fuel.json` на Windows) и редактируются прямо из поповера (`⚙`) или вручную (поддерживаются JSONC-комментарии).

## Диагностика и разработка

```powershell
npm run check   # сборка dist/gui-experimental.cjs + все автотесты (node --test)
npm run pack    # сборка переносимого zip-бандла
```

Проверка лога OpenCode Desktop (Windows PowerShell):
```powershell
$log = Get-ChildItem "$env:APPDATA\ai.opencode.desktop\logs" -Directory | Sort-Object Name -Descending | Select-Object -First 1
Select-String "$($log.FullName)\main.log" -Pattern "opencode-fuel:"
```

## Лицензия

[MIT](LICENSE)

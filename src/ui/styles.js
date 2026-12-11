"use strict";

const CSS = `
.of-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  flex: 1 1 0;
  margin: 0;
  padding: 0;
}
.of-wrap[data-size="sm"] { gap: 2px; }
.of-wrap[data-size="lg"] { gap: 4px; }

.of-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--v2-text-text-muted, #9aa0a6);
  font: inherit;
  line-height: 1;
  cursor: pointer;
  flex: none;
  transition: background-color 140ms ease, color 140ms ease, opacity 140ms ease;
}
.of-btn:hover, .of-btn:focus-visible {
  color: var(--v2-text-text-base, #e8eaed);
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.08));
  outline: none;
}

.of-btn--ring { width: 28px; height: 28px; }
.of-wrap[data-size="sm"] .of-btn--ring { width: 24px; height: 24px; }
.of-wrap[data-size="lg"] .of-btn--ring { width: 32px; height: 32px; }

.of-btn--ring svg { width: 26px; height: 26px; overflow: visible; }
.of-wrap[data-size="sm"] .of-btn--ring svg { width: 22px; height: 22px; }
.of-wrap[data-size="lg"] .of-btn--ring svg { width: 30px; height: 30px; }

.of-track, .of-fill {
  transform: rotate(-90deg);
  transform-origin: 50% 50%;
}
.of-track {
  fill: none;
  stroke: var(--v2-border-border-strong, color-mix(in srgb, currentColor 18%, transparent));
}
.of-fill {
  fill: none;
  stroke: var(--of-good, var(--v2-state-fg-success, #6bd586));
  stroke-linecap: round;
  stroke-dasharray: 100;
  stroke-dashoffset: 100;
  transition: stroke-dashoffset 260ms ease, stroke 260ms ease;
}
.of-label {
  fill: currentColor;
  font-family: inherit;
  font-size: 7.2px;
  font-weight: 600;
  letter-spacing: -0.2px;
  pointer-events: none;
  user-select: none;
}

.of-btn--bar {
  flex-direction: column;
  gap: 2px;
  min-width: 28px;
  height: 26px;
  padding: 2px 5px;
}
.of-bar-label {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: -0.2px;
  line-height: 1;
}
.of-bar-track {
  width: 100%;
  height: 3px;
  border-radius: 2px;
  background: var(--v2-border-border-strong, rgba(255, 255, 255, 0.16));
  overflow: hidden;
}
.of-bar-fill {
  height: 100%;
  border-radius: 2px;
  background: var(--of-good, var(--v2-state-fg-success, #6bd586));
  transition: width 260ms ease, background-color 260ms ease;
}

.of-btn--text, .of-btn--pill {
  height: 24px;
  padding: 0 7px;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.12));
  border-radius: 999px;
}
.of-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--of-good, var(--v2-state-fg-success, #6bd586));
  flex: none;
}

.of-btn[data-level="warning"] .of-fill { stroke: var(--of-warning, var(--v2-state-fg-warning, #f2cf76)); }
.of-btn[data-level="warning"] .of-bar-fill,
.of-btn[data-level="warning"] .of-dot { background: var(--of-warning, var(--v2-state-fg-warning, #f2cf76)); }

.of-btn[data-level="danger"] .of-fill { stroke: var(--of-danger, var(--v2-state-fg-danger, #f17471)); }
.of-btn[data-level="danger"] .of-bar-fill,
.of-btn[data-level="danger"] .of-dot { background: var(--of-danger, var(--v2-state-fg-danger, #f17471)); }

.of-btn[data-level="none"] { opacity: 0.45; }
.of-btn[data-level="none"] .of-fill { stroke: currentColor; }

.of-btn[data-stale="true"]::after {
  content: "";
  position: absolute;
  top: 2px;
  right: 2px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--of-warning, var(--v2-state-fg-warning, #f2cf76));
}

.of-popover {
  position: fixed;
  z-index: 9999;
  width: 316px;
  max-width: calc(100vw - 16px);
  max-height: min(460px, calc(100vh - 24px));
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.14));
  background: var(--v2-background-bg-layer-01, #1b1d21);
  color: var(--v2-text-text-base, #e8eaed);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.42);
  font-family: inherit;
  font-size: 12px;
  overflow: hidden;
}
.of-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.1));
}
.of-pop-title {
  font-weight: 600;
  font-size: 12.5px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.of-pop-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}
.of-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  min-width: 24px;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--v2-text-text-muted, #9aa0a6);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.of-icon-btn:hover {
  color: var(--v2-text-text-base, #e8eaed);
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.08));
}
.of-icon-btn[data-active="true"] {
  color: var(--v2-text-text-base, #e8eaed);
  border-color: var(--v2-border-border-strong, rgba(255, 255, 255, 0.16));
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.08));
}
.of-pop-body {
  padding: 10px 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.of-card {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.04));
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.08));
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.of-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.of-card-name {
  font-weight: 600;
  font-size: 12px;
}
.of-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  color: var(--v2-text-text-muted, #9aa0a6);
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.14));
}
.of-badge[data-pinned="true"] {
  color: var(--v2-state-fg-success, #6bd586);
  border-color: var(--v2-state-fg-success, #6bd586);
}
.of-metric-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.of-metric-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
.of-metric-meta {
  color: var(--v2-text-text-muted, #9aa0a6);
  font-size: 10.5px;
}
.of-meter {
  width: 100%;
  height: 4px;
  border-radius: 3px;
  background: var(--v2-border-border-strong, rgba(255, 255, 255, 0.12));
  overflow: hidden;
}
.of-meter > span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--of-good, var(--v2-state-fg-success, #6bd586));
}
.of-meter[data-level="warning"] > span { background: var(--of-warning, var(--v2-state-fg-warning, #f2cf76)); }
.of-meter[data-level="danger"] > span { background: var(--of-danger, var(--v2-state-fg-danger, #f17471)); }

.of-err {
  font-size: 10.5px;
  color: var(--of-danger, var(--v2-state-fg-danger, #f17471));
  word-break: break-word;
}
.of-empty {
  text-align: center;
  padding: 16px 8px;
  color: var(--v2-text-text-muted, #9aa0a6);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.of-set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
.of-seg {
  display: inline-flex;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.14));
  border-radius: 6px;
  overflow: hidden;
}
.of-seg button {
  border: 0;
  background: transparent;
  color: var(--v2-text-text-muted, #9aa0a6);
  font: inherit;
  font-size: 11px;
  padding: 3px 7px;
  cursor: pointer;
}
.of-seg button[data-active="true"] {
  background: var(--v2-background-bg-layer-02, rgba(255, 255, 255, 0.12));
  color: var(--v2-text-text-base, #e8eaed);
  font-weight: 600;
}
.of-num {
  width: 48px;
  padding: 2px 5px;
  border-radius: 5px;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.16));
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 11px;
  text-align: center;
}
.of-select {
  max-width: 160px;
  padding: 3px 6px;
  border-radius: 6px;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.16));
  background: var(--v2-background-bg-layer-02, #25282e);
  color: var(--v2-text-text-base, #e8eaed);
  font: inherit;
  font-size: 11px;
}
.of-select option {
  background: var(--v2-background-bg-layer-01, #1b1d21);
  color: var(--v2-text-text-base, #e8eaed);
}
.of-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.of-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.14));
  background: transparent;
  color: var(--v2-text-text-muted, #9aa0a6);
  font: inherit;
  font-size: 10.5px;
  cursor: pointer;
}
.of-chip[data-active="true"] {
  color: var(--v2-text-text-base, #e8eaed);
  border-color: var(--v2-state-fg-success, #6bd586);
}
.of-chip-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--v2-state-fg-success, #6bd586);
  flex: none;
}
.of-prov-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.of-color-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}
.of-color-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}
.of-color {
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.18));
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
}
.of-pop-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  font-size: 10.5px;
  color: var(--v2-text-text-muted, #9aa0a6);
  border-top: 1px solid var(--v2-border-border-strong, rgba(255, 255, 255, 0.08));
}
`;

module.exports = { CSS };

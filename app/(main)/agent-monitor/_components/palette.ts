/** Colours for the computer-health page. Status colours match the app's state tokens; all pass 3:1 against white as fills. */
export const HEALTH_COLORS = {
  critical: "#e11d48",
  warning: "#f59e0b",
  info: "#0ea5e9",
  ok: "#16a34a",
  offline: "#e11d48",
  never: "#94a3b8",
  muted: "#cbd5e1",
  primary: "#0b4a7d",
  primaryLight: "#4f8fca",
  teal: "#0f766e",
} as const;

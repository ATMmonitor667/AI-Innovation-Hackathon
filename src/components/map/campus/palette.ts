import type { CampusStatus } from "./topic-state";

/** Muted night-campus palette: cream stone buildings, sage grass, lavender markers. */
export const CAMPUS = {
  night: "#121829",
  grass: "#93a68a",
  grassLight: "#a3b598",
  grassEdge: "#7f9277",
  soil: "#5d5245",
  soilDark: "#4a4137",
  path: "#e9e0cc",
  pathDot: "#fbf7ee",
  plaza: "#ddd3bd",
  wallLight: "#f1e8d6",
  wallShade: "#d6c9ae",
  wallTrim: "#c4b596",
  window: "#f6d98f",
  windowOff: "#5c5850",
  trunk: "#6d5a45",
  leaf: ["#7f8f5c", "#8f9d68", "#a1ab79", "#6f8456"],
  lavender: "#b3a4e0",
  lavenderDeep: "#8c7cc6",
  text: "#ece7f6",
  textMuted: "#aab0c4",
  /** Roof tint per unit, so each unit reads as its own district. */
  roofs: ["#8d7466", "#6f8577", "#7c7f98", "#93805f", "#866c7c"],
};

export const STATUS_COLOR: Record<CampusStatus, string> = {
  mastered: "#86c495",
  "needs-practice": "#e6c46b",
  struggling: "#e8917f",
  "not-started": "#d3cab8",
  locked: "#8f8c86",
  skipped: "#7d838c",
};

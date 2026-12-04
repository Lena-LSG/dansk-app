// Design tokens (docs/DECISIONS.md, "Design"): Dannebrog red on warm ivory, warm near-black in the dark. Both schemes
// share names, so a component never asks which one is on.
import { useColorScheme } from "react-native";
import { useApp } from "@/state/AppState";

export interface Palette {
  scheme: "light" | "dark";
  bg: string; surface: string; line: string; border: string; ink: string; soft: string; muted: string; track: string;
  /** The band behind the home header, and its swoosh. */
  band: string; bandDeep: string;
  red: string; redText: string; redTint: string; onRed: string; onRedMuted: string;
  right: string; rightBg: string; rightInk: string; wrongBg: string; wrongInk: string;
  /** The "Hvorfor?" card. */
  why: string; whyInk: string; whyMuted: string;
  tabBg: string; tabActive: string; tabActiveInk: string;
  shadow: string;
}

export const LIGHT: Palette = {
  scheme: "light",
  bg: "#FAF8F5", surface: "#FFFFFF", line: "#ECE6DE", border: "#E2DAD0", ink: "#1C1A17", soft: "#4A453F", muted: "#6E675F", track: "#F1ECE5",
  band: "#C8102E", bandDeep: "#A50D26",
  red: "#C8102E", redText: "#A30D25", redTint: "#FBE9EC", onRed: "#FFFFFF", onRedMuted: "rgba(255,255,255,0.86)",
  right: "#1F7A5C", rightBg: "#E7F3EC", rightInk: "#14513D", wrongBg: "#FCEDEF", wrongInk: "#8A0B20",
  why: "#1C1A17", whyInk: "#F4F1EC", whyMuted: "#BDB5AA",
  tabBg: "rgba(255,255,255,0.94)", tabActive: "#1C1A17", tabActiveInk: "#FFFFFF",
  shadow: "rgba(28,26,23,0.14)",
};

export const DARK: Palette = {
  scheme: "dark",
  bg: "#121110", surface: "#1C1A18", line: "#2C2925", border: "#3A3631", ink: "#F4F1EC", soft: "#C9C2B8", muted: "#A39C93", track: "#2C2925",
  band: "#9E0C24", bandDeep: "#840A1E",
  red: "#C8102E", redText: "#FF8C9C", redTint: "#3A1219", onRed: "#FFFFFF", onRedMuted: "rgba(255,255,255,0.86)",
  right: "#3FA57E", rightBg: "#12301F", rightInk: "#9BE3C1", wrongBg: "#3A1219", wrongInk: "#FFB4BF",
  why: "#2C2925", whyInk: "#F4F1EC", whyMuted: "#BDB5AA",
  tabBg: "rgba(28,26,24,0.94)", tabActive: "#F4F1EC", tabActiveInk: "#121110",
  shadow: "rgba(0,0,0,0.5)",
};

export const R = { card: 20, row: 18, option: 16, pill: 999 } as const;
export const GUTTER = 18;

/** The palette for the chosen theme, following the system when set to "system". */
export function useTheme(): Palette {
  const system = useColorScheme();
  const { meta } = useApp();
  const pick = meta.settings.theme === "system" ? (system === "dark" ? "dark" : "light") : meta.settings.theme;
  return pick === "dark" ? DARK : LIGHT;
}

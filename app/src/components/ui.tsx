// Small shared pieces: text styles, buttons, cards, a progress bar, the screen frame.
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { F } from "@/fonts";
import { GUTTER, R, useTheme } from "@/theme";

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const c = useTheme();
  return <Text style={[F.uiBold, { fontSize: 12, letterSpacing: 0.6, color: c.muted }, style]}>{children}</Text>;
}

export function Button({ label, onPress, kind = "primary", disabled, style }: {
  label: string; onPress: () => void; kind?: "primary" | "secondary" | "onRed"; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const bg = kind === "primary" ? c.red : kind === "onRed" ? "#FFFFFF" : c.surface;
  const fg = kind === "primary" ? c.onRed : kind === "onRed" ? c.red : c.ink;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{
        minHeight: 56, borderRadius: R.pill, backgroundColor: bg, alignItems: "center", justifyContent: "center", paddingHorizontal: 24,
        borderWidth: kind === "secondary" ? 1 : 0, borderColor: c.border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
      }, style]}
    >
      <Text style={[F.uiBlack, { fontSize: 17, color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <View style={[{
      backgroundColor: c.surface, borderRadius: R.card, borderWidth: c.scheme === "dark" ? 1 : 0, borderColor: c.line,
      shadowColor: "#1C1A17", shadowOpacity: c.scheme === "dark" ? 0 : 0.08, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: c.scheme === "dark" ? 0 : 2,
    }, style]}>{children}</View>
  );
}

/** A progress bar; `part` (≤ value) is drawn solid inside the lighter `value`: known within started. */
export function Bar({ value, part, color, height = 5 }: { value: number; part?: number; color?: string; height?: number }) {
  const c = useTheme();
  const pct = (x: number) => `${Math.round(Math.max(0, Math.min(1, x)) * 100)}%` as const;
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: c.track, overflow: "hidden" }}>
      <View style={{ width: pct(value), height, borderRadius: height / 2, backgroundColor: part === undefined ? (color ?? c.ink) : c.redText, opacity: part === undefined ? 1 : 0.45 }} />
      {part !== undefined && <View style={{ position: "absolute", width: pct(part), height, borderRadius: height / 2, backgroundColor: color ?? c.ink }} />}
    </View>
  );
}

/** A scrolling screen with safe-area padding; `bottom` leaves room for the floating tab bar. */
export function Screen({ children, bottom = 0, scroll = true }: { children: ReactNode; bottom?: number; scroll?: boolean }) {
  const c = useTheme();
  const inset = useSafeAreaInsets();
  const pad = { paddingTop: inset.top + 12, paddingBottom: inset.bottom + 24 + bottom, paddingHorizontal: GUTTER, gap: 14 };
  return scroll ? (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={[pad, { maxWidth: 560, width: "100%", alignSelf: "center" }]}>{children}</ScrollView>
  ) : (
    <View style={[{ flex: 1, backgroundColor: c.bg }, pad]}><View style={{ flex: 1, maxWidth: 560, width: "100%", alignSelf: "center", gap: 14 }}>{children}</View></View>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const c = useTheme();
  return <Text accessibilityRole="header" style={[F.uiBlack, { fontSize: 32, letterSpacing: -0.6, color: c.ink, marginTop: 8 }]}>{children}</Text>;
}

/** A row of choices, one selected (settings). */
export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const c = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={String(o.value)} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)}
            style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: R.pill, justifyContent: "center", backgroundColor: on ? c.tabActive : c.surface, borderWidth: 1, borderColor: on ? c.tabActive : c.border }}>
            <Text style={[F.uiBold, { fontSize: 14, color: on ? c.tabActiveInk : c.soft }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

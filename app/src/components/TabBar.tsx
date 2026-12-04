// The floating tab bar from the design: three tabs in a pill, and the red Eksamen button beside it.
import { router, type Tabs } from "expo-router";
import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { useTheme } from "@/theme";
import { Icon, type IconName } from "./Icon";

export const TAB_SPACE = 96;

const TABS: Record<string, { icon: IconName; label: () => string }> = {
  index: { icon: "home", label: () => t.tabs.home },
  questions: { icon: "list", label: () => t.tabs.questions },
  stats: { icon: "chart", label: () => t.tabs.stats },
};

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const c = useTheme();
  const inset = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" accessibilityLabel={t.tabs.menu} style={{ position: "absolute", left: 0, right: 0, bottom: inset.bottom + 14, alignItems: "center", paddingHorizontal: 12 }}>
      <View style={{ flexDirection: "row", gap: 8, width: "100%", maxWidth: 560 }}>
      <View style={{ flex: 1, height: 64, borderRadius: 32, backgroundColor: c.tabBg, borderWidth: 1, borderColor: c.line, flexDirection: "row", alignItems: "center", paddingHorizontal: 5, gap: 2, shadowColor: "#000", shadowOpacity: 0.14, shadowRadius: 28, shadowOffset: { width: 0, height: 8 }, elevation: 6 }}>
        {state.routes.map((route, i) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const on = state.index === i;
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: on }}
              onPress={() => { if (!on) navigateToTab(route.key); }}
              style={{ flex: 1, height: 54, borderRadius: 27, backgroundColor: on ? c.tabActive : "transparent", alignItems: "center", justifyContent: "center", gap: 2 }}>
              <Icon name={tab.icon} color={on ? c.tabActiveInk : c.soft} />
              <Text style={[F.uiBold, { fontSize: 11, color: on ? c.tabActiveInk : c.soft }]}>{tab.label()}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.push("/exam")}
        style={({ pressed }) => ({ width: 88, height: 64, borderRadius: 32, backgroundColor: c.red, alignItems: "center", justifyContent: "center", gap: 2, opacity: pressed ? 0.85 : 1, shadowColor: c.red, shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 6 })}>
        <Icon name="clock" color="#FFFFFF" />
        <Text style={[F.uiBlack, { fontSize: 11, color: "#FFFFFF" }]} numberOfLines={1}>{t.tabs.exam}</Text>
      </Pressable>
      </View>
    </View>
  );
}

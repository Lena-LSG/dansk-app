// The three tabs (home, questions, statistics) behind the floating tab bar.
import { Tabs } from "expo-router";
import { TabBar } from "@/components/TabBar";
import { useTheme } from "@/theme";

export default function TabsLayout() {
  const c = useTheme();
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="questions" />
      <Tabs.Screen name="stats" />
    </Tabs>
  );
}

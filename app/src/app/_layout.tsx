// Root layout: fonts, the app state provider, language and theme, the stack of screens, and the error boundary.
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { Pressable, Text, useColorScheme, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { F, useAppFonts } from "@/fonts";
import { setLang, t } from "@/i18n";
import { AppStateProvider, useApp } from "@/state/AppState";
import { DARK, LIGHT, useTheme } from "@/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const fonts = useAppFonts();
  const { ready, meta } = useApp();
  const c = useTheme();
  setLang(meta.settings.uiLang); // before any screen renders a string
  const go = fonts && ready;
  useEffect(() => { if (go) SplashScreen.hideAsync().catch(() => {}); }, [go]);
  return (
    <>
      <StatusBar style={c.scheme === "dark" ? "light" : "dark"} />
      {go ? (
        <Stack key={meta.settings.uiLang} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: "fade" }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="session" options={{ gestureEnabled: false }} />
          <Stack.Screen name="exam" options={{ gestureEnabled: false }} />
          <Stack.Screen name="language" />
          <Stack.Screen name="language-session" options={{ gestureEnabled: false }} />
          <Stack.Screen name="credits" />
          <Stack.Screen name="settings" options={{ presentation: "modal" }} />
        </Stack>
      ) : (
        <View style={{ flex: 1, backgroundColor: c.bg }} />
      )}
    </>
  );
}

export default function RootLayout() {
  const c = useColorScheme() === "dark" ? DARK : LIGHT;
  return (
    <SafeAreaProvider style={{ backgroundColor: c.bg }}>
      <AppStateProvider>
        <Gate />
      </AppStateProvider>
    </SafeAreaProvider>
  );
}

/** Never a blank page: show what broke and a way back. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const c = useColorScheme() === "dark" ? DARK : LIGHT;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: 24, justifyContent: "center", gap: 16 }}>
      <Text style={[F.uiBlack, { color: c.redText, fontSize: 28 }]}>{t.error.title}</Text>
      <Text style={[F.ui, { color: c.muted, fontSize: 15 }]}>{error.message}</Text>
      <Text style={[F.ui, { color: c.muted, fontSize: 15 }]}>{t.error.body}</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: 56, borderRadius: 28, backgroundColor: c.red, alignItems: "center", justifyContent: "center" }}>
        <Text style={[F.uiBlack, { color: "#FFFFFF", fontSize: 17 }]}>{t.error.retry}</Text>
      </Pressable>
    </View>
  );
}

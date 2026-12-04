// Settings: name, languages, appearance, the daily amount and the memory target, and what DANSK is made of.
import { router } from "expo-router";
import { Text, TextInput, View } from "react-native";
import { Button, Card, Label, Screen, Segmented, Title } from "@/components/ui";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { DEFAULT_SETTINGS, useApp, type Settings } from "@/state/AppState";
import { R, useTheme } from "@/theme";

export default function SettingsScreen() {
  const c = useTheme();
  const { meta, setMeta } = useApp();
  const s = meta.settings;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setMeta("settings", { ...DEFAULT_SETTINGS, ...s, [k]: v });

  return (
    <Screen>
      <Title>{t.settings.title}</Title>
      <Card style={{ padding: 16, gap: 10 }}>
        <Label>{t.settings.name.toUpperCase()}</Label>
        <TextInput value={s.name} onChangeText={(v) => set("name", v.slice(0, 40))} placeholder={t.settings.namePlaceholder} placeholderTextColor={c.muted}
          accessibilityLabel={t.settings.name} autoCapitalize="words" autoCorrect={false}
          style={[F.uiBold, { minHeight: 48, borderRadius: R.option, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14, fontSize: 16, color: c.ink, backgroundColor: c.bg }]} />
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Label>{t.settings.uiLang.toUpperCase()}</Label>
        <Segmented value={s.uiLang} onChange={(v) => set("uiLang", v)} options={[{ value: "da", label: t.lang.da }, { value: "en", label: t.lang.en }]} />
        <Label style={{ marginTop: 6 }}>{t.settings.qLang.toUpperCase()}</Label>
        <Segmented value={s.qLang} onChange={(v) => set("qLang", v)} options={[{ value: "da", label: t.lang.da }, { value: "en", label: t.lang.en }]} />
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Label>{t.settings.theme.toUpperCase()}</Label>
        <Segmented value={s.theme} onChange={(v) => set("theme", v)} options={(["system", "light", "dark"] as const).map((v) => ({ value: v, label: t.settings.themes[v] }))} />
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Label>{t.settings.newPerDay.toUpperCase()}</Label>
        <Segmented value={s.newPerDay} onChange={(v) => set("newPerDay", v)} options={[0, 5, 10, 15, 20, 30].map((v) => ({ value: v, label: String(v) }))} />
        <Label style={{ marginTop: 6 }}>{t.settings.langTarget.toUpperCase()}</Label>
        <Segmented value={s.langTarget} onChange={(v) => set("langTarget", v)} options={[10, 20, 30, 50, 80].map((v) => ({ value: v, label: String(v) }))} />
        <Label style={{ marginTop: 6 }}>{t.settings.retention.toUpperCase()}</Label>
        <Segmented value={s.retention} onChange={(v) => set("retention", v)} options={[0.85, 0.9, 0.95].map((v) => ({ value: v, label: `${Math.round(v * 100)} %` }))} />
        <Text style={[F.ui, { fontSize: 13, lineHeight: 19, color: c.muted }]}>{t.settings.retentionHelp}</Text>
      </Card>
      <Card style={{ padding: 16, gap: 8 }}>
        <Label>{t.settings.about.toUpperCase()}</Label>
        <Text style={[F.ui, { fontSize: 14, lineHeight: 21, color: c.soft }]}>{t.settings.aboutBody}</Text>
        <Button label={t.settings.credits} kind="secondary" onPress={() => router.push("/credits")} style={{ marginTop: 6 }} />
      </Card>
      <View style={{ marginTop: 4 }}>
        <Button label={t.settings.done} onPress={() => router.back()} />
      </View>
    </Screen>
  );
}

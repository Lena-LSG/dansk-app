// Sources and thanks: where the words and sentences come from, under which licences, and what the app is built on.
// The deck's own source list is shown as built, so this page can't drift from the data.
import { router } from "expo-router";
import { Linking, Pressable, Text } from "react-native";
import { Button, Card, Label, Screen, Title } from "@/components/ui";
import { F } from "@/fonts";
import { t } from "@/i18n";
import { DECK } from "@/lib/deck";
import { useTheme } from "@/theme";

const SOFTWARE = [
  { name: "ts-fsrs", licence: "MIT", url: "https://github.com/open-spaced-repetition/ts-fsrs" },
  { name: "Expo, React Native", licence: "MIT", url: "https://expo.dev" },
  { name: "Manrope, Fraunces", licence: "SIL OFL 1.1", url: "https://fonts.google.com" },
];

export default function Credits() {
  const c = useTheme();
  const open = (url: string) => { Linking.openURL(url).catch(() => {}); };
  return (
    <Screen>
      <Title>{t.credits.title}</Title>
      <Text style={[F.serifBody, { fontSize: 16, lineHeight: 24, color: c.ink }]}>{t.credits.intro}</Text>
      <Label style={{ marginTop: 4 }}>{t.credits.data}</Label>
      {DECK.sources.map((src) => (
        <Card key={src.name} style={{ padding: 16, gap: 6 }}>
          <Pressable accessibilityRole="link" onPress={() => open(src.url)}>
            <Text style={[F.uiBlack, { fontSize: 16, color: c.redText, textDecorationLine: "underline" }]}>{src.name}</Text>
          </Pressable>
          <Text style={[F.ui, { fontSize: 14, lineHeight: 20, color: c.soft }]}>{Object.entries(t.credits.uses).find(([k]) => src.name.startsWith(k))?.[1] ?? src.use}</Text>
          <Text style={[F.uiBold, { fontSize: 12, color: c.muted }]}>{t.credits.licence(src.licence, src.fetched)}</Text>
        </Card>
      ))}
      <Text style={[F.ui, { fontSize: 13, lineHeight: 19, color: c.muted }]}>{t.credits.deck(DECK.licence)}</Text>
      <Label style={{ marginTop: 4 }}>{t.credits.software}</Label>
      <Card style={{ padding: 16, gap: 10 }}>
        {SOFTWARE.map((x) => (
          <Pressable key={x.name} accessibilityRole="link" onPress={() => open(x.url)}>
            <Text style={[F.uiBold, { fontSize: 15, color: c.ink }]}>{x.name} <Text style={[F.ui, { color: c.muted }]}>· {x.licence}</Text></Text>
          </Pressable>
        ))}
      </Card>
      <Button label={t.settings.done} onPress={() => router.back()} style={{ marginTop: 4 }} />
    </Screen>
  );
}

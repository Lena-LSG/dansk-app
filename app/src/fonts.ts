// Manrope for the interface, Fraunces for questions and explanations. Bundled on every platform, web included: no
// font CDN, no third party seeing who studies when. Only the weights in use.
import { useFonts } from "expo-font";

export const F = {
  ui: { fontFamily: "Manrope_400Regular" },
  uiMedium: { fontFamily: "Manrope_500Medium" },
  uiBold: { fontFamily: "Manrope_700Bold" },
  uiBlack: { fontFamily: "Manrope_800ExtraBold" },
  serif: { fontFamily: "Fraunces_600SemiBold" },
  serifBody: { fontFamily: "Fraunces_500Medium" },
} as const;

export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    Manrope_400Regular: require("@expo-google-fonts/manrope/400Regular/Manrope_400Regular.ttf") as number, // Metro asset id
    Manrope_500Medium: require("@expo-google-fonts/manrope/500Medium/Manrope_500Medium.ttf") as number,
    Manrope_700Bold: require("@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf") as number,
    Manrope_800ExtraBold: require("@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf") as number,
    Fraunces_500Medium: require("@expo-google-fonts/fraunces/500Medium/Fraunces_500Medium.ttf") as number,
    Fraunces_600SemiBold: require("@expo-google-fonts/fraunces/600SemiBold/Fraunces_600SemiBold.ttf") as number,
  });
  return loaded || !!error; // on a font error, render with system fonts rather than not at all
}

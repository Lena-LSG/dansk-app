// Stroke icons from the design (24×24, round caps), drawn with react-native-svg so they scale and take a colour.
import Svg, { Circle, Path } from "react-native-svg";

const PATHS = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  list: "M4 5h16M4 12h16M4 19h10",
  chart: "M4 19V9M10 19V5M16 19v-7M21 19H3",
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M15 6l-6 6 6 6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  cross: "M7 7l10 10M17 7L7 17",
  building: "M3 10l9-6 9 6M5 10v9M19 10v9M9 10v9M15 10v9M3 21h18",
  chevron: "M9 6l6 6-6 6",
  flame: "M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 1 1.5 2 2 3 2-1-2-1-4 0-7z",
} as const;

export type IconName = keyof typeof PATHS | "clock";

export function Icon({ name, size = 20, color, width = 2 }: { name: IconName; size?: number; color: string; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {name === "clock" ? (
        <>
          <Circle cx={12} cy={13} r={8} />
          <Path d="M12 9v4l2.5 2.5M9 2h6" />
        </>
      ) : (
        <Path d={PATHS[name]} />
      )}
    </Svg>
  );
}

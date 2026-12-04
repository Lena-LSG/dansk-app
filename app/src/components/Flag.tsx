// The app's mark: Dannebrog in a white frame, as in the icon.
import Svg, { Rect } from "react-native-svg";

export function Flag({ width = 34, red = "#C8102E" }: { width?: number; red?: string }) {
  return (
    <Svg width={width} height={(width * 28) / 37} viewBox="0 0 37 28" accessibilityLabel="DANSK">
      <Rect width={37} height={28} rx={5} fill="#FFFFFF" />
      <Rect x={2} y={2} width={33} height={24} rx={3.5} fill={red} />
      <Rect x={12} y={2} width={4} height={24} fill="#FFFFFF" />
      <Rect x={2} y={12} width={33} height={4} fill="#FFFFFF" />
    </Svg>
  );
}

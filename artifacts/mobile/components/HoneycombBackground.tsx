import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';

/** The light honeycomb pattern behind the website's pages. */
export function HoneycombBackground() {
  const colors = useColors();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="honeycomb"
            width="56"
            height="100"
            patternUnits="userSpaceOnUse"
          >
            <Path
              d="M28 66L0 50L0 16L28 0L56 16L56 50L28 66L28 100M28 0L28 34L0 50L0 84L28 100L56 84L56 50L28 34"
              fill="none"
              stroke={colors.primary}
              strokeOpacity="0.09"
              strokeWidth="1.4"
            />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#honeycomb)" />
      </Svg>
    </View>
  );
}

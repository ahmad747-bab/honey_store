import { StyleSheet, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';

type HoneyFlowMarkProps = {
  size: number;
};

export function HoneyFlowMark({ size }: HoneyFlowMarkProps) {
  const colors = useColors();
  const markSize = size * 0.53;

  return (
    <View
      accessible
      accessibilityLabel="HoneyFlow"
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.23,
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <Svg width={markSize} height={markSize} viewBox="0 0 100 100">
        <Polygon
          points="50,4 88,26 88,74 50,96 12,74 12,26"
          fill="none"
          stroke={colors.primary}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <Path
          d="M50 24 C44 35 34 47 34 58 C34 68 41 75 50 75 C59 75 66 68 66 58 C66 47 56 35 50 24 Z"
          fill={colors.primary}
        />
        <Path
          d="M46 52 C43 57 44 63 48 66"
          fill="none"
          stroke={colors.card}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#6B4B25',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 2,
  },
});

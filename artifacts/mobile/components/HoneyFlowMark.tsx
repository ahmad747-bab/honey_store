import { Image, StyleSheet, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

/** Esraa Royal Honey logo in a gold ring, as in the website header. */
export function HoneyFlowMark({ size }: { size: number }) {
  const colors = useColors();
  const ring = Math.max(2, size * 0.045);

  return (
    <View
      accessible
      accessibilityLabel="عسل إسراء الملكي"
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring,
          borderColor: colors.primary,
        },
      ]}
    >
      <Image
        accessible={false}
        resizeMode="contain"
        source={require('../assets/images/store-logo.jpg')}
        style={{ width: size * 0.84, height: size * 0.84, borderRadius: size }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
});

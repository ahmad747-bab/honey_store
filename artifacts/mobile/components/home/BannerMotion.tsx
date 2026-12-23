import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Animated, StyleSheet, type ImageSourcePropType } from 'react-native';
import { useLoop } from '@/lib/motion';

/** The store banner breathes slowly, and a light passes over the jars now and then. */
export function BannerMotion({ source }: { source: ImageSourcePropType }) {
  const [width, setWidth] = useState(360);
  const zoom = useLoop(9000, { yoyo: true });
  const shine = useLoop(1500, { pause: 4200 });
  return (
    <>
      <Animated.Image
        accessible={false}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        resizeMode="cover"
        source={source}
        style={[styles.image, { transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }] }]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.shine,
          { transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-160, width + 80] }) }, { rotate: '18deg' }] },
        ]}
      >
        <LinearGradient
          colors={['rgba(255,236,179,0)', 'rgba(255,236,179,0.42)', 'rgba(255,236,179,0)']}
          end={{ x: 1, y: 0 }}
          start={{ x: 0, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
  shine: { position: 'absolute', top: -60, bottom: -60, left: 0, width: 80 },
});

import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import type { TrackingMapPoint } from './TrackingMap';

const TILE = 256;
const HEIGHT = 250;

/** Position in pixels on the whole-world map at a zoom level (Web Mercator). */
function project({ latitude, longitude }: TrackingMapPoint, zoom: number) {
  const size = TILE * 2 ** zoom;
  const sin = Math.sin((latitude * Math.PI) / 180);
  return {
    x: ((longitude + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

/** The browser map: the same OpenStreetMap pictures the website uses, with the courier and the address. */
export function TileMap({
  courier,
  destination,
}: {
  courier: TrackingMapPoint;
  destination: TrackingMapPoint | null;
}) {
  const [width, setWidth] = useState(0);
  // The closest zoom that shows both points.
  let zoom = 16;
  while (destination && width > 0 && zoom > 5) {
    const a = project(courier, zoom);
    const b = project(destination, zoom);
    if (Math.abs(a.x - b.x) < width - 110 && Math.abs(a.y - b.y) < HEIGHT - 120) break;
    zoom -= 1;
  }
  const from = project(courier, zoom);
  const to = destination ? project(destination, zoom) : null;
  const left = (to ? (from.x + to.x) / 2 : from.x) - width / 2;
  const top = (to ? (from.y + to.y) / 2 : from.y) - HEIGHT / 2;
  const at = (point: { x: number; y: number }) => ({ left: point.x - left, top: point.y - top });

  const tiles: Array<{ x: number; y: number }> = [];
  if (width > 0) {
    for (let x = Math.floor(left / TILE); x * TILE < left + width; x += 1) {
      for (let y = Math.floor(top / TILE); y * TILE < top + HEIGHT; y += 1) tiles.push({ x, y });
    }
  }
  const glide = { transitionProperty: 'left, top', transitionDuration: '900ms' } as unknown as ViewStyle;

  return (
    <View
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
      style={styles.map}
      testID="tracking-tile-map"
    >
      {tiles.map(({ x, y }) => (
        <Image
          accessible={false}
          key={`${zoom}/${x}/${y}`}
          source={{ uri: `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png` }}
          style={[styles.tile, { left: x * TILE - left, top: y * TILE - top }]}
        />
      ))}
      {to ? (
        <>
          <Svg height={HEIGHT} style={StyleSheet.absoluteFill} width={width}>
            <Line
              stroke="#a65109"
              strokeDasharray="7 7"
              strokeLinecap="round"
              strokeWidth="3.5"
              x1={from.x - left}
              x2={to.x - left}
              y1={from.y - top}
              y2={to.y - top}
            />
          </Svg>
          <View style={[styles.home, at(to)]}>
            <MaterialCommunityIcons name="home-heart" size={18} color="#ffefcc" />
          </View>
        </>
      ) : null}
      <View style={[styles.courier, at(from), glide]}>
        <MaterialCommunityIcons name="moped" size={24} color="#3a1a06" />
      </View>
      <Text style={styles.credit}>© OpenStreetMap</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { alignSelf: 'stretch', height: HEIGHT, borderRadius: 18, overflow: 'hidden', backgroundColor: '#ffefcc' },
  tile: { position: 'absolute', width: TILE, height: TILE },
  home: { position: 'absolute', width: 36, height: 36, marginLeft: -18, marginTop: -18, borderRadius: 18, backgroundColor: '#3a1a06', borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  courier: { position: 'absolute', width: 46, height: 46, marginLeft: -23, marginTop: -23, borderRadius: 23, backgroundColor: '#f9b021', borderWidth: 3, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  credit: { position: 'absolute', left: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 6, fontSize: 9, lineHeight: 15, color: '#3a1a06' },
});

import { Platform } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

/** The little honey bee of the checkout slide; it looks to the left unless `flip`. */
export function Bee({ size = 40, flip = false }: { size?: number; flip?: boolean }) {
  return (
    <Svg aria-hidden={Platform.OS === 'web' || undefined} height={size} viewBox="0 0 40 40" width={size}>
      <G transform={flip ? 'translate(40 0) scale(-1 1)' : undefined}>
        <Ellipse cx="25" cy="11" fill="#ffffff" fillOpacity="0.92" rx="5" ry="8.6" stroke="#c98a1a" strokeWidth="1" transform="rotate(24 25 11)" />
        <Ellipse cx="17.5" cy="11" fill="#ffffff" fillOpacity="0.92" rx="4.4" ry="7.6" stroke="#c98a1a" strokeWidth="1" transform="rotate(-12 17.5 11)" />
        <Path d="M32.6 22.4L38 24.4L32.4 26.6Z" fill="#3a1a06" />
        <Ellipse cx="21.5" cy="24" fill="#f7ab1c" rx="12.2" ry="8.6" stroke="#3a1a06" strokeWidth="1.3" />
        <Path d="M18.6 15.8Q21 24 18.6 32.2L22.4 32.5Q24.8 24 22.4 15.5Z" fill="#3a1a06" />
        <Path d="M26.4 16.4Q28.6 24 26.4 31.6L29.4 30.4Q31.4 24 29.4 17.6Z" fill="#3a1a06" />
        <Path d="M7.4 18.2Q6 13.6 2.8 13.6M11 17.2Q11 12.6 8 10.6" fill="none" stroke="#3a1a06" strokeLinecap="round" strokeWidth="1.4" />
        <Circle cx="10.4" cy="23.4" fill="#3a1a06" r="6.4" />
        <Circle cx="8.2" cy="22" fill="#ffffff" r="1.7" />
        <Circle cx="7.8" cy="22.2" fill="#3a1a06" r="0.8" />
        <Path d="M6.4 26.2Q8.2 27.8 10.2 26.8" fill="none" stroke="#ffd361" strokeLinecap="round" strokeWidth="1.1" />
      </G>
    </Svg>
  );
}

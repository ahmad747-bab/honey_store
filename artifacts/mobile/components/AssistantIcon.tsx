import Svg, { Circle, Path } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';

/** The website's assistant icon: a chat bubble inside a honeycomb cell. */
export function AssistantIcon({ size, onGold = false }: { size: number; onGold?: boolean }) {
  const colors = useColors();
  const line = onGold ? '#fff8e1' : colors.link;
  const bubble = onGold ? '#ffffff' : colors.link;
  const dots = onGold ? '#92400e' : colors.secondary;
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Path
        d="M14 2.2L24.2 8.1V19.9L14 25.8L3.8 19.9V8.1L14 2.2Z"
        fill={onGold ? 'rgba(255,255,255,0.18)' : 'none'}
        stroke={line}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <Path
        d="M8.5 10.5C8.5 9.4 9.4 8.5 10.5 8.5H17.5C18.6 8.5 19.5 9.4 19.5 10.5V15C19.5 16.1 18.6 17 17.5 17H12.3L9.3 19.5V17H10.5C9.4 17 8.5 16.1 8.5 15V10.5Z"
        fill={bubble}
      />
      {[11.5, 14, 16.5].map((x) => (
        <Circle key={x} cx={x} cy="12.75" r="1.05" fill={dots} />
      ))}
    </Svg>
  );
}

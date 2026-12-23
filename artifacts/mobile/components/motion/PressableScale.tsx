import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { usePressScale } from '@/lib/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A button that reacts to the touch: it sinks a little, then springs back. */
export function PressableScale({
  style,
  pressedScale,
  ...props
}: Omit<PressableProps, 'style' | 'onPressIn' | 'onPressOut'> & {
  style?: StyleProp<ViewStyle>;
  pressedScale?: number;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(pressedScale);
  return (
    <AnimatedPressable
      {...props}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[style, { transform: [{ scale }] }]}
    />
  );
}

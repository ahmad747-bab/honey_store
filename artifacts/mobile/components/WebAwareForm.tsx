import { createElement, type FormEvent, type ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type WebAwareFormProps = {
  children: ReactNode;
  onSubmit: () => void | Promise<void>;
  style?: StyleProp<ViewStyle>;
};

export function WebAwareForm({
  children,
  onSubmit,
  style,
}: WebAwareFormProps) {
  if (Platform.OS !== 'web') {
    return <View style={style}>{children}</View>;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSubmit();
  };
  const nativeStyle = StyleSheet.flatten(style);
  // A plain <form> does not know React Native's horizontal/vertical shorthands.
  const formStyle = {
    ...(nativeStyle ?? {}),
    boxSizing: 'border-box',
    paddingInline: nativeStyle?.paddingHorizontal,
    paddingBlock: nativeStyle?.paddingVertical,
    borderStyle: nativeStyle?.borderWidth ? 'solid' : undefined,
    display: 'flex',
    flexDirection: 'column',
  } as React.CSSProperties;

  return createElement(
    'form',
    {
      onSubmit: handleSubmit,
      style: formStyle,
    },
    children,
  );
}

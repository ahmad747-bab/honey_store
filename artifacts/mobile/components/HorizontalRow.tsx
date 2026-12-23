import { useRef } from 'react';
import { ScrollView, type ScrollViewInstance, type ScrollViewProps } from 'react-native';

/** A sideways list that starts from the reading side: from the right in Arabic. */
export function HorizontalRow({
  rtl,
  contentContainerStyle,
  ...props
}: Omit<ScrollViewProps, 'ref'> & { rtl: boolean }) {
  const scroller = useRef<ScrollViewInstance>(null);
  const placed = useRef(false);
  return (
    <ScrollView
      horizontal
      onContentSizeChange={(width) => {
        if (!rtl || placed.current || width <= 0) return;
        placed.current = true;
        scroller.current?.scrollToEnd({ animated: false });
      }}
      ref={scroller}
      showsHorizontalScrollIndicator={false}
      {...props}
      contentContainerStyle={[
        { flexDirection: rtl ? 'row-reverse' : 'row' },
        rtl && { flexGrow: 1 },
        contentContainerStyle,
      ]}
    />
  );
}

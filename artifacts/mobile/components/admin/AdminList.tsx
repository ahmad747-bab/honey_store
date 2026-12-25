import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdminFrame, Button, NO_OUTLINE, Notice, T, Toast, useSaid, useTone, type Icon, type Said } from '@/components/admin/AdminKit';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { adminError, useAdmin, useAdminAccess, useAdminAction, useAdminList, type Section } from '@/lib/admin';

/** Runs an action and says how it went. Resolves to true when it worked. */
export type Act = (path: string, body?: object) => Promise<boolean>;

export function useAct(say: (text: string, bad?: boolean) => void) {
  const action = useAdminAction();
  const act: Act = async (path, body) => {
    try {
      say((await action.mutateAsync({ path, body })).done);
      return true;
    } catch (error) {
      say(adminError(error), true);
      return false;
    }
  };
  return { act, busy: action.isPending };
}

/** A window that rises from the bottom, over the list. */
export function Sheet({ open, onClose, children, said, testID }: { open: boolean; onClose: () => void; children: ReactNode; said: Said | null; testID: string }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent transparent visible={open}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="إغلاق" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(34,16,10,0.55)' }]} testID={`${testID}-shade`} />
        <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.background, maxHeight: height * 0.92 }]} testID={testID}>
          <View style={styles.sheetTop}>
            <View style={[styles.grip, { backgroundColor: colors.border }]} />
            <Pressable accessibilityLabel="إغلاق" accessibilityRole="button" hitSlop={10} onPress={onClose} style={[styles.close, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`${testID}-close`}>
              <MaterialCommunityIcons color={colors.foreground} name="close" size={19} />
            </Pressable>
          </View>
          <KeyboardAwareScrollViewCompat bottomOffset={24} contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 16) + 20 }} showsVerticalScrollIndicator={false}>
            {children}
          </KeyboardAwareScrollViewCompat>
          <Toast said={said} />
        </View>
      </View>
    </Modal>
  );
}

function File<F>({ section, id, children }: { section: Section; id: number; children: (file: F) => ReactNode }) {
  const colors = useColors();
  const file = useAdmin<F>(`${section}/${id}`);
  if (file.data) return <>{children(file.data)}</>;
  if (file.isError) {
    return (
      <Notice body={adminError(file.error)} icon="alert-circle-outline" testID="admin-file-error" title="ما انفتح الملف">
        <Button busy={file.isFetching} kind="quiet" label="جرّب مرة تانية" onPress={() => void file.refetch()} style={{ alignSelf: 'stretch', marginTop: 8 }} testID="admin-file-retry" />
      </Notice>
    );
  }
  return <ActivityIndicator color={colors.primary} size="large" style={{ marginVertical: 70 }} />;
}

export type Filter = { key: string; label: string; alert?: boolean };

/**
 * One section: filters with counts, search, the list, and the opened item in a sheet.
 * Opens on ?status= and ?order= (any item id), so a notification can lead straight to an item.
 */
export function AdminList<R extends { id: number }, F>({
  section,
  title,
  filters,
  hint,
  empty,
  row,
  file,
}: {
  section: Section;
  title: string;
  filters: Filter[];
  /** Search placeholder; without it there is no search box. */
  hint?: string;
  empty: { icon: Icon; title: string; body: string };
  row: (item: R) => ReactNode;
  file: (item: F, tools: { act: Act; busy: boolean; close: () => void; say: (text: string, bad?: boolean) => void }) => ReactNode;
}) {
  const colors = useColors();
  const chosen = useTone()('dark');
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ status?: string; order?: string; q?: string }>();
  const access = useAdminAccess();
  const [status, setStatus] = useState(filters.some((f) => f.key === params.status) ? String(params.status) : filters[0].key);
  const [typed, setTyped] = useState(params.q ?? '');
  const [search, setSearch] = useState(typed);
  const [openId, setOpenId] = useState<number | null>(null);
  const [pulling, setPulling] = useState(false);
  const { said, say } = useSaid();
  const { act, busy } = useAct(say);
  const list = useAdminList<R>(section, status, search, access === 'admin');

  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 350);
    return () => clearTimeout(timer);
  }, [typed]);

  // A notification, or a row on the first page, names what to open.
  useEffect(() => {
    const id = Number(params.order);
    if (id > 0) setOpenId(id);
  }, [params.order]);

  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  // A new item can push the last one of a page onto the next page: show it once.
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  const counts = list.data?.pages[0]?.counts ?? {};
  const close = () => setOpenId(null);

  const top = (
    <View style={styles.top}>
      {hint ? (
        <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <MaterialCommunityIcons color={colors.mutedForeground} name="magnify" size={20} />
          <TextInput
            accessibilityLabel={hint}
            onChangeText={setTyped}
            placeholder={hint}
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="search"
            style={[styles.searchInput, NO_OUTLINE, { color: colors.foreground }]}
            testID={`${section}-search`}
            value={typed}
          />
          {typed ? (
            <Pressable accessibilityLabel="امسح البحث" accessibilityRole="button" hitSlop={10} onPress={() => setTyped('')} testID={`${section}-search-clear`}>
              <MaterialCommunityIcons color={colors.mutedForeground} name="close-circle" size={19} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <ScrollView contentContainerStyle={styles.chips} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, transform: [{ scaleX: -1 }] }}>
        {filters
          .filter((f) => !f.alert || f.key === status || counts[f.key] > 0)
          .map((f) => {
            const selected = f.key === status;
            const n = counts[f.key] ?? 0;
            return (
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                key={f.key}
                onPress={() => setStatus(f.key)}
                style={[styles.chip, { transform: [{ scaleX: -1 }], backgroundColor: selected ? chosen[0] : colors.card, borderColor: selected ? chosen[0] : f.alert ? colors.destructive : colors.border }]}
                testID={`${section}-filter-${f.key}`}
              >
                <T color={selected ? chosen[1] : f.alert ? colors.destructive : undefined} size={12} weight="bold">{f.label}</T>
                {n > 0 ? <T color={selected ? chosen[1] : colors.mutedForeground} size={11} weight="semi">{n}</T> : null}
              </Pressable>
            );
          })}
      </ScrollView>
    </View>
  );

  return (
    <AdminFrame
      overlay={
        <>
          {openId === null ? <Toast said={said} /> : null}
          <Sheet onClose={close} open={openId !== null} said={said} testID={`${section}-sheet`}>
            {openId !== null ? <File<F> id={openId} key={openId} section={section}>{(item) => file(item, { act, busy, close, say })}</File> : null}
          </Sheet>
        </>
      }
      testID={`admin-${section}`}
      title={title}
      top={top}
    >
      <FlatList
        ListEmptyComponent={
          list.isError ? (
            <Notice body={adminError(list.error)} icon="wifi-off" testID={`${section}-error`} title="ما وصلت القائمة">
              <Button busy={list.isFetching} kind="quiet" label="جرّب مرة تانية" onPress={() => void list.refetch()} style={{ alignSelf: 'stretch', marginTop: 8 }} testID={`${section}-retry`} />
            </Notice>
          ) : list.isPending ? (
            <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 60 }} />
          ) : (
            <Notice body={search ? `جرّب كلمة تانية غير «${search}».` : empty.body} icon={search ? 'magnify-close' : empty.icon} testID={`${section}-empty`} title={search ? 'ما لقيت شي' : empty.title} />
          )
        }
        ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={{ margin: 16 }} /> : undefined}
        contentContainerStyle={[styles.list, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
        data={unique}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        onEndReached={() => (list.hasNextPage && !list.isFetchingNextPage ? void list.fetchNextPage() : undefined)}
        onEndReachedThreshold={0.4}
        onRefresh={() => {
          setPulling(true);
          void list.refetch().finally(() => setPulling(false));
        }}
        refreshing={pulling}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => setOpenId(item.id)}
            style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.muted : colors.card, borderColor: colors.border }]}
            testID={`${section}-row-${item.id}`}
          >
            {row(item)}
          </Pressable>
        )}
        showsVerticalScrollIndicator={false}
        style={{ opacity: list.isPlaceholderData ? 0.55 : 1 }}
      />
    </AdminFrame>
  );
}

const styles = StyleSheet.create({
  top: { width: '100%', maxWidth: 620, alignSelf: 'center', gap: 9, paddingBottom: 9 },
  search: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginHorizontal: 16, borderWidth: 1, borderRadius: 16, paddingHorizontal: 13, height: 46 },
  searchInput: { flex: 1, minWidth: 0, height: 44, fontFamily: 'Cairo_500Medium', fontSize: 14, textAlign: 'right', writingDirection: 'rtl' },
  chips: { gap: 7, paddingHorizontal: 16 },
  chip: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, height: 36 },
  list: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16, gap: 9, flexGrow: 1 },
  row: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, padding: 13 },
  sheet: { width: '100%', maxWidth: 620, alignSelf: 'center', borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  sheetTop: { height: 50, justifyContent: 'center', paddingHorizontal: 14 },
  grip: { position: 'absolute', top: 9, alignSelf: 'center', width: 42, height: 5, borderRadius: 3 },
  close: { position: 'absolute', left: 14, top: 9, width: 34, height: 34, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
});

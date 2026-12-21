import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type Context } from 'react';
import { ActivityIndicator, View, useColorScheme } from 'react-native';
import { getGetAccountQueryKey, useGetAccount, useUpdateAccount, type AccountData } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from './AuthProvider';

type Locale = 'ar' | 'en';
type Theme = 'system' | 'light' | 'dark';
type LayoutDirection = 'rtl' | 'ltr';
type AppPreferenceSettings = AccountData['appPreferences'];
type Preferences = {
  locale: Locale;
  theme: Theme;
  automaticDirection: boolean;
  layoutDirection: LayoutDirection;
  ready: boolean;
  setLocale: (locale: Locale) => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
  setAutomaticDirection: (enabled: boolean) => Promise<void>;
};
// Expo can evaluate a provider module in more than one async route bundle.
// Keep the context identity shared so those consumers see the root provider.
const preferenceContextGlobal = globalThis as typeof globalThis & {
  __HONEYFLOW_APP_PREFERENCES_CONTEXT__?: Context<Preferences | null>;
};
const Context = preferenceContextGlobal.__HONEYFLOW_APP_PREFERENCES_CONTEXT__ ??=
  createContext<Preferences | null>(null);
const LANGUAGE_KEY = 'honeyflow.preferences.language';
const THEME_KEY = 'honeyflow.preferences.theme';
const AUTO_DIRECTION_KEY = 'honeyflow.preferences.automatic-direction';
const LAYOUT_DIRECTION_KEY = 'honeyflow.preferences.layout-direction';

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  const { isSessionReady, accessToken } = useAuth();
  const queryClient = useQueryClient();
  const accountQuery = useGetAccount({ query: { enabled: isSessionReady && Boolean(accessToken), retry: false } });
  const updateAccount = useUpdateAccount();
  const [locale, setLocaleState] = useState<Locale>('ar');
  const [theme, setThemeState] = useState<Theme>('system');
  const [automaticDirection, setAutomaticDirectionState] = useState(true);
  const [layoutDirection, setLayoutDirection] = useState<LayoutDirection>('rtl');
  const [ready, setReady] = useState(false);
  const [preferencesOwner, setPreferencesOwner] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.multiGet([LANGUAGE_KEY, THEME_KEY, AUTO_DIRECTION_KEY, LAYOUT_DIRECTION_KEY]).then((values) => {
      if (!mounted) return;
      if (values[0]?.[1] === 'en') setLocaleState('en');
      const savedTheme = values[1]?.[1];
      if (savedTheme === 'light' || savedTheme === 'dark') setThemeState(savedTheme);
      if (values[2]?.[1] === 'false') setAutomaticDirectionState(false);
      const savedDirection = values[3]?.[1];
      if (savedDirection === 'rtl' || savedDirection === 'ltr') setLayoutDirection(savedDirection);
      else if (values[0]?.[1] === 'en') setLayoutDirection('ltr');
    }).catch(() => {
      // Non-sensitive preferences may be unavailable; retain system/Arabic defaults.
    }).finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const remote = accountQuery.data?.appPreferences;
    const userId = accountQuery.data?.user.id;
    if (!isSessionReady || !accessToken || !remote || !userId || preferencesOwner === userId) return;
    setPreferencesOwner(userId);
    setLocaleState(remote.locale);
    setThemeState(remote.theme);
    setAutomaticDirectionState(remote.automaticDirection);
    setLayoutDirection(remote.layoutDirection);
    void AsyncStorage.multiSet([
      [LANGUAGE_KEY, remote.locale],
      [THEME_KEY, remote.theme],
      [AUTO_DIRECTION_KEY, String(remote.automaticDirection)],
      [LAYOUT_DIRECTION_KEY, remote.layoutDirection],
    ]).catch(() => {
      // The authenticated API remains the source of truth when local storage is unavailable.
    });
  }, [accessToken, accountQuery.data, isSessionReady, preferencesOwner]);

  useEffect(() => {
    if (!accessToken) setPreferencesOwner(null);
  }, [accessToken]);

  const saveAppPreferences = useCallback(async (next: AppPreferenceSettings) => {
    if (isSessionReady && accessToken) {
      const updated = await updateAccount.mutateAsync({ data: { appPreferences: next } });
      queryClient.setQueryData(getGetAccountQueryKey(), updated);
      await AsyncStorage.multiSet([
        [LANGUAGE_KEY, next.locale],
        [THEME_KEY, next.theme],
        [AUTO_DIRECTION_KEY, String(next.automaticDirection)],
        [LAYOUT_DIRECTION_KEY, next.layoutDirection],
      ]).catch(() => {
        // The authenticated profile remains authoritative after a local storage failure.
      });
    } else {
      await AsyncStorage.multiSet([
        [LANGUAGE_KEY, next.locale],
        [THEME_KEY, next.theme],
        [AUTO_DIRECTION_KEY, String(next.automaticDirection)],
        [LAYOUT_DIRECTION_KEY, next.layoutDirection],
      ]);
    }
    setLocaleState(next.locale);
    setThemeState(next.theme);
    setAutomaticDirectionState(next.automaticDirection);
    setLayoutDirection(next.layoutDirection);
  }, [accessToken, isSessionReady, queryClient, updateAccount]);

  const setLocale = useCallback(async (value: Locale) => {
    await saveAppPreferences({
      locale: value,
      theme,
      automaticDirection,
      layoutDirection: automaticDirection ? (value === 'ar' ? 'rtl' : 'ltr') : layoutDirection,
    });
  }, [automaticDirection, layoutDirection, saveAppPreferences, theme]);

  const setTheme = useCallback(async (value: Theme) => {
    await saveAppPreferences({ locale, theme: value, automaticDirection, layoutDirection });
  }, [automaticDirection, layoutDirection, locale, saveAppPreferences]);

  const setAutomaticDirection = useCallback(async (enabled: boolean) => {
    await saveAppPreferences({
      locale,
      theme,
      automaticDirection: enabled,
      layoutDirection: enabled ? (locale === 'ar' ? 'rtl' : 'ltr') : layoutDirection,
    });
  }, [layoutDirection, locale, saveAppPreferences, theme]);

  const value = useMemo(() => ({
    locale, theme, automaticDirection, layoutDirection, ready,
    setLocale, setTheme, setAutomaticDirection,
  }), [locale, theme, automaticDirection, layoutDirection, ready, setLocale, setTheme, setAutomaticDirection]);
  return (
    <Context.Provider value={value}>
      {ready ? children : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator /></View>}
    </Context.Provider>
  );
}

export function useAppPreferences() {
  const value = useContext(Context);
  if (!value) throw new Error('useAppPreferences must be used inside AppPreferencesProvider.');
  return value;
}

export function useAppColorScheme() {
  const { theme } = useAppPreferences();
  const system = useColorScheme();
  return theme === 'system' ? system : theme;
}

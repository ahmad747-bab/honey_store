import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View, useColorScheme } from 'react-native';

type Locale = 'ar' | 'en';
type Theme = 'system' | 'light' | 'dark';
type Preferences = {
  locale: Locale;
  theme: Theme;
  ready: boolean;
  setLocale: (locale: Locale) => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
};
const Context = createContext<Preferences | null>(null);
const LANGUAGE_KEY = 'honeyflow.preferences.language';
const THEME_KEY = 'honeyflow.preferences.theme';

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('ar');
  const [theme, setThemeState] = useState<Theme>('system');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    AsyncStorage.multiGet([LANGUAGE_KEY, THEME_KEY]).then((values) => {
      if (!mounted) return;
      if (values[0]?.[1] === 'en') setLocaleState('en');
      const savedTheme = values[1]?.[1];
      if (savedTheme === 'light' || savedTheme === 'dark') setThemeState(savedTheme);
    }).catch(() => {
      // Non-sensitive preferences may be unavailable; retain system/Arabic defaults.
    }).finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; };
  }, []);
  const setLocale = useCallback(async (value: Locale) => {
    await AsyncStorage.setItem(LANGUAGE_KEY, value);
    setLocaleState(value);
  }, []);
  const setTheme = useCallback(async (value: Theme) => {
    await AsyncStorage.setItem(THEME_KEY, value);
    setThemeState(value);
  }, []);
  const value = useMemo(() => ({ locale, theme, ready, setLocale, setTheme }), [locale, theme, ready, setLocale, setTheme]);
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

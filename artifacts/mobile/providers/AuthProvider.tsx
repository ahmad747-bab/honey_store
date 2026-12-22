import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  setAuthTokenGetter,
  setBaseUrl,
  setFetchDiagnosticsEnabled,
  type RegistrationRequest,
  type VerificationChannel,
  type VerificationDelivery,
  type VerificationPurpose,
} from '@workspace/api-client-react';

const SESSION_STORAGE_KEY = 'honeyflow.session.access-token';

export type RegistrationDraft = Pick<
  RegistrationRequest,
  'fullName' | 'email' | 'phone' | 'password' | 'city' | 'address' | 'acceptedTerms'
>;

export type PendingVerification = {
  contact: string;
  channel: VerificationChannel;
  purpose: VerificationPurpose;
  delivery: VerificationDelivery | null;
};

type AuthContextValue = {
  accessToken: string | null;
  isSessionReady: boolean;
  registrationDraft: RegistrationDraft | null;
  pendingVerification: PendingVerification | null;
  resetToken: string | null;
  saveSession: (accessToken: string | null) => Promise<void>;
  setRegistrationDraft: (draft: RegistrationDraft | null) => void;
  setPendingVerification: (pending: PendingVerification | null) => void;
  setResetToken: (token: string | null) => void;
  clearAuthFlow: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Esraa Royal Honey server (Laravel). EXPO_PUBLIC_API_URL still overrides it.
const STORE_SERVER_URL = 'https://chuck-rind-golf.ngrok-free.dev/app';

function getApiOrigin(): string | null {
  const explicitApiUrl =
    process.env.EXPO_PUBLIC_API_URL?.trim() || STORE_SERVER_URL;
  if (explicitApiUrl) {
    return explicitApiUrl.replace(/\/api\/?$/, '').replace(/\/+$/, '');
  }

  // Replit routes /api paths to the API service on the Expo hostname.
  // Keep browser preview requests same-origin to avoid its cross-origin fetch path.
  if (Platform.OS === 'web') return null;

  const configured = process.env.EXPO_PUBLIC_DOMAIN
    ? `https://${process.env.EXPO_PUBLIC_DOMAIN}`
    : '';
  if (!configured) return null;
  return configured.replace(/\/api\/?$/, '').replace(/\/+$/, '');
}

async function readStoredAccessToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(SESSION_STORAGE_KEY);
  }
  return SecureStore.getItemAsync(SESSION_STORAGE_KEY);
}

async function writeStoredAccessToken(token: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (token) await AsyncStorage.setItem(SESSION_STORAGE_KEY, token);
    else await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  if (token) await SecureStore.setItemAsync(SESSION_STORAGE_KEY, token);
  else await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
}

setBaseUrl(getApiOrigin());
setAuthTokenGetter(readStoredAccessToken);
setFetchDiagnosticsEnabled(__DEV__);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [registrationDraft, setRegistrationDraft] =
    useState<RegistrationDraft | null>(null);
  const [pendingVerification, setPendingVerification] =
    useState<PendingVerification | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    readStoredAccessToken()
      .then((token) => {
        if (mounted) setAccessToken(token);
      })
      .catch(() => {
        if (mounted) setAccessToken(null);
      })
      .finally(() => {
        if (mounted) setIsSessionReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const saveSession = useCallback(async (token: string | null) => {
    await queryClient.cancelQueries();
    await writeStoredAccessToken(token);
    queryClient.clear();
    setAccessToken(token);
  }, [queryClient]);

  const clearAuthFlow = useCallback(() => {
    setRegistrationDraft(null);
    setPendingVerification(null);
    setResetToken(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      accessToken,
      isSessionReady,
      registrationDraft,
      pendingVerification,
      resetToken,
      saveSession,
      setRegistrationDraft,
      setPendingVerification,
      setResetToken,
      clearAuthFlow,
    }),
    [
      accessToken,
      isSessionReady,
      registrationDraft,
      pendingVerification,
      resetToken,
      saveSession,
      clearAuthFlow,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}

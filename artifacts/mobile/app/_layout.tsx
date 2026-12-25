import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BiometricLock } from '@/components/BiometricLock';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { CartFly } from '@/components/motion/CartFly';
import { OrderUpdateBanner } from '@/components/OrderUpdateBanner';
import { PushListener } from '@/components/PushListener';
import { AuthProvider } from '@/providers/AuthProvider';
import { CartProvider } from '@/providers/CartProvider';
import { AppPreferencesProvider, useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import {
  Cairo_400Regular,
  Cairo_500Medium,
  Cairo_600SemiBold,
  Cairo_700Bold,
  useFonts,
} from '@expo-google-fonts/cairo';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  const { layoutDirection } = useAppPreferences();
  // Every screen mirrors its own rows for Arabic (row-reverse), so the base must stay
  // left-to-right: an RTL base would flip those rows a second time.
  const colors = useOnboardingColors();
  return (
    <Stack screenOptions={{ headerShown: false, animation: layoutDirection === 'rtl' ? 'slide_from_left' : 'slide_from_right', contentStyle: { backgroundColor: colors.background, direction: 'ltr' } }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="register" options={{ headerShown: false }} />
      <Stack.Screen name="account-type" options={{ headerShown: false }} />
      <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
      <Stack.Screen name="otp-verification" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ headerShown: false }} />
      <Stack.Screen name="home" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="categories" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="product-listing" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="search" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="assistant" options={{ headerShown: false }} />
      <Stack.Screen name="scan" options={{ headerShown: false }} />
      <Stack.Screen name="royal" options={{ headerShown: false, animation: 'fade_from_bottom' }} />
      <Stack.Screen name="hive" options={{ headerShown: false }} />
      <Stack.Screen name="cabinet" options={{ headerShown: false }} />
      <Stack.Screen name="favorites" options={{ headerShown: false }} />
      <Stack.Screen name="cart" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="checkout" options={{ headerShown: false }} />
      <Stack.Screen name="order-confirmation" options={{ headerShown: false }} />
      <Stack.Screen name="order-tracking" options={{ headerShown: false }} />
      <Stack.Screen name="delivery-agent" options={{ headerShown: false }} />
      <Stack.Screen name="delivery-dashboard" options={{ headerShown: false }} />
      <Stack.Screen name="delivery-history" options={{ headerShown: false }} />
      <Stack.Screen name="delivery-details" options={{ headerShown: false }} />
      <Stack.Screen name="professional-registration" options={{ headerShown: false }} />
      <Stack.Screen name="admin" options={{ headerShown: false }} />
      <Stack.Screen name="admin-orders" options={{ headerShown: false }} />
      <Stack.Screen name="admin-products" options={{ headerShown: false }} />
      <Stack.Screen name="admin-business" options={{ headerShown: false }} />
      <Stack.Screen name="admin-offers" options={{ headerShown: false }} />
      <Stack.Screen name="admin-messages" options={{ headerShown: false }} />
      <Stack.Screen name="admin-professional-applications" options={{ headerShown: false }} />
      <Stack.Screen name="admin-delivery-pricing" options={{ headerShown: false }} />
      <Stack.Screen name="admin-product-families" options={{ headerShown: false }} />
      <Stack.Screen name="admin-payment-confirmation" options={{ headerShown: false }} />
      <Stack.Screen name="pharmacist-license-upload" options={{ headerShown: false }} />
      <Stack.Screen name="account-verification-status" options={{ headerShown: false }} />
      <Stack.Screen name="quotation-request" options={{ headerShown: false }} />
      <Stack.Screen name="quotation-details" options={{ headerShown: false }} />
      <Stack.Screen name="payment-success" options={{ headerShown: false }} />
      <Stack.Screen name="account" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="delivery-address" options={{ headerShown: false }} />
      <Stack.Screen name="delivery-method" options={{ headerShown: false }} />
      <Stack.Screen name="payment-method" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ...MaterialCommunityIcons.font,
    ElMessiri_700Bold: require('../assets/fonts/ElMessiri_700Bold.ttf'),
    Cairo_400Regular,
    Cairo_500Medium,
    Cairo_600SemiBold,
    Cairo_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AppPreferencesProvider>
            <CartProvider>
              <GestureHandlerRootView>
                <KeyboardProvider>
                  <ErrorBoundary>
                    <BiometricLock>
                      <RootLayoutNav />
                      <CartFly />
                      <OrderUpdateBanner />
                      <PushListener />
                    </BiometricLock>
                  </ErrorBoundary>
                </KeyboardProvider>
              </GestureHandlerRootView>
            </CartProvider>
          </AppPreferencesProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

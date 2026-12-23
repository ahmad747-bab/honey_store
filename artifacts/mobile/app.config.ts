import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  const androidMapsApiKey =
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY?.trim() || undefined;
  const iosMapsApiKey =
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY?.trim() || undefined;

  return {
    ...config,
    name: "عسل إسراء الملكي",
    slug: "mobile",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "mobile",
    userInterfaceStyle: "automatic",
    ios: {
      ...config.ios,
      supportsTablet: false,
      ...(iosMapsApiKey
        ? {
            config: {
              googleMapsApiKey: iosMapsApiKey,
            },
          }
        : {}),
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          "Esraa Royal Honey uses your location only while you are actively delivering an assigned order so the customer can see verified delivery progress.",
      },
    },
    android: {
      ...config.android,
      ...(androidMapsApiKey
        ? {
            config: {
              googleMaps: {
                apiKey: androidMapsApiKey,
              },
            },
          }
        : {}),
      permissions: ["ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION", "CAMERA"],
    },
    web: {
      favicon: "./assets/images/icon.png",
      output: "static",
    },
    plugins: [
      "expo-router",
      "expo-secure-store",
      [
        "expo-camera",
        {
          cameraPermission:
            "Esraa Royal Honey uses the camera only to read the code on a jar.",
          recordAudioAndroid: false,
          microphonePermission: false,
          barcodeScannerEnabled: true,
        },
      ],
      [
        "expo-location",
        {
          locationWhenInUsePermission:
            "Esraa Royal Honey uses your location only during active assigned deliveries.",
          isIosBackgroundLocationEnabled: false,
          isAndroidBackgroundLocationEnabled: false,
        },
      ],
    ],
    extra: {
      ...config.extra,
      googleMapsAndroidConfigured: Boolean(androidMapsApiKey),
      googleMapsIosConfigured: Boolean(iosMapsApiKey),
    },
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
  };
};

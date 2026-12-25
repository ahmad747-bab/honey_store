import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  const androidMapsApiKey =
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY?.trim() || undefined;
  const iosMapsApiKey =
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY?.trim() || undefined;
  // Set by scripts/build-web-app.js: one page that runs under the store's own address.
  const webAppBase = process.env.WEB_APP_BASE;
  // Notifications in the APK need a free Expo project and Firebase's google-services.json
  // (an EAS file variable named GOOGLE_SERVICES_JSON).
  const easProjectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim();
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;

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
      bundleIdentifier: "com.esraahoney.app",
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
      package: "com.esraahoney.app",
      ...(googleServicesFile ? { googleServicesFile } : {}),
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
      output: webAppBase ? "single" : "static",
    },
    plugins: [
      "expo-router",
      "expo-secure-store",
      [
        "expo-camera",
        {
          cameraPermission:
            "Esraa Royal Honey uses the camera to read the code on a jar and to photograph your business document.",
          recordAudioAndroid: false,
          microphonePermission: false,
          barcodeScannerEnabled: true,
        },
      ],
      [
        "expo-image-picker",
        {
          photosPermission:
            "Esraa Royal Honey uses the photo you choose as your business document.",
          cameraPermission:
            "Esraa Royal Honey uses the camera to read the code on a jar and to photograph your business document.",
          microphonePermission: false,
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
      [
        "expo-local-authentication",
        {
          faceIDPermission: "Esraa Royal Honey uses Face ID to open your account.",
        },
      ],
      [
        "expo-sensors",
        {
          motionPermission:
            "Esraa Royal Honey notices when you shake your phone to reveal a hidden offer.",
        },
      ],
      ["expo-notifications", { color: "#f2a516", defaultChannel: "orders" }],
    ],
    extra: {
      ...config.extra,
      googleMapsAndroidConfigured: Boolean(androidMapsApiKey),
      googleMapsIosConfigured: Boolean(iosMapsApiKey),
      ...(easProjectId ? { eas: { projectId: easProjectId } } : {}),
    },
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
      ...(webAppBase ? { baseUrl: webAppBase } : {}),
    },
  };
};

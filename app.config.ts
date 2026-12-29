import type { ConfigContext, ExpoConfig } from 'expo/config';

const APP_DOMAIN = process.env.EXPO_PUBLIC_APP_DOMAIN ?? 'getaway.app'; // placeholder; set in .env / EAS
const IS_DEV = process.env.APP_VARIANT === 'development';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_DEV ? 'Getaway (Dev)' : 'Getaway',
  slug: 'getaway',
  scheme: 'getaway',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: IS_DEV ? 'app.getaway.dev' : 'app.getaway',
    supportsTablet: false,
    associatedDomains: [`applinks:${APP_DOMAIN}`],
    infoPlist: {
      // Purpose strings: plain, specific, and honest about what is shared and with whom.
      NSLocationWhenInUseUsageDescription:
        'Getaway shows your position on the trip map and, if you choose, shares it with your trip group.',
      NSLocationAlwaysAndWhenInUseUsageDescription:
        'If you choose to share your location until the trip ends, Getaway keeps sharing it with your trip group when the app is closed. You can stop any time.',
      NSPhotoLibraryUsageDescription: 'Pick photos to add to your trip memories. Only your trip group can see them.',
      NSCameraUsageDescription: 'Take a photo of a receipt or a trip memory.',
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: IS_DEV ? 'app.getaway.dev' : 'app.getaway',
    adaptiveIcon: {
      backgroundColor: '#F7F4F0',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: APP_DOMAIN, pathPrefix: '/join' }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
    permissions: [
      'android.permission.ACCESS_COARSE_LOCATION',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_LOCATION',
      'android.permission.POST_NOTIFICATIONS',
    ],
    blockedPermissions: ['android.permission.READ_CONTACTS', 'android.permission.RECORD_AUDIO'],
  },
  web: {
    output: 'single',
    favicon: './assets/favicon.png',
    bundler: 'metro',
  },
  plugins: [
    // One web bundle (no per-route lazy chunks) so a loaded page keeps working offline, incl. SOS.
    ['expo-router', { asyncRoutes: { web: false, default: false } }],
    'expo-dev-client',
    [
      'expo-font',
      {
        fonts: [
          'node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf',
          'node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf',
          'node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf',
          'node_modules/@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf',
        ],
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 180,
        resizeMode: 'contain',
        backgroundColor: '#F7F4F0',
        dark: { image: './assets/splash-icon-dark.png', backgroundColor: '#111111' },
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Getaway shows your position on the trip map and, if you choose, shares it with your trip group.',
        locationAlwaysAndWhenInUsePermission:
          'If you choose to share your location until the trip ends, Getaway keeps sharing it with your trip group when the app is closed. You can stop any time.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/notification-icon.png',
        color: '#CB6541',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Pick photos to add to your trip memories. Only your trip group can see them.',
        cameraPermission: 'Take a photo of a receipt or a trip memory.',
        microphonePermission: false,
      },
    ],
    'expo-web-browser',
    'expo-secure-store',
    'expo-sharing',
    'expo-image',
    'expo-task-manager',
    // Mapbox SDK download token (if your account needs one): RNMAPBOX_MAPS_DOWNLOAD_TOKEN env at build time.
    ['@rnmapbox/maps', {}],
    ['@sentry/react-native', { organization: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT }],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    appDomain: APP_DOMAIN,
    eas: { projectId: process.env.EAS_PROJECT_ID },
  },
});

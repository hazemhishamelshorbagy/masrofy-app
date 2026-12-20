import Constants from 'expo-constants';

/**
 * Public app settings from apps/mobile/.env (variables must start with EXPO_PUBLIC_).
 * These end up inside the app, so never put secrets here.
 */
export const config = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000',
  google: {
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '',
  },
  version: Constants.expoConfig?.version ?? '0.0.0',
};

/** Google button shows only when at least one client id is configured. */
export const isGoogleConfigured = Boolean(
  config.google.webClientId || config.google.iosClientId || config.google.androidClientId,
);

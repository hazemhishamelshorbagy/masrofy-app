import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * The only place that stores secrets. On phones it uses the encrypted keychain/keystore.
 * On web (development only) it keeps the value in memory, so a page reload signs you out.
 */
const REFRESH_TOKEN_KEY = 'masrofy.refreshToken';
const memory = new Map<string, string>();
const isWeb = Platform.OS === 'web';

export const secureStorage = {
  async getRefreshToken(): Promise<string | null> {
    if (isWeb) return memory.get(REFRESH_TOKEN_KEY) ?? null;
    return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  },
  async setRefreshToken(token: string): Promise<void> {
    if (isWeb) {
      memory.set(REFRESH_TOKEN_KEY, token);
      return;
    }
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
  },
  async clear(): Promise<void> {
    if (isWeb) {
      memory.delete(REFRESH_TOKEN_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  },
};

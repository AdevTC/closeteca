import 'react-native-url-polyfill/auto';
import './web-crypto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * `null` when the app runs without a backend (demo mode). Every caller must handle that:
 * the app is fully usable offline and the AI features fall back to local logic.
 */
export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          // PKCE: OAuth redirects come back with a one-time ?code= instead of tokens in the URL.
          flowType: 'pkce',
          detectSessionInUrl: Platform.OS === 'web',
        },
      })
    : null;

export const isDemoMode = supabase === null;

export type SocialProvider = 'apple' | 'google';

/**
 * Sign-in methods besides email, as enabled in the Supabase project (they need Apple and Google
 * developer accounts): EXPO_PUBLIC_AUTH_PROVIDERS=apple,google
 */
export const SOCIAL_PROVIDERS: SocialProvider[] = (process.env.EXPO_PUBLIC_AUTH_PROVIDERS ?? '')
  .split(',')
  .map((p) => p.trim())
  .filter((p): p is SocialProvider => p === 'apple' || p === 'google');

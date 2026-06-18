/**
 * Ultra Cita — Auth helpers
 * Requiere: npx expo install expo-web-browser expo-auth-session
 */
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

// Necesario para cerrar el browser en iOS después del OAuth redirect
WebBrowser.maybeCompleteAuthSession();

// ── Google OAuth ──────────────────────────────────────────────────────────────
export async function signInWithGoogle(): Promise<{ error: string | null }> {
  try {
    // 1. Obtener la URL de autorización de Supabase (skipBrowserRedirect = true
    //    para que NO abra el browser automáticamente — lo abrimos nosotros)
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: 'ultracita://auth/callback',
        skipBrowserRedirect: true,
        queryParams: {
          // Fuerza la pantalla de selección de cuenta cada vez
          prompt: 'select_account',
        },
      },
    });

    if (error || !data.url) {
      return { error: error?.message ?? 'No se pudo iniciar el flujo de Google.' };
    }

    // 2. Abrimos el browser in-app (más premium que salir a Safari/Chrome)
    const result = await WebBrowser.openAuthSessionAsync(
      data.url,
      'ultracita://auth/callback'
    );

    if (result.type !== 'success') {
      // El usuario cerró el browser o canceló
      return { error: null };
    }

    // 3. Extraemos access_token y refresh_token del hash del redirect
    const url = new URL(result.url);
    const hashParams = new URLSearchParams(url.hash.replace('#', ''));
    const access_token  = hashParams.get('access_token');
    const refresh_token = hashParams.get('refresh_token');

    if (!access_token || !refresh_token) {
      return { error: 'No se recibieron los tokens de autenticación.' };
    }

    // 4. Establecemos la sesión en Supabase — onAuthStateChange en _layout.tsx
    //    detectará el cambio y redirigirá al Hub automáticamente
    const { error: sessionError } = await supabase.auth.setSession({
      access_token,
      refresh_token,
    });

    if (sessionError) return { error: sessionError.message };

    return { error: null };
  } catch (e: any) {
    return { error: e?.message ?? 'Error inesperado en autenticación.' };
  }
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  user: {
    id: string;
    email?: string;
  };
};

type SupabaseAuthError = {
  error?: string;
  error_description?: string;
  msg?: string;
  message?: string;
};

export function hasSupabaseAuthConfig() {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export async function signInWithPassword(email: string, password: string): Promise<SupabaseSession> {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Faltan EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en el entorno movil.');
  }

  const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  const payload = await response.json();
  if (!response.ok) {
    const error = payload as SupabaseAuthError;
    throw new Error(error.error_description || error.message || error.msg || 'No se pudo iniciar sesion.');
  }

  return payload as SupabaseSession;
}

export async function changePassword(token: string, newPassword: string): Promise<void> {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Faltan variables de entorno de Supabase.');
  }

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password: newPassword }),
  });

  if (!response.ok) {
    const payload = await response.json();
    throw new Error(payload.msg || payload.message || 'No se pudo cambiar la contraseña.');
  }
}

export async function resetPassword(email: string): Promise<void> {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Faltan EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en el entorno movil.');
  }

  const response = await fetch(`${supabaseUrl}/auth/v1/recover`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    const payload = await response.json();
    throw new Error(payload.msg || payload.message || payload.error_description || 'No se pudo enviar el correo de recuperacion.');
  }
}

export async function signUpWithPassword(email: string, password: string): Promise<SupabaseSession> {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Faltan EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en el entorno del móvil.');
  }

  const response = await fetch(`${supabaseUrl}/auth/v1/signup`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  const payload = await response.json();
  if (!response.ok) {
    const error = payload as SupabaseAuthError;
    throw new Error(error.error_description || error.message || error.msg || 'No se pudo registrar.');
  }

  return payload as SupabaseSession;
}
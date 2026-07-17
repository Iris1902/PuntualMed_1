import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";

import { signInWithPassword, signUpWithPassword, type SupabaseSession } from "@/lib/supabase-auth";

const SESSION_KEY = "puntualmed_session";

type AuthState = {
  session: SupabaseSession | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<SupabaseSession>;
  signUp: (email: string, password: string) => Promise<SupabaseSession>;
  signOut: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

type CompactSession = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
  user: {
    id: string;
    email?: string;
  };
};

async function saveSession(session: SupabaseSession | null) {
  try {
    if (session) {
      const compact: CompactSession = {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_in: session.expires_in,
        token_type: session.token_type,
        user: {
          id: session.user.id,
          email: session.user.email,
        },
      };
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(compact));
    } else {
      await SecureStore.deleteItemAsync(SESSION_KEY);
    }
  } catch {
    // SecureStore no disponible (web o entorno sin soporte)
  }
}

async function loadSession(): Promise<SupabaseSession | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (raw) {
      return JSON.parse(raw) as SupabaseSession;
    }
  } catch {
    // No hay sesion guardada o error de parseo
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SupabaseSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadSession().then((s) => {
      if (s) setSession(s);
      setIsLoading(false);
    });
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const s = await signInWithPassword(email, password);
      setSession(s);
      await saveSession(s);
      return s;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const s = await signUpWithPassword(email, password);
      setSession(s);
      await saveSession(s);
      return s;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signOut = useCallback(() => {
    setSession(null);
    saveSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ session, isLoading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

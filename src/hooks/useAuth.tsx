import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { getProfileById, getSession, signOutUser } from '../lib/auth';
import type { Profile } from '../lib/database.types';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  isConfigured: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    let active = true;

    void getSession()
      .then((initialSession) => {
        if (active) {
          setSession(initialSession);
          setAuthReady(true);
        }
      })
      .catch(() => {
        if (active) {
          setSession(null);
          setAuthReady(true);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
      if (!nextSession) {
        queryClient.removeQueries({ queryKey: ['profile'] });
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  const user = session?.user ?? null;

  const profileQuery = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => getProfileById(user!.id),
    enabled: Boolean(user?.id && isSupabaseConfigured),
    staleTime: 60_000,
  });

  const handleSignOut = async () => {
    await signOutUser();
    queryClient.clear();
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile: profileQuery.data ?? null,
        isLoading: !authReady || (Boolean(user) && profileQuery.isLoading),
        isConfigured: isSupabaseConfigured,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

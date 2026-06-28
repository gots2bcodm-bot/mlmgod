import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase, isSupabaseConfigured, type Profile } from '@/lib/supabase';

interface AuthState {
  user: Profile | null;
  session: any | null;
  loading: boolean;
}

interface AuthContextType extends AuthState {
  setUser: (user: Profile | null) => void;
  setSession: (session: any) => void;
  setLoading: (v: boolean) => void;
  signOut: () => Promise<void>;
  fetchProfile: (id: string) => Promise<Profile | null>;
}

const AuthContext = createContext<AuthContextType>({
  user: null, session: null, loading: true,
  setUser: () => {}, setSession: () => {}, setLoading: () => {},
  signOut: async () => {}, fetchProfile: async () => null,
});

function loadStoredUser(): Profile | null {
  try {
    const raw = localStorage.getItem('mlm360-user');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function redirectAfterSignIn(profile: Profile | null, isOAuth: boolean) {
  const path = window.location.pathname;
  const isAuthPage = path === '/login' || path === '/registro';

  if (isOAuth) {
    const needsPlan = !profile?.plan || (profile.plan as string) === 'free' || profile.plan === 'inicio';
    if (needsPlan) {
      window.history.pushState({}, '', '/planes?select=1');
      window.dispatchEvent(new Event('locationchange'));
      return;
    }
  }

  if (isAuthPage || path === '/') {
    window.history.pushState({}, '', '/dashboard');
    window.dispatchEvent(new Event('locationchange'));
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<Profile | null>(loadStoredUser);
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const setUser = (u: Profile | null) => {
    setUserState(u);
    if (u) localStorage.setItem('mlm360-user', JSON.stringify(u));
    else localStorage.removeItem('mlm360-user');
  };

  const fetchProfile = async (userId: string, retries = 3): Promise<Profile | null> => {
    for (let i = 0; i < retries; i++) {
      const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
      if (data) {
        setUser(data as Profile);
        return data as Profile;
      }
      if (i < retries - 1) {
        await new Promise(r => setTimeout(r, 500));
      }
    }
    return null;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    // Detect OAuth redirect (hash contains access_token)
    if (window.location.hash && window.location.hash.includes('access_token')) {
      sessionStorage.setItem('mlm360-oauth-redirect', '1');
      setTimeout(() => {
        const cleanUrl = window.location.pathname + window.location.search;
        window.history.replaceState({}, '', cleanUrl);
      }, 100);
    }

    const timeoutId = setTimeout(() => {
      setLoading(false);
    }, 5000);

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user?.id) {
        fetchProfile(session.user.id, 5).then((_profile) => {
          clearTimeout(timeoutId);
          setLoading(false);
          const path = window.location.pathname;
          if (path === '/login' || path === '/registro') {
            window.history.pushState({}, '', '/dashboard');
            window.dispatchEvent(new Event('locationchange'));
          }
        });
      } else {
        clearTimeout(timeoutId);
        setLoading(false);
      }
    }).catch(() => {
      clearTimeout(timeoutId);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (session?.user?.id) {
        const fromOAuth = sessionStorage.getItem('mlm360-oauth-redirect') === '1';
        if (fromOAuth) sessionStorage.removeItem('mlm360-oauth-redirect');
        fetchProfile(session.user.id, 5).then((profile) => {
          setLoading(false);
          if (event === 'SIGNED_IN') {
            redirectAfterSignIn(profile, fromOAuth);
          }
        });
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => {
      clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, session, loading, setUser, setSession, setLoading, signOut, fetchProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthStore() {
  return useContext(AuthContext);
}

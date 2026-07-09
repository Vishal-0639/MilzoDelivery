import React, { createContext, useContext, useState, useEffect } from 'react';
import { createClient, User } from '@supabase/supabase-js';

const SUPABASE_URL = (import.meta as any).env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = (import.meta as any).env.VITE_SUPABASE_ANON_KEY || '';
const MOCK_FALLBACK = (import.meta as any).env.VITE_MOCK_FALLBACK === 'true';

// Initialize Supabase Client (handles placeholder gracefully)
const isPlaceholder = SUPABASE_URL.includes('placeholder-project') || !SUPABASE_URL || !SUPABASE_ANON_KEY;
export const supabase = isPlaceholder 
  ? null 
  : createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

interface AuthContextType {
  user: User | any | null;
  role: string | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  isMockMode: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isMockMode, setIsMockMode] = useState<boolean>(isPlaceholder);

  // Check current session on load
  useEffect(() => {
    const initializeAuth = async () => {
      if (supabase) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            const userDetails = session.user;
            // Fetch agent role from DB to verify
            const { data: agent } = await supabase
              .from('delivery_agents')
              .select('*')
              .eq('id', userDetails.id)
              .maybeSingle();

            if (agent) {
              setUser(userDetails);
              setRole('delivery_agent');
              setIsMockMode(false);
            } else {
              // Not a delivery agent, check if admin
              const userRole = userDetails.app_metadata?.role || userDetails.user_metadata?.role;
              if (userRole === 'admin' || userRole === 'super_admin') {
                setUser(userDetails);
                setRole('admin');
                setIsMockMode(false);
              } else {
                await supabase.auth.signOut();
              }
            }
          }
        } catch (err) {
          console.warn('Supabase auth check failed. Checking mock cache.', err);
        }
      }

      // If no session found and mock fallback is allowed, check localStorage mock session
      if (!user && MOCK_FALLBACK) {
        const storedMockUser = localStorage.getItem('milzo_mock_session');
        if (storedMockUser) {
          try {
            const parsed = JSON.parse(storedMockUser);
            setUser(parsed.user);
            setRole(parsed.role);
            setIsMockMode(true);
          } catch (e) {
            localStorage.removeItem('milzo_mock_session');
          }
        }
      }
      setLoading(false);
    };

    initializeAuth();

    // Listen for auth changes if Supabase is active
    let authListener: any = null;
    if (supabase) {
      const { data } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (session) {
          const userDetails = session.user;
          const { data: agent } = await supabase
            .from('delivery_agents')
            .select('*')
            .eq('id', userDetails.id)
            .maybeSingle();

          if (agent) {
            setUser(userDetails);
            setRole('delivery_agent');
            setIsMockMode(false);
          } else {
            const userRole = userDetails.app_metadata?.role || userDetails.user_metadata?.role;
            if (userRole === 'admin' || userRole === 'super_admin') {
              setUser(userDetails);
              setRole('admin');
              setIsMockMode(false);
            }
          }
        } else {
          // If logged out from Supabase, make sure we don't clear mock session if it was active
          if (!isMockMode) {
            setUser(null);
            setRole(null);
          }
        }
      });
      authListener = data.subscription;
    }

    return () => {
      if (authListener) authListener.unsubscribe();
    };
  }, [isMockMode]);

  const login = async (email: string, password: string): Promise<boolean> => {
    setLoading(true);
    setError(null);

    // If using placeholder credentials, execute mock login immediately
    if (isPlaceholder || MOCK_FALLBACK) {
      if (email === 'agent@milzo.com' && password === 'Password123') {
        const mockUserSession = {
          user: {
            id: 'agent-101',
            email: 'agent@milzo.com',
            user_metadata: { name: 'Rajesh Kumar', role: 'delivery_agent' }
          },
          role: 'delivery_agent'
        };
        setUser(mockUserSession.user);
        setRole(mockUserSession.role);
        setIsMockMode(true);
        localStorage.setItem('milzo_mock_session', JSON.stringify(mockUserSession));
        setLoading(false);
        return true;
      }
      
      // If Supabase client is active, fall through to try real Supabase authentication
      if (isPlaceholder) {
        setError('Invalid login credentials in Demo Mode. Hint: Use agent@milzo.com / Password123');
        setLoading(false);
        return false;
      }
    }

    if (supabase) {
      try {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signInError) {
          setError(signInError.message);
          setLoading(false);
          return false;
        }

        const userDetails = data.user;
        
        // Query database profile to ensure they are a registered delivery agent
        const { data: agent, error: agentError } = await supabase
          .from('delivery_agents')
          .select('*')
          .eq('id', userDetails.id)
          .maybeSingle();

        if (agentError || !agent) {
          // Check if admin
          const userRole = userDetails.app_metadata?.role || userDetails.user_metadata?.role;
          const isAdmin = userRole === 'admin' || userRole === 'super_admin';
          
          if (isAdmin) {
            setUser(userDetails);
            setRole('admin');
            setIsMockMode(false);
            setLoading(false);
            return true;
          }

          // If not agent nor admin, sign them out
          await supabase.auth.signOut();
          setError('Access denied: Normal user accounts are not allowed entry.');
          setLoading(false);
          return false;
        }

        setUser(userDetails);
        setRole('delivery_agent');
        setIsMockMode(false);
        setLoading(false);
        return true;
      } catch (err: any) {
        setError(err.message || 'An unexpected error occurred during sign in.');
        setLoading(false);
        return false;
      }
    }

    setLoading(false);
    return false;
  };

  const logout = async () => {
    setLoading(true);
    if (supabase && !isMockMode) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setRole(null);
    setIsMockMode(false);
    localStorage.removeItem('milzo_mock_session');
    setLoading(false);
  };

  return (
    <AuthContext.Provider value={{ user, role, loading, error, login, logout, isMockMode }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

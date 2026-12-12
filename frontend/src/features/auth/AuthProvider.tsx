import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AuthContext, type AuthContextValue, type AuthStatus } from './auth-context';
import { getDefaultAuthServices, type AuthServices } from './auth-services';
import type { SessionSnapshot } from './session';
import type { LoginInput, RegisterInput } from './types';

interface AuthState {
  status: AuthStatus;
  snapshot: SessionSnapshot;
}

/**
 * Exposes authentication state to the React tree. On mount it restores the
 * session from the HTTP-only refresh cookie; until that completes the status
 * is "loading" so route guards can wait instead of redirecting prematurely.
 */
export function AuthProvider({
  children,
  services,
}: {
  children: ReactNode;
  services?: AuthServices;
}) {
  const resolved = useMemo(() => services ?? getDefaultAuthServices(), [services]);
  const { session, auth } = resolved;

  const [state, setState] = useState<AuthState>(() => {
    const snapshot = session.getSnapshot();
    return { status: snapshot.user ? 'authenticated' : 'loading', snapshot };
  });

  useEffect(() => {
    const unsubscribe = session.subscribe((snapshot) =>
      setState({ status: snapshot.user ? 'authenticated' : 'unauthenticated', snapshot }),
    );

    let active = true;
    session
      .restore()
      .catch(() => null) // Network/server error: treat as signed out; the user can retry by signing in.
      .then(() => {
        if (!active) return;
        const snapshot = session.getSnapshot();
        setState({ status: snapshot.user ? 'authenticated' : 'unauthenticated', snapshot });
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [session]);

  const login = useCallback(
    async (input: LoginInput) => {
      const payload = await auth.login(input);
      session.setSession(payload);
      return payload.user;
    },
    [auth, session],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const payload = await auth.register(input);
      session.setSession(payload);
      return payload.user;
    },
    [auth, session],
  );

  /**
   * Signing out always succeeds locally. If the server cannot be reached the
   * refresh token stays valid server-side until it expires, but the browser
   * no longer holds an access token for it.
   */
  const logout = useCallback(async () => {
    try {
      await auth.logout();
    } catch {
      // Intentionally ignored: see above.
    } finally {
      session.clear('logout');
    }
  }, [auth, session]);

  const logoutEverywhere = useCallback(async () => {
    await auth.logoutAll();
    session.clear('logout');
  }, [auth, session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      user: state.snapshot.user,
      endReason: state.snapshot.endReason,
      login,
      register,
      logout,
      logoutEverywhere,
      services: resolved,
    }),
    [state, login, register, logout, logoutEverywhere, resolved],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

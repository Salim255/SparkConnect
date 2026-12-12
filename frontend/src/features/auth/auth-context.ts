import { createContext } from 'react';
import type { AuthServices } from './auth-services';
import type { AuthUser, LoginInput, RegisterInput, SessionEndReason } from './types';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  /** Why the previous session ended, if it did (for user-facing messaging). */
  endReason: SessionEndReason | null;
  login(input: LoginInput): Promise<AuthUser>;
  register(input: RegisterInput): Promise<AuthUser>;
  logout(): Promise<void>;
  logoutEverywhere(): Promise<void>;
  services: AuthServices;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

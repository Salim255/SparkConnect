import { ApiError } from '../../lib/http';
import { AuthErrorCode, type AuthPayload, type AuthUser, type SessionEndReason } from './types';

export interface SessionSnapshot {
  user: AuthUser | null;
  accessToken: string | null;
  endReason: SessionEndReason | null;
}

type Listener = (snapshot: SessionSnapshot) => void;

/** Serializes a callback across browser tabs (Web Locks API), when available. */
export type CrossTabLock = <T>(name: string, callback: () => Promise<T>) => Promise<T>;

export const webLocks: CrossTabLock = (name, callback) => {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks
    ? (locks.request(name, callback) as Promise<Awaited<ReturnType<typeof callback>>>)
    : callback();
};

export interface SessionManagerOptions {
  /** Performs POST /auth/refresh (cookie-authenticated). */
  refreshRequest: () => Promise<AuthPayload>;
  lock?: CrossTabLock;
  /** Seconds before access-token expiry to refresh proactively. */
  refreshLeewaySeconds?: number;
  /** Cross-tab channel used to propagate sign-out. Pass null to disable. */
  channel?: Pick<BroadcastChannel, 'postMessage' | 'addEventListener' | 'close'> | null;
}

const REFRESH_LOCK = 'sparkconnect:auth-refresh';
const SUPERSEDED_RETRY_DELAY_MS = 150;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Owns the in-memory session (access token + user) and all refresh logic.
 *
 * - The access token lives only in this object — never in localStorage or
 *   sessionStorage — so it disappears when the tab is closed.
 * - `refresh()` is single-flight: concurrent callers share one request. A
 *   cross-tab lock additionally prevents two tabs from rotating at once.
 * - A refresh that loses a benign race (REFRESH_TOKEN_SUPERSEDED) is retried
 *   once, because the browser already holds the newer cookie.
 * - Authentication failures end the session; network/server errors do not.
 */
export class SessionManager {
  private snapshot: SessionSnapshot = { user: null, accessToken: null, endReason: null };
  private readonly listeners = new Set<Listener>();
  private refreshInFlight: Promise<AuthPayload | null> | null = null;
  private restorePromise: Promise<AuthPayload | null> | null = null;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly lock: CrossTabLock;
  private readonly leewaySeconds: number;
  private readonly channel: SessionManagerOptions['channel'];

  constructor(private readonly options: SessionManagerOptions) {
    this.lock = options.lock ?? webLocks;
    this.leewaySeconds = options.refreshLeewaySeconds ?? 60;
    this.channel = options.channel ?? null;
    this.channel?.addEventListener('message', (event: MessageEvent) => {
      if ((event.data as { type?: string } | null)?.type === 'logout')
        this.clear('logout', { broadcast: false });
    });
  }

  getSnapshot(): SessionSnapshot {
    return this.snapshot;
  }

  getAccessToken(): string | null {
    return this.snapshot.accessToken;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Stores a freshly issued session (login, register, refresh). */
  setSession(payload: AuthPayload): void {
    this.snapshot = { user: payload.user, accessToken: payload.accessToken, endReason: null };
    this.scheduleProactiveRefresh(payload.expiresIn);
    this.emit();
  }

  /** Forgets the session locally. Does not call the server. */
  clear(reason: SessionEndReason, { broadcast = true } = {}): void {
    this.cancelProactiveRefresh();
    const wasAuthenticated = this.snapshot.user !== null;
    this.snapshot = {
      user: null,
      accessToken: null,
      endReason: wasAuthenticated ? reason : this.snapshot.endReason,
    };
    if (broadcast && reason === 'logout') this.channel?.postMessage({ type: 'logout' });
    this.emit();
  }

  /**
   * Restores a session on page load using the refresh cookie. Runs at most
   * once per page; later calls return the same promise.
   */
  restore(): Promise<AuthPayload | null> {
    this.restorePromise ??= this.refresh();
    return this.restorePromise;
  }

  /**
   * Obtains a new access token. Resolves to null when there is no valid
   * session (the session is cleared). Rejects on network/server errors.
   */
  refresh(): Promise<AuthPayload | null> {
    this.refreshInFlight ??= this.lock(REFRESH_LOCK, () => this.performRefresh()).finally(() => {
      this.refreshInFlight = null;
    });
    return this.refreshInFlight;
  }

  dispose(): void {
    this.cancelProactiveRefresh();
    this.channel?.close();
    this.listeners.clear();
  }

  private async performRefresh(): Promise<AuthPayload | null> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const payload = await this.options.refreshRequest();
        this.setSession(payload);
        return payload;
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;

        if (error.code === AuthErrorCode.RefreshTokenSuperseded && attempt === 0) {
          // Another tab/request rotated the cookie a moment ago; retry with it.
          await sleep(SUPERSEDED_RETRY_DELAY_MS);
          continue;
        }
        if (error.status === 401 || error.status === 403) {
          this.clear('expired');
          return null;
        }
        throw error;
      }
    }
    this.clear('expired');
    return null;
  }

  private scheduleProactiveRefresh(expiresInSeconds: number): void {
    this.cancelProactiveRefresh();
    const delayMs = Math.max(expiresInSeconds - this.leewaySeconds, 5) * 1000;
    this.refreshTimer = setTimeout(() => {
      // Failures here are non-fatal: the API client refreshes reactively on 401.
      this.refresh().catch(() => undefined);
    }, delayMs);
  }

  private cancelProactiveRefresh(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = null;
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.snapshot);
  }
}

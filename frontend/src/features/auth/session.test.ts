import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, NETWORK_ERROR } from '../../lib/http';
import { authPayload, deferred } from '../../test/fake-api';
import { SessionManager } from './session';
import type { AuthPayload } from './types';

const managers: SessionManager[] = [];
function createManager(refreshRequest: () => Promise<AuthPayload>) {
  const manager = new SessionManager({ refreshRequest, lock: (_n, cb) => cb(), channel: null });
  managers.push(manager);
  return manager;
}
afterEach(() => managers.splice(0).forEach((m) => m.dispose()));

describe('SessionManager', () => {
  it('keeps the access token in memory only', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const manager = createManager(async () => authPayload('token-a'));

    await manager.refresh();

    expect(manager.getAccessToken()).toBe('token-a');
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('token-a');
  });

  it('deduplicates concurrent refreshes into a single request', async () => {
    const pending = deferred<AuthPayload>();
    const refreshRequest = vi.fn(() => pending.promise);
    const manager = createManager(refreshRequest);

    const results = Promise.all([manager.refresh(), manager.refresh(), manager.refresh()]);
    pending.resolve(authPayload('shared'));

    expect((await results).map((r) => r?.accessToken)).toEqual(['shared', 'shared', 'shared']);
    expect(refreshRequest).toHaveBeenCalledTimes(1);

    // A later refresh starts a new request.
    refreshRequest.mockResolvedValueOnce(authPayload('next'));
    await manager.refresh();
    expect(refreshRequest).toHaveBeenCalledTimes(2);
  });

  it('retries once when another tab already rotated the token', async () => {
    const refreshRequest = vi
      .fn<() => Promise<AuthPayload>>()
      .mockRejectedValueOnce(new ApiError(401, 'REFRESH_TOKEN_SUPERSEDED', 'retry'))
      .mockResolvedValueOnce(authPayload('after-retry'));
    const manager = createManager(refreshRequest);

    await expect(manager.refresh()).resolves.toMatchObject({ accessToken: 'after-retry' });
    expect(refreshRequest).toHaveBeenCalledTimes(2);
  });

  it('clears the session and reports expiry when the refresh token is rejected', async () => {
    const manager = createManager(async () => {
      throw new ApiError(401, 'REFRESH_TOKEN_REVOKED', 'revoked');
    });
    manager.setSession(authPayload('x'));
    const listener = vi.fn();
    manager.subscribe(listener);

    await expect(manager.refresh()).resolves.toBeNull();
    expect(manager.getSnapshot()).toEqual({ user: null, accessToken: null, endReason: 'expired' });
    expect(listener).toHaveBeenCalledWith({ user: null, accessToken: null, endReason: 'expired' });
  });

  it('does not end the session on network errors', async () => {
    const manager = createManager(async () => {
      throw new ApiError(0, NETWORK_ERROR, 'offline');
    });
    manager.setSession(authPayload('still-valid'));

    await expect(manager.refresh()).rejects.toMatchObject({ code: NETWORK_ERROR });
    expect(manager.getAccessToken()).toBe('still-valid');
  });

  it('restores at most once per page load', async () => {
    const refreshRequest = vi.fn(async () => authPayload());
    const manager = createManager(refreshRequest);
    await Promise.all([manager.restore(), manager.restore()]);
    await manager.restore();
    expect(refreshRequest).toHaveBeenCalledTimes(1);
  });

  it('refreshes proactively shortly before the access token expires', async () => {
    vi.useFakeTimers();
    try {
      const refreshRequest = vi.fn(async () => authPayload('renewed'));
      const manager = createManager(refreshRequest);
      manager.setSession(authPayload('initial')); // expiresIn 900s, leeway 60s

      await vi.advanceTimersByTimeAsync(839_000);
      expect(refreshRequest).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1_000);
      expect(refreshRequest).toHaveBeenCalledTimes(1);
      expect(manager.getAccessToken()).toBe('renewed');
    } finally {
      vi.useRealTimers();
    }
  });

  it('propagates sign-out to other tabs via the broadcast channel', () => {
    const listeners: Array<(event: MessageEvent) => void> = [];
    const channel = {
      postMessage: vi.fn(),
      close: vi.fn(),
      addEventListener: (_type: string, listener: (event: MessageEvent) => void) =>
        listeners.push(listener),
    } as unknown as BroadcastChannel;
    const manager = new SessionManager({
      refreshRequest: async () => authPayload(),
      lock: (_n, cb) => cb(),
      channel,
    });
    managers.push(manager);

    manager.setSession(authPayload());
    manager.clear('logout');
    expect(channel.postMessage).toHaveBeenCalledWith({ type: 'logout' });

    // A logout announced by another tab clears this tab without re-broadcasting.
    manager.setSession(authPayload());
    listeners.forEach((listener) =>
      listener(new MessageEvent('message', { data: { type: 'logout' } })),
    );
    expect(manager.getAccessToken()).toBeNull();
    expect(channel.postMessage).toHaveBeenCalledTimes(1);
  });
});

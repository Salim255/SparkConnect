/**
 * Minimal JSON-over-fetch helper shared by the API client and the session
 * manager. Normalizes every failure into an ApiError carrying the backend's
 * machine-readable error `code`.
 */

export interface ApiErrorDetail {
  field: string;
  messages: string[];
}

export const NETWORK_ERROR = 'NETWORK_ERROR';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isNetworkError(): boolean {
    return this.code === NETWORK_ERROR;
  }
}

export type FetchLike = typeof fetch;

export interface HttpRequestInit {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function httpRequest<T>(
  fetchImpl: FetchLike,
  url: string,
  init: HttpRequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...init.headers };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      // Required so the HTTP-only refresh cookie is sent and stored.
      credentials: 'include',
      signal: init.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      0,
      NETWORK_ERROR,
      'We couldn’t reach SparkConnect. Check your connection and try again.',
    );
  }

  if (response.status === 204) return undefined as T;

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const body = isRecord(payload) ? payload : {};
    throw new ApiError(
      response.status,
      typeof body.code === 'string' ? body.code : 'UNKNOWN_ERROR',
      typeof body.message === 'string' ? body.message : 'Something went wrong. Please try again.',
      Array.isArray(body.details) ? (body.details as ApiErrorDetail[]) : [],
    );
  }

  return payload as T;
}

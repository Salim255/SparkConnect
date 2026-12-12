import { API_BASE_PATH } from '../common/api.constants';

export const IS_PUBLIC_KEY = 'auth:isPublic';
export const AUTH_THROTTLE_KEY = 'auth:throttle';

/** Refresh cookie is only ever sent to the auth endpoints. */
export const REFRESH_COOKIE_PATH = `${API_BASE_PATH}/auth`;

export const ACCESS_TOKEN_TYPE = 'access';

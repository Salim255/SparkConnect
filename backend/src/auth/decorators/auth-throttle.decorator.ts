import { SetMetadata } from '@nestjs/common';
import { AUTH_THROTTLE_KEY } from '../auth.constants';

/**
 * Applies the stricter "auth" rate limit (AUTH_RATE_LIMIT_*) on top of the
 * general limit. Used for credential and token endpoints.
 */
export const AuthThrottle = () => SetMetadata(AUTH_THROTTLE_KEY, true);

import { SetMetadata } from '@nestjs/common';
import { IS_PUBLIC_KEY } from '../auth.constants';

/**
 * Opts a route (or controller) out of the global access-token guard.
 * Every route is protected unless explicitly marked public.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

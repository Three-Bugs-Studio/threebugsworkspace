import { Throttle } from '@nestjs/throttler';
import { env } from '../../../core/env';

/** Strict per-minute limit for endpoints that take a password or a secret token. */
export const ThrottleAuth = () => Throttle({ default: { limit: env.THROTTLE_AUTH_LIMIT, ttl: 60_000 } });

import { applyDecorators, SetMetadata } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { env } from '../../../core/env';

export const IS_STRICT_KEY = 'isStrictLimit';

/** Strict per-minute limit for endpoints that take a password or a secret token. All servers count it together. */
export const ThrottleAuth = () =>
  applyDecorators(
    SetMetadata(IS_STRICT_KEY, true),
    Throttle({ default: { limit: env.THROTTLE_AUTH_LIMIT, ttl: 60_000 } }),
  );

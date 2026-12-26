import type * as SentryModule from '@sentry/node';
import { toSafeEvent } from '@threebugs/utils';
import { env } from '../env';
import { getCurrentRequest } from './current-request';

let sentry: typeof SentryModule | undefined;

/** Loads Sentry only when it is switched on, because it needs about 50 MB of memory. */
export async function startReporting(): Promise<void> {
  if (!env.SENTRY_DSN) return;
  sentry = await import('@sentry/node');
  sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.NODE_ENV,
    // Only errors. The other parts would collect requests and what the server prints.
    defaultIntegrations: false,
    integrations: [
      sentry.linkedErrorsIntegration(),
      sentry.onUncaughtExceptionIntegration(),
      // Like without Sentry: the server stops, and the host starts it again.
      sentry.onUnhandledRejectionIntegration({ mode: 'strict' }),
    ],
    // Otherwise Sentry also stores network addresses.
    dataCollection: { userInfo: false },
    beforeSend: toSafeEvent,
  });
}

/** Tells the monitoring service about an error. Without the setting, it does nothing. */
export function reportError(message: string, stack?: string, context?: string): void {
  if (!sentry) return;
  const error = new Error(message);
  error.stack = stack;
  const { requestId, userId } = getCurrentRequest() ?? {};
  sentry.captureException(error, {
    tags: { context, requestId },
    ...(userId && { user: { id: userId } }),
  });
}

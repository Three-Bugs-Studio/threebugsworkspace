import { ApiError } from '@threebugs/sdk';
import { toSafeEvent } from '@threebugs/utils';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
let loading: Promise<typeof import('@sentry/browser')> | undefined;

/** Reports errors of the website. Loads its code after the page is shown, and does nothing without the setting. */
export function startMonitoring(): void {
  if (!dsn || loading) return;
  loading = import('@sentry/browser').then((sentry) => {
    sentry.init({
      dsn,
      environment: process.env.NODE_ENV,
      // Only errors. The other parts would record clicks, addresses and what the page prints.
      defaultIntegrations: false,
      integrations: [sentry.globalHandlersIntegration(), sentry.linkedErrorsIntegration(), sentry.dedupeIntegration()],
      // Otherwise Sentry also stores the network address of the visitor.
      dataCollection: { userInfo: false },
      // The API reports its own errors, and a "not found" is none.
      beforeSend: (event, { originalException }) => (originalException instanceof ApiError ? null : toSafeEvent(event)),
    });
    return sentry;
  });
  // A blocked or broken download must not become an error itself.
  loading.catch(() => undefined);
}

/** For errors that React catches, because those never reach the browser. */
export function reportError(error: Error): void {
  startMonitoring();
  loading?.then((sentry) => sentry.captureException(error)).catch(() => undefined);
}

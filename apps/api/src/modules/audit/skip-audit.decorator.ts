import { SetMetadata } from '@nestjs/common';

export const SKIP_AUDIT_KEY = 'skipAudit';

/** For requests that write, but say nothing about what somebody did. */
export const SkipAudit = () => SetMetadata(SKIP_AUDIT_KEY, true);

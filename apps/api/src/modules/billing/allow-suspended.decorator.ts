import { SetMetadata } from '@nestjs/common';

export const ALLOW_SUSPENDED_KEY = 'allowSuspended';

/** For what a studio needs to pay again, and to log in and out. */
export const AllowSuspended = () => SetMetadata(ALLOW_SUSPENDED_KEY, true);

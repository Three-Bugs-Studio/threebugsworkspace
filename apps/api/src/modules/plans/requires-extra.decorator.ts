import { SetMetadata } from '@nestjs/common';
import { Extra } from '@threebugs/types';

export const REQUIRES_EXTRA_KEY = 'requiresExtra';

/** Marks an endpoint, or a whole controller, that only some plans include. */
export const RequiresExtra = (extra: Extra) => SetMetadata(REQUIRES_EXTRA_KEY, extra);

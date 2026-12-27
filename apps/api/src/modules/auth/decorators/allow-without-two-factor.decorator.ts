import { SetMetadata } from '@nestjs/common';

export const WITHOUT_TWO_FACTOR_KEY = 'withoutTwoFactor';

/** What people of a studio that demands two-factor login need before they have it. */
export const AllowWithoutTwoFactor = () => SetMetadata(WITHOUT_TWO_FACTOR_KEY, true);

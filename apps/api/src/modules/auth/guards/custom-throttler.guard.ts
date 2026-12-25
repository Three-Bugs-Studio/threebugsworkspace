import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { env } from '../../../core/env';

@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const user = req.user;
    if (user && user.sub) {
      return `user-${user.sub}`;
    }
    return (env.CLIENT_IP_HEADER && req.headers[env.CLIENT_IP_HEADER]) || req.ip;
  }
}

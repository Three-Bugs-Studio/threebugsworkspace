import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const user = req.user;
    if (user && user.sub) {
      return `user-${user.sub}`;
    }
    return req.ips?.length ? req.ips[0] : req.ip;
  }
}

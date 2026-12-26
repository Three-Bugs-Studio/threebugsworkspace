import { ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Request } from 'express';
import { env } from '../../../core/env';
import { SHARED } from '../../../core/rate-limit';
import { IS_PUBLIC_KEY, IS_STRICT_KEY } from '../decorators';
import { readAccessToken } from '../strategies/jwt.strategy';
import { JwtPayload } from '../types';

/** Limits the requests per person. Colleagues in one office share an address, but not a limit. */
@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  @Inject(JwtService)
  private readonly jwt: JwtService;

  protected async getTracker(req: Request, context?: ExecutionContext): Promise<string> {
    // Pages without a login, such as the login itself, always count by address. Otherwise many accounts mean many guesses.
    const isPublic =
      !context || this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    const userId = isPublic ? null : this.readUserId(req);
    if (userId) {
      return `user-${userId}`;
    }
    return ((env.CLIENT_IP_HEADER && req.headers[env.CLIENT_IP_HEADER]) || req.ip) as string;
  }

  /** Says where to count: the strict limits belong to all servers together. */
  protected generateKey(context: ExecutionContext, tracker: string, name: string): string {
    const key = super.generateKey(context, tracker, name);
    return this.reflector.get<boolean>(IS_STRICT_KEY, context.getHandler()) ? `${SHARED}${key}` : key;
  }

  /** This runs before the login check, so the signature is checked here. */
  private readUserId(req: Request): string | null {
    const token = readAccessToken(req);
    if (!token) return null;
    try {
      return this.jwt.verify<JwtPayload>(token).sub;
    } catch {
      // The login check refuses it. Here it only counts by address.
      return null;
    }
  }
}

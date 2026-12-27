import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { UserRole } from '@threebugs/types';
import { env } from '../../../core/env';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { JwtPayload } from '../types';

/** Tokens store whole seconds, so the moment is rounded down: a login right after the change must work. */
export const isFromBefore = (passwordChangedAt: Date | null, issuedAt: number) =>
  passwordChangedAt !== null && issuedAt < Math.floor(passwordChangedAt.getTime() / 1000);

/** The website sends its token as a cookie, other programs send it as a header. */
export const readAccessToken = (request: Request): string | null =>
  request.cookies?.['access_token'] || ExtractJwt.fromAuthHeaderAsBearerToken()(request);

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: readAccessToken,
      ignoreExpiration: false,
      secretOrKey: env.JWT_SECRET,
    });
  }

  /** Reads the user again, so a removed member or a changed role counts from the next request on. */
  async validate({ sub, iat, needsTwoFactor }: JwtPayload & { iat: number }): Promise<JwtPayload> {
    const user = sub && (await this.prisma.user.findUnique({ where: { id: sub } }));
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }
    if (isFromBefore(user.passwordChangedAt, iat)) {
      throw new UnauthorizedException('This session has ended. Log in again.');
    }
    const { email, role, organizationId, workspaceId } = user;
    // The token can be from before they turned it on.
    const isMissing = Boolean(needsTwoFactor && !user.twoFactorEnabledAt);
    return { sub, email, role: role as UserRole, organizationId, workspaceId, needsTwoFactor: isMissing };
  }
}

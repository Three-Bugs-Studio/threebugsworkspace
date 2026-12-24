import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { UserRole } from '@threebugs/types';
import { env } from '../../../core/env';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { JwtPayload } from '../types';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          let token = null;
          if (request && request.cookies) {
            token = request.cookies['access_token'];
          }
          if (!token) {
            token = ExtractJwt.fromAuthHeaderAsBearerToken()(request);
          }
          return token;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: env.JWT_SECRET,
    });
  }

  /** Reads the user again, so a removed member or a changed role counts from the next request on. */
  async validate({ sub }: JwtPayload): Promise<JwtPayload> {
    const user = sub && (await this.prisma.user.findUnique({ where: { id: sub } }));
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }
    const { email, role, organizationId, workspaceId } = user;
    return { sub, email, role: role as UserRole, organizationId, workspaceId };
  }
}

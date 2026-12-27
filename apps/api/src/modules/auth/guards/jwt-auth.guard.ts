import { Injectable, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY, WITHOUT_TWO_FACTOR_KEY } from '../decorators';
import { JwtPayload } from '../types';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    // Refuses with an error by itself when there is no session.
    await super.canActivate(context);
    const { user } = context.switchToHttp().getRequest<{ user: JwtPayload }>();
    if (user.needsTwoFactor && !this.reflector.get<boolean>(WITHOUT_TWO_FACTOR_KEY, context.getHandler())) {
      throw new ForbiddenException('Your studio demands two-factor login. Turn it on first.');
    }
    return true;
  }
}

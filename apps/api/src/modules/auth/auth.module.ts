import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { MailService } from '../../core/mail/mail.service';
import { AuditModule } from '../audit';
import { PlansModule } from '../plans';
import { AccountService } from './account.service';
import { DeleteAccountService } from './delete-account.service';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { SsoController } from './sso.controller';
import { SsoService } from './sso.service';
import { JwtStrategy, GoogleStrategy, GithubStrategy } from './strategies';
import { JwtAuthGuard, RolesGuard, CustomThrottlerGuard } from './guards';
import { env } from '../../core/env';

@Module({
  imports: [
    AuditModule,
    PlansModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: env.JWT_SECRET,
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [SsoController, AuthController],
  providers: [
    AuthService,
    AccountService,
    DeleteAccountService,
    SsoService,
    MailService,
    EventBusService,
    JwtStrategy,
    GoogleStrategy,
    GithubStrategy,
    JwtAuthGuard,
    RolesGuard,
    CustomThrottlerGuard,
  ],
  exports: [AuthService, JwtAuthGuard, RolesGuard, JwtModule],
})
export class AuthModule {}

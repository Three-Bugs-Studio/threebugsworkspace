import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, StrategyOptions, VerifyCallback, Profile } from 'passport-google-oauth20';
import { env } from '../../../core/env';
import { CookieStateStore } from './cookie-state.store';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor() {
    super({
      clientID: env.GOOGLE_CLIENT_ID || 'placeholder_client_id',
      clientSecret: env.GOOGLE_CLIENT_SECRET || 'placeholder_client_secret',
      callbackURL: env.GOOGLE_CALLBACK_URL,
      scope: ['email', 'profile'],
      store: new CookieStateStore(),
    } as StrategyOptions);
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    const { id, name, emails, photos } = profile;
    const email = emails?.[0];
    if (!email || String(email.verified) !== 'true') {
      return done(new UnauthorizedException('Your Google account has no verified email address'));
    }
    const user = {
      provider: 'google',
      providerId: id,
      email: email.value,
      name: `${name?.givenName || ''} ${name?.familyName || ''}`.trim() || 'Google User',
      avatarUrl: photos?.[0]?.value || null,
    };
    done(null, user);
  }
}

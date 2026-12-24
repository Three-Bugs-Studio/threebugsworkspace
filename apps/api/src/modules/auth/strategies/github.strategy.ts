import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, StrategyOptions, Profile } from 'passport-github2';
import { env } from '../../../core/env';
import { CookieStateStore } from './cookie-state.store';

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, 'github') {
  constructor() {
    super({
      clientID: env.GITHUB_CLIENT_ID || 'placeholder_client_id',
      clientSecret: env.GITHUB_CLIENT_SECRET || 'placeholder_client_secret',
      callbackURL: env.GITHUB_CALLBACK_URL,
      scope: ['user:email'],
      allRawEmails: true,
      store: new CookieStateStore(),
    } as StrategyOptions);
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: (err: Error | null, user?: unknown) => void,
  ): Promise<void> {
    const { id, displayName, username, photos } = profile;
    const emails = (profile.emails ?? []) as { value: string; primary?: boolean; verified?: boolean }[];
    const email = emails.find((entry) => entry.primary && entry.verified);
    if (!email) {
      return done(new UnauthorizedException('Your GitHub account has no verified primary email address'), undefined);
    }
    const user = {
      provider: 'github',
      providerId: id,
      email: email.value,
      name: displayName || username || 'GitHub User',
      avatarUrl: photos?.[0]?.value || null,
    };
    done(null, user);
  }
}

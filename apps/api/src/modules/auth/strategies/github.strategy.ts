import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, Profile } from 'passport-github2';

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, 'github') {
  constructor() {
    super({
      clientID: process.env.GITHUB_CLIENT_ID || 'placeholder_client_id',
      clientSecret: process.env.GITHUB_CLIENT_SECRET || 'placeholder_client_secret',
      callbackURL:
        process.env.GITHUB_CALLBACK_URL ||
        'http://localhost:4000/api/v1/auth/github/callback',
      scope: ['user:email'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile,
    done: (err: Error | null, user?: unknown) => void,
  ): Promise<void> {
    const { id, displayName, username, emails, photos } = profile;
    const user = {
      provider: 'github',
      providerId: id,
      email: emails?.[0]?.value || `${username}@github.user`,
      name: displayName || username || 'GitHub User',
      avatarUrl: photos?.[0]?.value || null,
    };
    done(null, user);
  }
}

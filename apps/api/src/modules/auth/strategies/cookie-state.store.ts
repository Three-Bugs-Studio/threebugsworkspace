import { randomBytes } from 'crypto';
import { Request } from 'express';
import { env } from '../../../core/env';

type Done = (err: Error | null, ok?: unknown, info?: unknown) => void;

/** Ties an OAuth login to the browser that started it. passport-oauth2 picks the call by argument count. */
export class CookieStateStore {
  store(req: Request, done: Done) {
    const state = randomBytes(24).toString('hex');
    req.res!.cookie('oauth_state', state, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
    });
    done(null, state);
  }

  verify(req: Request, state: string, done: Done) {
    const expected = req.cookies?.['oauth_state'];
    req.res!.clearCookie('oauth_state');
    if (!expected || expected !== state) {
      return done(null, false, { message: 'Invalid OAuth state' });
    }
    done(null, true);
  }
}

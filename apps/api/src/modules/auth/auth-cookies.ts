import { Request, Response } from 'express';
import { env } from '../../core/env';
import { AuthTokenResult } from './types';

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
} as const;

export function setAuthCookies(res: Response, { accessToken, refreshToken }: AuthTokenResult) {
  res.cookie('access_token', accessToken, { ...cookieOptions, maxAge: 15 * 60 * 1000 });
  res.cookie('refresh_token', refreshToken, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

const STEP_COOKIE = 'two_factor';
/** Only the address that takes the code gets to see it. */
const stepOptions = { ...cookieOptions, path: '/api/v1/auth/two-factor' };

/** Remembers that the first step of a login was right, until the code comes. */
export const setLoginStep = (res: Response, step: string) =>
  res.cookie(STEP_COOKIE, step, { ...stepOptions, maxAge: 10 * 60 * 1000 });
export const clearLoginStep = (res: Response) => res.clearCookie(STEP_COOKIE, stepOptions);
export const readLoginStep = (req: Request): string => String(req.cookies?.[STEP_COOKIE] ?? '');

export function clearAuthCookies(res: Response) {
  res.clearCookie('access_token');
  res.clearCookie('refresh_token');
}

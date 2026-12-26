import { NextFunction, Request, Response } from 'express';
import { allowedOrigins, env } from './env';

const ownOrigins = new Set([...allowedOrigins, new URL(env.API_URL).origin]);
const READING_METHODS = ['GET', 'HEAD', 'OPTIONS'];
// The browser brings this answer from the website of the identity provider. A signature and a cookie protect it.
const COMPANY_LOGIN = /^\/api\/v1\/auth\/sso\/[^/]+\/callback$/;

/** Whether our own website sends this. Programs and webhooks name no website, but browsers always do. */
export const isOwnOrigin = (origin?: string) => origin === undefined || ownOrigins.has(origin);

/** Stops other websites from changing something in the name of a visitor. */
export function refuseOtherWebsites(req: Request, res: Response, next: NextFunction) {
  if (READING_METHODS.includes(req.method) || isOwnOrigin(req.headers.origin) || COMPANY_LOGIN.test(req.path)) {
    return next();
  }
  res.status(403).json({ statusCode: 403, message: 'This website may not use the API', error: 'Forbidden' });
}

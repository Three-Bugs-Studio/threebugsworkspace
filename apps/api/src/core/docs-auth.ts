import { createHash, timingSafeEqual } from 'crypto';
import { NextFunction, Request, Response } from 'express';

const digest = (text: string) => createHash('sha256').update(text).digest();

/** Asks the browser for the password of the API docs. Any user name works. */
export const docsAuth = (password: string) => (req: Request, res: Response, next: NextFunction) => {
  const [scheme, credentials = ''] = (req.headers.authorization ?? '').split(' ');
  const given = Buffer.from(credentials, 'base64').toString().replace(/^[^:]*:/, '');
  if (scheme.toLowerCase() === 'basic' && timingSafeEqual(digest(given), digest(password))) {
    return next();
  }
  res.set('WWW-Authenticate', 'Basic realm="API docs", charset="UTF-8"').status(401).send('Password required');
};

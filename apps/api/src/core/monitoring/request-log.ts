import { Logger } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { getCurrentRequest } from './current-request';

const MAX_PATH = 200;
const logger = new Logger('Request');

/** Writes one line for each answer. No content and nothing after "?", because that can be personal or secret. */
export function logRequests(request: Request, response: Response, next: NextFunction) {
  const start = performance.now();
  response.once('finish', () => {
    logger.log({
      method: request.method,
      path: request.originalUrl.split('?')[0].slice(0, MAX_PATH),
      status: response.statusCode,
      ms: Math.round(performance.now() - start),
      ...getCurrentRequest(),
    });
  });
  next();
}

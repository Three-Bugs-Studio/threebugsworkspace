import { AsyncLocalStorage } from 'async_hooks';
import { randomBytes } from 'crypto';
import { NextFunction, Request, Response } from 'express';

export const REQUEST_ID_HEADER = 'X-Request-Id';

interface CurrentRequest {
  id: string;
  request: Request;
}

const storage = new AsyncLocalStorage<CurrentRequest>();

/** The request that the running code works for. Jobs and timers have none. */
export function getCurrentRequest(): { requestId: string; userId?: string } | undefined {
  const current = storage.getStore();
  return current && { requestId: current.id, userId: (current.request.user as { sub?: string } | undefined)?.sub };
}

/** Gives each request a short number, so that a person can tell us which one failed. */
export function numberRequests(request: Request, response: Response, next: NextFunction) {
  const id = randomBytes(6).toString('hex');
  response.setHeader(REQUEST_ID_HEADER, id);
  storage.run({ id, request }, next);
}

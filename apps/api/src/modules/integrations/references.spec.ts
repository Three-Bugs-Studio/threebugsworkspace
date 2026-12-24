import { createHash, createHmac } from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { findClosed, findMentioned } from './references';
import { isSigned } from './signature';

describe('task references', () => {
  it('finds mentioned tasks in messages and branch names, once each', () => {
    expect(findMentioned('TASK-1, task-2 and TASK-1')).toEqual([1, 2]);
    expect(findMentioned('feat/task-12-menu')).toEqual([12]);
    expect(findMentioned('multitask-3, #4, TASK-, task 5')).toEqual([]);
  });

  it('finds finished tasks only after a closing word', () => {
    expect(findClosed('Fixes TASK-1, closes: task-2. See TASK-3')).toEqual([1, 2]);
    expect(findClosed('prefix TASK-4')).toEqual([]);
  });
});

describe('isSigned', () => {
  const body = Buffer.from('{"a":1}');
  const secret = 'a-secret-of-16-chars';
  const hmac = (algorithm: string) => createHmac(algorithm, secret).update(body).digest('hex');
  const netlify = (claims: object, key = secret) => new JwtService().sign(claims, { secret: key, noTimestamp: true });
  const sha256 = createHash('sha256').update(body).digest('hex');

  it('accepts the signature of each service', () => {
    expect(isSigned('GITHUB', body, { 'x-hub-signature-256': `sha256=${hmac('sha256')}` }, secret)).toBe(true);
    expect(isSigned('VERCEL', body, { 'x-vercel-signature': hmac('sha1') }, secret)).toBe(true);
    expect(isSigned('NETLIFY', body, { 'x-webhook-signature': netlify({ iss: 'netlify', sha256 }) }, secret)).toBe(true);
  });

  it('refuses a missing or wrong signature, and one for another body', () => {
    for (const provider of ['GITHUB', 'VERCEL', 'NETLIFY'] as const) {
      expect(isSigned(provider, body, {}, secret)).toBe(false);
    }
    expect(isSigned('GITHUB', Buffer.from('{}'), { 'x-hub-signature-256': `sha256=${hmac('sha256')}` }, secret)).toBe(false);
    expect(isSigned('NETLIFY', body, { 'x-webhook-signature': netlify({ iss: 'netlify', sha256 }, 'other') }, secret)).toBe(false);
    expect(isSigned('NETLIFY', body, { 'x-webhook-signature': netlify({ iss: 'netlify', sha256: 'x' }) }, secret)).toBe(false);
  });
});

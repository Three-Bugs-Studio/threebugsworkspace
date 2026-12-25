import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { IncomingHttpHeaders } from 'http';
import { JwtService } from '@nestjs/jwt';
import { ConnectionProvider } from '@threebugs/types';

const isSame = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const jwt = new JwtService();

/** Whether the event really comes from the service that knows the secret. */
export function isSigned(provider: ConnectionProvider, body: Buffer, headers: IncomingHttpHeaders, secret: string) {
  const hmac = (algorithm: string) => createHmac(algorithm, secret).update(body).digest('hex');
  switch (provider) {
    case 'GITHUB':
      return isSame(String(headers['x-hub-signature-256'] ?? ''), `sha256=${hmac('sha256')}`);
    case 'VERCEL':
      return isSame(String(headers['x-vercel-signature'] ?? ''), hmac('sha1'));
    case 'NETLIFY':
      try {
        const token = String(headers['x-webhook-signature'] ?? '');
        const { sha256 } = jwt.verify(token, { secret, algorithms: ['HS256'], issuer: 'netlify' });
        return isSame(String(sha256), createHash('sha256').update(body).digest('hex'));
      } catch {
        return false;
      }
  }
}

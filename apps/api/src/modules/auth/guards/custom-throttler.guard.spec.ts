import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { env } from '../../../core/env';
import { Public } from '../decorators';
import { CustomThrottlerGuard } from './custom-throttler.guard';

class Pages {
  @Public()
  login() {}
  projects() {}
}

describe('CustomThrottlerGuard', () => {
  const jwt = new JwtService({ secret: 'the-secret' });
  const guard = Object.assign(Object.create(CustomThrottlerGuard.prototype), { reflector: new Reflector(), jwt });
  const track = (headers: Record<string, string>, token?: string, page: 'login' | 'projects' = 'projects') =>
    guard.getTracker(
      { ip: '10.0.0.1', headers, cookies: { access_token: token } },
      { getHandler: () => Pages.prototype[page], getClass: () => Pages },
    );

  afterEach(() => {
    env.CLIENT_IP_HEADER = undefined;
  });

  it('ignores the header unless it is switched on, because anyone can send it', async () => {
    expect(await track({ 'cf-connecting-ip': '203.0.113.1' })).toBe('10.0.0.1');
  });

  it('counts by the header when it is switched on, and by the address without it', async () => {
    env.CLIENT_IP_HEADER = 'cf-connecting-ip';
    expect(await track({ 'cf-connecting-ip': '203.0.113.1' })).toBe('203.0.113.1');
    expect(await track({})).toBe('10.0.0.1');
  });

  it('counts people in one office separately, but only with a real login', async () => {
    expect(await track({}, jwt.sign({ sub: 'ann' }))).toBe('user-ann');
    expect(await track({}, jwt.sign({ sub: 'ben' }))).toBe('user-ben');
    expect(await track({}, new JwtService({ secret: 'another' }).sign({ sub: 'ann' }))).toBe('10.0.0.1');
    expect(await track({}, jwt.sign({ sub: 'ann' }, { expiresIn: -1 }))).toBe('10.0.0.1');
  });

  it('counts password guesses by address, whoever is logged in', async () => {
    expect(await track({}, jwt.sign({ sub: 'ann' }), 'login')).toBe('10.0.0.1');
  });
});

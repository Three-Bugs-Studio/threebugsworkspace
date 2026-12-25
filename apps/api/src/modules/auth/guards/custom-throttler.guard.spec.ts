import { env } from '../../../core/env';
import { CustomThrottlerGuard } from './custom-throttler.guard';

describe('CustomThrottlerGuard', () => {
  const track = (headers: Record<string, string>) =>
    (CustomThrottlerGuard.prototype as any).getTracker({ ip: '10.0.0.1', headers });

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
});

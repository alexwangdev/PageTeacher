import { RateLimited } from '../ai/errors';
import { RATE_LIMITS, resetRateLimit, takeRateLimitSlot } from '../ai/rateLimit';

beforeEach(() => resetRateLimit());

describe('client rate limit', () => {
  it('allows a burst up to the per-minute limit, then refuses', () => {
    const t = 1_000_000;
    for (let i = 0; i < RATE_LIMITS.perMinute; i++) takeRateLimitSlot('PREFER_IN_CLOUD', t + i);
    expect(() => takeRateLimitSlot('PREFER_IN_CLOUD', t + 100)).toThrow(RateLimited);
    // a minute later it is allowed again
    expect(() => takeRateLimitSlot('PREFER_IN_CLOUD', t + 61_000)).not.toThrow();
  });

  it('caps requests per day', () => {
    let t = 5_000_000;
    for (let i = 0; i < RATE_LIMITS.perDay; i++) {
      takeRateLimitSlot('ONLY_IN_CLOUD', t);
      t += 61_000; // spread out so the per-minute limit never triggers
    }
    expect(() => takeRateLimitSlot('ONLY_IN_CLOUD', t)).toThrow(/Daily limit/);
  });

  it('never counts private on-device requests', () => {
    const t = 9_000_000;
    for (let i = 0; i < 100; i++) takeRateLimitSlot('ONLY_ON_DEVICE', t + i);
    expect(() => takeRateLimitSlot('PREFER_ON_DEVICE', t + 200)).not.toThrow();
  });
});

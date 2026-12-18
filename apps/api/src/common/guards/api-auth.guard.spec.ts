import { ExecutionContext, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ApiAuthGuard, extractApiKey, safeEqual } from './api-auth.guard';

function ctxWithHeaders(headers: Record<string, string>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

describe('ApiAuthGuard (write endpoint protection)', () => {
  const guard = new ApiAuthGuard();
  const ORIGINAL_KEY = process.env.SHIFTQUOTA_API_KEY;
  const ORIGINAL_BYPASS = process.env.DEMO_AUTH_BYPASS;

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.SHIFTQUOTA_API_KEY;
    else process.env.SHIFTQUOTA_API_KEY = ORIGINAL_KEY;
    if (ORIGINAL_BYPASS === undefined) delete process.env.DEMO_AUTH_BYPASS;
    else process.env.DEMO_AUTH_BYPASS = ORIGINAL_BYPASS;
  });

  describe('with SHIFTQUOTA_API_KEY configured', () => {
    beforeEach(() => {
      process.env.SHIFTQUOTA_API_KEY = 'test-secret-key-123';
      delete process.env.DEMO_AUTH_BYPASS;
    });

    it('rejects a request with no key (401)', () => {
      expect(() => guard.canActivate(ctxWithHeaders({}))).toThrow(UnauthorizedException);
    });

    it('rejects a request with an invalid x-api-key (401)', () => {
      expect(() => guard.canActivate(ctxWithHeaders({ 'x-api-key': 'wrong-key' }))).toThrow(
        UnauthorizedException,
      );
    });

    it('rejects an invalid key of a different length (401)', () => {
      expect(() =>
        guard.canActivate(ctxWithHeaders({ authorization: 'Bearer short' })),
      ).toThrow(UnauthorizedException);
    });

    it('allows a valid x-api-key (200 path)', () => {
      expect(guard.canActivate(ctxWithHeaders({ 'x-api-key': 'test-secret-key-123' }))).toBe(true);
    });

    it('allows a valid Authorization: Bearer token (200 path)', () => {
      expect(
        guard.canActivate(ctxWithHeaders({ authorization: 'Bearer test-secret-key-123' })),
      ).toBe(true);
    });

    it('rejects a malformed Authorization header (401)', () => {
      expect(() =>
        guard.canActivate(ctxWithHeaders({ authorization: 'Basic test-secret-key-123' })),
      ).toThrow(UnauthorizedException);
    });
  });

  describe('DEMO_AUTH_BYPASS', () => {
    it('allows unauthenticated local demo requests when DEMO_AUTH_BYPASS=true', () => {
      process.env.DEMO_AUTH_BYPASS = 'true';
      delete process.env.SHIFTQUOTA_API_KEY;
      expect(guard.canActivate(ctxWithHeaders({}))).toBe(true);
    });

    it('does not bypass when DEMO_AUTH_BYPASS is any value other than "true"', () => {
      process.env.DEMO_AUTH_BYPASS = '1';
      process.env.SHIFTQUOTA_API_KEY = 'test-secret-key-123';
      expect(() => guard.canActivate(ctxWithHeaders({}))).toThrow(UnauthorizedException);
    });
  });

  it('fails closed with 503 when no key is configured and bypass is off', () => {
    delete process.env.SHIFTQUOTA_API_KEY;
    delete process.env.DEMO_AUTH_BYPASS;
    expect(() => guard.canActivate(ctxWithHeaders({}))).toThrow(ServiceUnavailableException);
  });

  it('extractApiKey prefers x-api-key and parses Bearer tokens', () => {
    expect(extractApiKey({ 'x-api-key': 'a', authorization: 'Bearer b' })).toBe('a');
    expect(extractApiKey({ authorization: 'bearer b' })).toBe('b');
    expect(extractApiKey({})).toBeUndefined();
  });

  it('safeEqual compares equal and unequal strings', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});

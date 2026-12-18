import { createHash, timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

/**
 * Constant-time string comparison. Both values are SHA-256 hashed first so the
 * buffers always have equal length (timingSafeEqual throws otherwise) and the
 * length of the configured secret is not leaked through timing.
 */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a, 'utf8').digest();
  const hb = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(ha, hb);
}

/** Extracts the presented API key from `x-api-key` or `Authorization: Bearer <key>`. */
export function extractApiKey(headers: Request['headers']): string | undefined {
  const headerKey = headers['x-api-key'];
  if (typeof headerKey === 'string' && headerKey.length > 0) {
    return headerKey;
  }
  const auth = headers['authorization'];
  if (typeof auth === 'string') {
    const match = /^Bearer\s+(\S+)\s*$/i.exec(auth);
    if (match) return match[1];
  }
  return undefined;
}

/**
 * Protects mutating endpoints (post shift for swap, run solver discovery,
 * execute a swap) with a shared API key.
 *
 * - DEMO_AUTH_BYPASS=true  -> allow unauthenticated requests (local interactive
 *   demo only; never enable on a public deployment).
 * - SHIFTQUOTA_API_KEY set -> require a matching x-api-key / Bearer token,
 *   otherwise 401 Unauthorized.
 * - Neither set            -> fail closed with 503 (server misconfigured).
 */
@Injectable()
export class ApiAuthGuard implements CanActivate {
  private readonly logger = new Logger(ApiAuthGuard.name);
  private warnedBypass = false;

  canActivate(context: ExecutionContext): boolean {
    if (process.env.DEMO_AUTH_BYPASS === 'true') {
      if (!this.warnedBypass) {
        this.warnedBypass = true;
        this.logger.warn(
          'DEMO_AUTH_BYPASS=true: write endpoints accept unauthenticated requests (local demo only).',
        );
      }
      return true;
    }

    const expected = process.env.SHIFTQUOTA_API_KEY;
    if (!expected) {
      this.logger.error(
        'SHIFTQUOTA_API_KEY is not set and DEMO_AUTH_BYPASS is not true; rejecting write request.',
      );
      throw new ServiceUnavailableException('Write authentication is not configured');
    }

    const req = context.switchToHttp().getRequest<Request>();
    const presented = extractApiKey(req.headers ?? {});
    if (!presented || !safeEqual(presented, expected)) {
      throw new UnauthorizedException('Missing or invalid API key');
    }
    return true;
  }
}

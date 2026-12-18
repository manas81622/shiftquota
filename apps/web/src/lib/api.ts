/**
 * Browser-side API helpers for the ShiftQuota console.
 *
 * Mutating API endpoints (post shift for swap, discover proposals, execute a
 * swap) are protected by ApiAuthGuard on the NestJS API. Two supported modes:
 *  - Local demo: the API runs with DEMO_AUTH_BYPASS=true, so no key is needed.
 *  - Authenticated deployment: set NEXT_PUBLIC_SHIFTQUOTA_API_KEY at build time
 *    to the same value as the API's SHIFTQUOTA_API_KEY; it is sent as x-api-key.
 *
 * Note: any NEXT_PUBLIC_* value is embedded in the browser bundle, so a
 * NEXT_PUBLIC key only gates casual access. For a public multi-user deployment,
 * put the console behind a trusted server-side proxy that injects the key.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4003';

const API_KEY = process.env.NEXT_PUBLIC_SHIFTQUOTA_API_KEY || '';

/** Headers for write requests; adds x-api-key only when a key is configured. */
export function writeHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return API_KEY ? { ...extra, 'x-api-key': API_KEY } : { ...extra };
}

/** Error carrying the HTTP status so callers can distinguish auth failures. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Parses a JSON response and throws a readable ApiError for non-2xx statuses. */
export async function readJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }
  if (!res.ok) {
    if (res.status === 401) {
      throw new ApiError(
        'Unauthorized: this API requires a valid API key. Set NEXT_PUBLIC_SHIFTQUOTA_API_KEY or run the API with DEMO_AUTH_BYPASS=true for local demos.',
        401,
      );
    }
    if (res.status === 429) {
      throw new ApiError('Too many requests, please wait a moment and try again.', 429);
    }
    const violations = Array.isArray(data.violations) ? (data.violations as string[]).join('; ') : '';
    const message =
      violations ||
      (typeof data.message === 'string' ? data.message : '') ||
      `Request failed (HTTP ${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

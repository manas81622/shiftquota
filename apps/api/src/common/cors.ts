/**
 * Browser origins allowed to call the REST API and open Socket.IO connections.
 * Configure with a comma-separated CORS_ORIGINS env var; defaults to the local
 * Next.js console on :3003.
 */
export function allowedCorsOrigins(): string[] {
  const raw =
    process.env.CORS_ORIGINS || 'http://localhost:3003,http://127.0.0.1:3003';
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0);
}

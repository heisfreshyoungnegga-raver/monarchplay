/** Tiny in-memory rate limiter for auth + money endpoints.
 * Per key: `limit` hits per `windowMs`. Not a substitute for an edge
 * rate limiter at scale — it stops casual hammering on one instance. */
const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) return false;
  list.push(now);
  hits.set(key, list);
  return true;
}

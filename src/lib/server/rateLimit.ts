/**
 * In-memory sliding-window limiter. Per serverless instance only: a good brake against
 * brute force, not a global quota. Keys combine the endpoint with IP or email.
 */
const buckets = new Map<string, number[]>();

export function hit(key: string, limit: number, windowMs: number, nowMs = Date.now()): {ok: boolean; retryAfterSec: number} {
  const cutoff = nowMs - windowMs;
  const recent = (buckets.get(key) ?? []).filter(t => t > cutoff);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return {ok: false, retryAfterSec: Math.ceil((recent[0] + windowMs - nowMs) / 1000)};
  }
  recent.push(nowMs);
  buckets.set(key, recent);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (!v.length || v[v.length - 1] <= cutoff) buckets.delete(k);
  }
  return {ok: true, retryAfterSec: 0};
}

export function resetRateLimits(): void {
  buckets.clear();
}

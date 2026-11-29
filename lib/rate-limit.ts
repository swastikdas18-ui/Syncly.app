/**
 * TEMPORARY DEVELOPMENT OVERRIDE
 *
 * API route-level rate-limit checks have been removed while Syncly is under
 * active functional testing. Keep this compatibility helper as a no-op so a
 * legacy or accidentally reintroduced call site cannot throttle requests or
 * fail closed when Upstash is unavailable.
 *
 * To restore rate limiting later, deliberately reintroduce the Upstash-backed
 * implementation and route checks in a dedicated change.
 */

interface RateLimitConfig {
  limit: number;
  windowSeconds: number;
  isSensitiveWrite?: boolean;
}

/**
 * Retained as an empty export for compatibility with any legacy imports.
 * No rate-limit rules are active during this development phase.
 */
export const RATE_LIMIT_RULES: Record<string, RateLimitConfig> = {};

export interface RateLimitResult {
  isAllowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
  isServiceUnavailable?: boolean;
  error?: string;
}

/**
 * Rate limiting is intentionally disabled.
 *
 * The action and identifier parameters are retained to preserve the previous
 * function signature. Every request is allowed and no Redis/Upstash request is
 * made.
 */
export async function checkRateLimit(
  _action: string,
  _identifier: string
): Promise<RateLimitResult> {
  return {
    isAllowed: true,
    limit: Number.MAX_SAFE_INTEGER,
    remaining: Number.MAX_SAFE_INTEGER,
    resetSeconds: 0,
  };
}

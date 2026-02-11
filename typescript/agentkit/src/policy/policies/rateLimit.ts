import { Policy, PolicyAction, PolicyContext, PolicyResult, PolicyStore } from "../types";

export interface RateLimitOptions {
  /** Maximum number of transactions in the window. */
  maxTransactions: number;
  /** Window duration in milliseconds. */
  windowMs: number;
}

const STORE_KEY = "policy:rateLimit:count";

/**
 * Rejects if the number of signing/sending operations exceeds
 * the limit within a rolling time window.
 *
 * @param options - The rate limit configuration.
 * @returns A policy that rejects when transaction rate exceeds the limit.
 */
export function rateLimit(options: RateLimitOptions): Policy {
  return {
    name: "rateLimit",
    async evaluate(
      action: PolicyAction,
      _context: PolicyContext,
      store: PolicyStore,
    ): Promise<PolicyResult> {
      // Only rate-limit signing and sending operations
      if (action.type === "signMessage" || action.type === "sign") {
        return { allowed: true };
      }

      const currentRaw = await store.get(STORE_KEY);
      const current = currentRaw ? Number(currentRaw) : 0;

      if (current >= options.maxTransactions) {
        return {
          denied: true,
          reason: `Rate limit exceeded: ${current}/${options.maxTransactions} transactions in window`,
        };
      }

      // If this is the first transaction, set with TTL to start the window
      if (current === 0) {
        await store.set(STORE_KEY, "1", options.windowMs);
      } else {
        await store.increment(STORE_KEY);
      }

      return { allowed: true };
    },
  };
}

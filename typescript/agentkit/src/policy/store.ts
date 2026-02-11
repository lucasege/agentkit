import { PolicyStore } from "./types";

/**
 * In-memory PolicyStore implementation with TTL support.
 * Suitable for development and single-process deployments.
 */
export class InMemoryPolicyStore implements PolicyStore {
  private data = new Map<string, { value: string; expiresAt?: number }>();

  /**
   * Get a value by key.
   *
   * @param key - The key to look up.
   * @returns The stored value, or null if not found or expired.
   */
  async get(key: string): Promise<string | null> {
    const entry = this.data.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.data.delete(key);
      return null;
    }
    return entry.value;
  }

  /**
   * Set a value with optional TTL.
   *
   * @param key - The key to store.
   * @param value - The value to store.
   * @param ttlMs - Optional time-to-live in milliseconds.
   */
  async set(key: string, value: string, ttlMs?: number): Promise<void> {
    this.data.set(key, {
      value,
      expiresAt: ttlMs ? Date.now() + ttlMs : undefined,
    });
  }

  /**
   * Increment a numeric value by the given amount.
   *
   * @param key - The key to increment.
   * @param amount - The amount to add (default 1).
   * @returns The new value after incrementing.
   */
  async increment(key: string, amount = 1): Promise<number> {
    const entry = this.data.get(key);
    let current = 0;
    if (entry) {
      if (entry.expiresAt && Date.now() > entry.expiresAt) {
        this.data.delete(key);
      } else {
        current = Number(entry.value) || 0;
      }
    }
    const next = current + amount;
    // Preserve existing TTL on increment
    const existingExpiry = this.data.get(key)?.expiresAt;
    this.data.set(key, {
      value: String(next),
      expiresAt: existingExpiry,
    });
    return next;
  }
}

import { Policy, PolicyAction, PolicyContext, PolicyResult, PolicyStore } from "../types";

export interface SpendLimitOptions {
  /** Maximum cumulative USDC spend (in human-readable units, e.g. 0.05 = 5 cents). */
  maxUsdcPerWindow: number;
  /** Rolling window duration in milliseconds. */
  windowMs: number;
}

const USDC_DECIMALS = 6;
const STORE_KEY = "policy:spendLimit:total";

/**
 * Tracks cumulative USDC spend and rejects when the budget is exceeded.
 * Spend is estimated from ERC20 transfer/approve calldata or signTypedData
 * amount fields. Uses the PolicyStore for cross-call state.
 *
 * @param options - The spend limit configuration.
 * @returns A policy that tracks and enforces cumulative USDC spend limits.
 */
export function spendLimit(options: SpendLimitOptions): Policy {
  const maxAtomicUnits = BigInt(Math.floor(options.maxUsdcPerWindow * 10 ** USDC_DECIMALS));

  return {
    name: "spendLimit",
    async evaluate(
      action: PolicyAction,
      _context: PolicyContext,
      store: PolicyStore,
    ): Promise<PolicyResult> {
      let spendAtomic = 0n;

      if (action.type === "sendTransaction" || action.type === "signTransaction") {
        // ERC20 transfer: selector 0xa9059cbb, amount is last 32 bytes param
        // ERC20 approve: selector 0x095ea7b3
        const data = action.transaction.data as string | undefined;
        if (data && data.length >= 138) {
          const selector = data.slice(0, 10).toLowerCase();
          if (selector === "0xa9059cbb" || selector === "0x095ea7b3") {
            spendAtomic = BigInt("0x" + data.slice(74, 138));
          }
        }
      } else if (action.type === "signTypedData") {
        // x402 EIP-3009 payments include a `value` field in the typed data message
        const value = action.typedData?.message?.value;
        if (value !== undefined) {
          spendAtomic = BigInt(value);
        }
      }

      if (spendAtomic === 0n) {
        return { allowed: true };
      }

      // Check current total
      const currentRaw = await store.get(STORE_KEY);
      const current = currentRaw ? BigInt(currentRaw) : 0n;

      if (current + spendAtomic > maxAtomicUnits) {
        const currentUsdc = Number(current) / 10 ** USDC_DECIMALS;
        const requestUsdc = Number(spendAtomic) / 10 ** USDC_DECIMALS;
        return {
          denied: true,
          reason: `Spend limit exceeded: current $${currentUsdc.toFixed(4)} + requested $${requestUsdc.toFixed(4)} > max $${options.maxUsdcPerWindow}`,
        };
      }

      // Record the spend
      await store.set(STORE_KEY, String(current + spendAtomic), options.windowMs);

      return { allowed: true };
    },
  };
}

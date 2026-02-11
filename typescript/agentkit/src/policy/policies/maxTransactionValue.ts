import { Policy, PolicyAction, PolicyContext, PolicyResult, PolicyStore } from "../types";

export interface MaxTransactionValueOptions {
  /** Maximum transaction value in wei. */
  maxWei: bigint;
}

/**
 * Rejects transactions whose value exceeds a threshold.
 *
 * @param options - The max transaction value configuration.
 * @returns A policy that rejects over-value transactions.
 */
export function maxTransactionValue(options: MaxTransactionValueOptions): Policy {
  return {
    name: "maxTransactionValue",
    evaluate(action: PolicyAction, _context: PolicyContext, _store: PolicyStore): PolicyResult {
      let value: bigint | undefined;

      if (action.type === "sendTransaction" || action.type === "signTransaction") {
        value = action.transaction.value ?? 0n;
      } else if (action.type === "nativeTransfer") {
        value = BigInt(action.value);
      }

      if (value !== undefined && value > options.maxWei) {
        return {
          denied: true,
          reason: `Transaction value ${value} exceeds max ${options.maxWei} wei`,
        };
      }

      return { allowed: true };
    },
  };
}

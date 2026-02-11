import { Policy, PolicyAction, PolicyContext, PolicyResult, PolicyStore } from "../types";

export interface AddressAllowlistOptions {
  /** Set of allowed destination addresses (compared case-insensitively). */
  addresses: string[];
}

/**
 * Rejects transactions sent to addresses not in the allowlist.
 * Only applies to actions that have a destination address.
 *
 * @param options - The address allowlist configuration.
 * @returns A policy that rejects transactions to non-allowed addresses.
 */
export function addressAllowlist(options: AddressAllowlistOptions): Policy {
  const allowed = new Set(options.addresses.map(a => a.toLowerCase()));

  return {
    name: "addressAllowlist",
    evaluate(action: PolicyAction, _context: PolicyContext, _store: PolicyStore): PolicyResult {
      let to: string | undefined | null;

      if (action.type === "sendTransaction" || action.type === "signTransaction") {
        to = action.transaction.to;
      } else if (action.type === "nativeTransfer") {
        to = action.to;
      }

      if (to && !allowed.has(to.toLowerCase())) {
        return {
          denied: true,
          reason: `Address ${to} is not in the allowlist`,
        };
      }

      return { allowed: true };
    },
  };
}

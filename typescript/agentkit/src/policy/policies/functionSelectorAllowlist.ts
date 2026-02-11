import { Policy, PolicyAction, PolicyContext, PolicyResult, PolicyStore } from "../types";

export interface FunctionSelectorAllowlistOptions {
  /** Set of allowed 4-byte function selectors (e.g. "0xa9059cbb" for ERC20 transfer). */
  selectors: string[];
}

/**
 * Rejects transactions whose calldata function selector is not in the allowlist.
 * Only applies to transactions with calldata. Transactions with no data are allowed.
 *
 * @param options - The function selector allowlist configuration.
 * @returns A policy that rejects transactions with disallowed selectors.
 */
export function functionSelectorAllowlist(options: FunctionSelectorAllowlistOptions): Policy {
  const allowed = new Set(options.selectors.map(s => s.toLowerCase().slice(0, 10)));

  return {
    name: "functionSelectorAllowlist",
    evaluate(action: PolicyAction, _context: PolicyContext, _store: PolicyStore): PolicyResult {
      let data: string | undefined;

      if (action.type === "sendTransaction" || action.type === "signTransaction") {
        data = action.transaction.data as string | undefined;
      }

      // No calldata — allow (it's a simple value transfer)
      if (!data || data === "0x" || data.length < 10) {
        return { allowed: true };
      }

      const selector = data.slice(0, 10).toLowerCase();
      if (!allowed.has(selector)) {
        return {
          denied: true,
          reason: `Function selector ${selector} is not in the allowlist`,
        };
      }

      return { allowed: true };
    },
  };
}

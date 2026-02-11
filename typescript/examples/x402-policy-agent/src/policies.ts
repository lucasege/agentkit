import { parseEther } from "viem";
import {
  PolicyEngine,
  maxTransactionValue,
  addressAllowlist,
  spendLimit,
  rateLimit,
} from "@coinbase/agentkit";

// USDC contract on Base Sepolia
const USDC_BASE_SEPOLIA = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";

/**
 * Creates the policy engine for the x402 research agent demo.
 *
 * Policies:
 * - maxTransactionValue: No single tx can send more than 0.01 ETH
 * - addressAllowlist: Can only interact with USDC contract
 * - spendLimit: Max $0.05 USDC per hour
 * - rateLimit: Max 10 signing operations per minute
 */
export function createDemoPolicyEngine(): PolicyEngine {
  return new PolicyEngine([
    maxTransactionValue({ maxWei: parseEther("0.01") }),
    addressAllowlist({ addresses: [USDC_BASE_SEPOLIA] }),
    spendLimit({ maxUsdcPerWindow: 0.05, windowMs: 3_600_000 }),
    rateLimit({ maxTransactions: 10, windowMs: 60_000 }),
  ]);
}

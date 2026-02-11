import { TransactionRequest } from "viem";
import { Network } from "../network";

/**
 * Actions that the policy engine can evaluate.
 */
export type PolicyAction =
  | { type: "sendTransaction"; transaction: TransactionRequest }
  | { type: "signTransaction"; transaction: TransactionRequest }
  | { type: "signMessage"; message: string | Uint8Array }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  | { type: "signTypedData"; typedData: any }
  | { type: "sign"; hash: `0x${string}` }
  | { type: "nativeTransfer"; to: string; value: string };

/**
 * Result of a policy evaluation.
 */
export type PolicyResult = { allowed: true } | { denied: true; reason: string };

/**
 * Runtime context available to policies during evaluation.
 */
export interface PolicyContext {
  walletAddress: string;
  network: Network;
  timestamp: number;
}

/**
 * A policy is a stateless, pure evaluation function that decides
 * whether a given action should be allowed or denied.
 */
export interface Policy {
  name: string;
  evaluate(
    action: PolicyAction,
    context: PolicyContext,
    store: PolicyStore,
  ): PolicyResult | Promise<PolicyResult>;
}

/**
 * Pluggable state backend for policies that need to track state
 * across evaluations (e.g. spend limits, rate limits).
 */
export interface PolicyStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlMs?: number): Promise<void>;
  increment(key: string, amount?: number): Promise<number>;
}

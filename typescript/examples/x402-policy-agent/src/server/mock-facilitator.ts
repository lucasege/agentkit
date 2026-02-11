import type { Request, Response } from "express";

/**
 * Mock facilitator for local development and testing.
 * Implements the x402 facilitator verify/settle interface
 * but skips actual chain interaction — returns success immediately.
 *
 * This lets you iterate on the policy engine without testnet faucets.
 */

interface VerifyBody {
  payment: string;
  paymentRequirements: unknown;
}

interface SettleBody {
  payment: string;
  paymentRequirements: unknown;
}

/**
 * Returns an Express router handler for the mock facilitator.
 * Mount at the facilitator URL path.
 */
export function createMockFacilitator() {
  return {
    verify: (_req: Request, res: Response) => {
      res.json({
        isValid: true,
        invalidReason: null,
        payer: "0x0000000000000000000000000000000000000001",
      });
    },

    settle: (_req: Request, res: Response) => {
      res.json({
        success: true,
        txHash: "0x" + "0".repeat(64),
        network: "base-sepolia",
      });
    },
  };
}

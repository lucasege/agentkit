import { spendLimit } from "./spendLimit";
import { InMemoryPolicyStore } from "../store";
import { PolicyContext } from "../types";

const MOCK_CONTEXT: PolicyContext = {
  walletAddress: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  network: { protocolFamily: "evm", networkId: "base-sepolia", chainId: "84532" },
  timestamp: 1700000000000,
};

// ERC20 transfer(address to, uint256 amount) — selector 0xa9059cbb
// Encode: transfer(0x1111...1111, 50000) — 50000 = 0xC350 in hex
const TRANSFER_SELECTOR = "0xa9059cbb";
const MOCK_TO = "0000000000000000000000001111111111111111111111111111111111111111";

/**
 * Builds ERC20 transfer calldata.
 *
 * @param amountAtomic - Amount in atomic USDC units (6 decimals).
 * @returns Hex calldata string.
 */
function buildTransferCalldata(amountAtomic: number): string {
  const amountHex = amountAtomic.toString(16).padStart(64, "0");
  return TRANSFER_SELECTOR + MOCK_TO + amountHex;
}

describe("spendLimit", () => {
  let store: InMemoryPolicyStore;

  // $0.05 per window
  const policy = spendLimit({ maxUsdcPerWindow: 0.05, windowMs: 3_600_000 });

  beforeEach(() => {
    store = new InMemoryPolicyStore();
  });

  it("should have the correct name", () => {
    expect(policy.name).toBe("spendLimit");
  });

  describe("ERC20 transfer tracking", () => {
    it("should allow a transfer within budget", async () => {
      // $0.01 = 10000 atomic units
      const data = buildTransferCalldata(10000);
      const result = await policy.evaluate(
        { type: "sendTransaction", transaction: { data: data as `0x${string}` } },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should track cumulative spend across calls", async () => {
      // First: $0.03 = 30000 atomic
      const data1 = buildTransferCalldata(30000);
      const result1 = await policy.evaluate(
        { type: "sendTransaction", transaction: { data: data1 as `0x${string}` } },
        MOCK_CONTEXT,
        store,
      );
      expect(result1).toEqual({ allowed: true });

      // Second: $0.03 = 30000 atomic → total $0.06 > $0.05 limit
      const data2 = buildTransferCalldata(30000);
      const result2 = await policy.evaluate(
        { type: "sendTransaction", transaction: { data: data2 as `0x${string}` } },
        MOCK_CONTEXT,
        store,
      );
      expect(result2).toHaveProperty("denied", true);
      expect(result2).toHaveProperty("reason", expect.stringContaining("Spend limit exceeded"));
    });

    it("should allow non-ERC20 transactions (no spend tracking)", async () => {
      const result = await policy.evaluate(
        { type: "sendTransaction", transaction: { value: 1000n } },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toEqual({ allowed: true });
    });
  });

  describe("ERC20 approve tracking", () => {
    it("should track approve calls as spend", async () => {
      // approve(address spender, uint256 amount) — selector 0x095ea7b3
      // Approve for $0.06 = 60000 atomic → over $0.05 limit
      const amountHex = (60000).toString(16).padStart(64, "0");
      const data = "0x095ea7b3" + MOCK_TO + amountHex;
      const result = await policy.evaluate(
        { type: "sendTransaction", transaction: { data: data as `0x${string}` } },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toHaveProperty("denied", true);
    });
  });

  describe("signTypedData (x402 EIP-3009)", () => {
    it("should track value field in typed data as spend", async () => {
      const result = await policy.evaluate(
        {
          type: "signTypedData",
          typedData: {
            message: { value: "10000" }, // $0.01
          },
        },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should deny when typed data spend exceeds limit", async () => {
      // First: $0.04
      await policy.evaluate(
        {
          type: "signTypedData",
          typedData: { message: { value: "40000" } },
        },
        MOCK_CONTEXT,
        store,
      );

      // Second: $0.02 → total $0.06 > $0.05
      const result = await policy.evaluate(
        {
          type: "signTypedData",
          typedData: { message: { value: "20000" } },
        },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toHaveProperty("denied", true);
    });

    it("should allow typed data without value field", async () => {
      const result = await policy.evaluate(
        {
          type: "signTypedData",
          typedData: { message: { spender: "0xabc" } },
        },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toEqual({ allowed: true });
    });
  });

  describe("non-spending actions", () => {
    it("should allow signMessage without tracking", async () => {
      const result = await policy.evaluate(
        { type: "signMessage", message: "hello" },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should allow sign without tracking", async () => {
      const result = await policy.evaluate(
        { type: "sign", hash: "0xabcdef" as `0x${string}` },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toEqual({ allowed: true });
    });
  });
});

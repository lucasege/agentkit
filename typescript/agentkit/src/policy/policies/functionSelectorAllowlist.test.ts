import { functionSelectorAllowlist } from "./functionSelectorAllowlist";
import { PolicyContext, PolicyStore } from "../types";

const MOCK_CONTEXT: PolicyContext = {
  walletAddress: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  network: { protocolFamily: "evm", networkId: "base-sepolia", chainId: "84532" },
  timestamp: 1700000000000,
};

const MOCK_STORE = {} as PolicyStore;

// ERC20 transfer selector
const TRANSFER_SELECTOR = "0xa9059cbb";
// ERC20 approve selector
const APPROVE_SELECTOR = "0x095ea7b3";

describe("functionSelectorAllowlist", () => {
  const policy = functionSelectorAllowlist({
    selectors: [TRANSFER_SELECTOR, APPROVE_SELECTOR],
  });

  it("should have the correct name", () => {
    expect(policy.name).toBe("functionSelectorAllowlist");
  });

  describe("sendTransaction", () => {
    it("should allow transactions with an allowed selector", () => {
      // transfer(address,uint256) calldata
      const data = TRANSFER_SELECTOR + "0".repeat(128);
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { data: data as `0x${string}` } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should deny transactions with a disallowed selector", () => {
      const data = "0xdeadbeef" + "0".repeat(128);
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { data: data as `0x${string}` } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toHaveProperty("denied", true);
      expect(result).toHaveProperty("reason", expect.stringContaining("0xdeadbeef"));
    });

    it("should allow transactions with no data (value transfers)", () => {
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { value: 1000n } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should allow transactions with empty data", () => {
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { data: "0x" as `0x${string}` } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should match selectors case-insensitively", () => {
      const data = TRANSFER_SELECTOR.toUpperCase() + "0".repeat(128);
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { data: data as `0x${string}` } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });
  });

  describe("signTransaction", () => {
    it("should deny sign transactions with disallowed selectors", () => {
      const data = "0x12345678" + "0".repeat(128);
      const result = policy.evaluate(
        { type: "signTransaction", transaction: { data: data as `0x${string}` } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toHaveProperty("denied", true);
    });
  });

  describe("non-transaction actions", () => {
    it("should allow signMessage (no calldata)", () => {
      const result = policy.evaluate(
        { type: "signMessage", message: "hello" },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should allow nativeTransfer (no calldata)", () => {
      const result = policy.evaluate(
        { type: "nativeTransfer", to: "0xabc", value: "1000" },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });
  });
});

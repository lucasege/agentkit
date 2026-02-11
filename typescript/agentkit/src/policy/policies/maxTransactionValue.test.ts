import { maxTransactionValue } from "./maxTransactionValue";
import { PolicyContext, PolicyStore } from "../types";
import { parseEther } from "viem";

const MOCK_CONTEXT: PolicyContext = {
  walletAddress: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  network: { protocolFamily: "evm", networkId: "base-sepolia", chainId: "84532" },
  timestamp: 1700000000000,
};

const MOCK_STORE = {} as PolicyStore;

describe("maxTransactionValue", () => {
  const policy = maxTransactionValue({ maxWei: parseEther("0.01") });

  it("should have the correct name", () => {
    expect(policy.name).toBe("maxTransactionValue");
  });

  describe("sendTransaction", () => {
    it("should allow transactions under the limit", () => {
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { value: parseEther("0.005") } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should allow transactions exactly at the limit", () => {
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { value: parseEther("0.01") } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should deny transactions over the limit", () => {
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { value: parseEther("0.02") } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toHaveProperty("denied", true);
      expect(result).toHaveProperty("reason");
    });

    it("should allow transactions with no value", () => {
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: {} },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });
  });

  describe("signTransaction", () => {
    it("should deny sign transactions over the limit", () => {
      const result = policy.evaluate(
        { type: "signTransaction", transaction: { value: parseEther("1.0") } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toHaveProperty("denied", true);
    });
  });

  describe("nativeTransfer", () => {
    it("should deny native transfers over the limit", () => {
      const result = policy.evaluate(
        { type: "nativeTransfer", to: "0xabc", value: String(parseEther("0.02")) },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toHaveProperty("denied", true);
    });

    it("should allow native transfers under the limit", () => {
      const result = policy.evaluate(
        { type: "nativeTransfer", to: "0xabc", value: String(parseEther("0.001")) },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });
  });

  describe("non-transaction actions", () => {
    it("should allow signMessage (no value)", () => {
      const result = policy.evaluate(
        { type: "signMessage", message: "hello" },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should allow signTypedData (no value)", () => {
      const result = policy.evaluate(
        { type: "signTypedData", typedData: {} },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });
  });
});

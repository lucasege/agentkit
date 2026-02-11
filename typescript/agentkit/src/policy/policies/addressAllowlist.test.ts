import { addressAllowlist } from "./addressAllowlist";
import { PolicyContext, PolicyStore } from "../types";

const MOCK_CONTEXT: PolicyContext = {
  walletAddress: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  network: { protocolFamily: "evm", networkId: "base-sepolia", chainId: "84532" },
  timestamp: 1700000000000,
};

const MOCK_STORE = {} as PolicyStore;

const ALLOWED_ADDRESS = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
const DISALLOWED_ADDRESS = "0x1111111111111111111111111111111111111111";

describe("addressAllowlist", () => {
  const policy = addressAllowlist({ addresses: [ALLOWED_ADDRESS] });

  it("should have the correct name", () => {
    expect(policy.name).toBe("addressAllowlist");
  });

  describe("sendTransaction", () => {
    it("should allow transactions to an allowed address", () => {
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { to: ALLOWED_ADDRESS as `0x${string}` } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should deny transactions to a disallowed address", () => {
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: { to: DISALLOWED_ADDRESS as `0x${string}` } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toHaveProperty("denied", true);
      expect(result).toHaveProperty("reason", expect.stringContaining(DISALLOWED_ADDRESS));
    });

    it("should match addresses case-insensitively", () => {
      const result = policy.evaluate(
        {
          type: "sendTransaction",
          transaction: { to: ALLOWED_ADDRESS.toUpperCase() as `0x${string}` },
        },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should allow transactions with no 'to' field", () => {
      const result = policy.evaluate(
        { type: "sendTransaction", transaction: {} },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });
  });

  describe("signTransaction", () => {
    it("should deny sign transactions to disallowed addresses", () => {
      const result = policy.evaluate(
        { type: "signTransaction", transaction: { to: DISALLOWED_ADDRESS as `0x${string}` } },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toHaveProperty("denied", true);
    });
  });

  describe("nativeTransfer", () => {
    it("should allow transfers to allowed addresses", () => {
      const result = policy.evaluate(
        { type: "nativeTransfer", to: ALLOWED_ADDRESS, value: "1000" },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should deny transfers to disallowed addresses", () => {
      const result = policy.evaluate(
        { type: "nativeTransfer", to: DISALLOWED_ADDRESS, value: "1000" },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toHaveProperty("denied", true);
    });
  });

  describe("non-addressed actions", () => {
    it("should allow signMessage (no destination)", () => {
      const result = policy.evaluate(
        { type: "signMessage", message: "hello" },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });

    it("should allow signTypedData (no destination)", () => {
      const result = policy.evaluate(
        { type: "signTypedData", typedData: {} },
        MOCK_CONTEXT,
        MOCK_STORE,
      );
      expect(result).toEqual({ allowed: true });
    });
  });
});

import { rateLimit } from "./rateLimit";
import { InMemoryPolicyStore } from "../store";
import { PolicyContext } from "../types";

const MOCK_CONTEXT: PolicyContext = {
  walletAddress: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  network: { protocolFamily: "evm", networkId: "base-sepolia", chainId: "84532" },
  timestamp: 1700000000000,
};

describe("rateLimit", () => {
  let store: InMemoryPolicyStore;
  const policy = rateLimit({ maxTransactions: 3, windowMs: 60_000 });

  beforeEach(() => {
    store = new InMemoryPolicyStore();
  });

  it("should have the correct name", () => {
    expect(policy.name).toBe("rateLimit");
  });

  it("should allow the first transaction", async () => {
    const result = await policy.evaluate(
      { type: "sendTransaction", transaction: { to: "0xabc" as `0x${string}` } },
      MOCK_CONTEXT,
      store,
    );
    expect(result).toEqual({ allowed: true });
  });

  it("should allow transactions up to the limit", async () => {
    for (let i = 0; i < 3; i++) {
      const result = await policy.evaluate(
        { type: "sendTransaction", transaction: { to: "0xabc" as `0x${string}` } },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toEqual({ allowed: true });
    }
  });

  it("should deny transactions beyond the limit", async () => {
    // Use up the limit
    for (let i = 0; i < 3; i++) {
      await policy.evaluate(
        { type: "sendTransaction", transaction: { to: "0xabc" as `0x${string}` } },
        MOCK_CONTEXT,
        store,
      );
    }

    // Next one should be denied
    const result = await policy.evaluate(
      { type: "sendTransaction", transaction: { to: "0xabc" as `0x${string}` } },
      MOCK_CONTEXT,
      store,
    );
    expect(result).toHaveProperty("denied", true);
    expect(result).toHaveProperty("reason", expect.stringContaining("Rate limit exceeded"));
    expect(result).toHaveProperty("reason", expect.stringContaining("3/3"));
  });

  it("should not rate-limit signMessage", async () => {
    // Fill up the rate limit first
    for (let i = 0; i < 5; i++) {
      const result = await policy.evaluate(
        { type: "signMessage", message: "hello" },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toEqual({ allowed: true });
    }
  });

  it("should not rate-limit sign (raw hash)", async () => {
    for (let i = 0; i < 5; i++) {
      const result = await policy.evaluate(
        { type: "sign", hash: "0xabcdef" as `0x${string}` },
        MOCK_CONTEXT,
        store,
      );
      expect(result).toEqual({ allowed: true });
    }
  });

  it("should rate-limit signTransaction", async () => {
    for (let i = 0; i < 3; i++) {
      await policy.evaluate({ type: "signTransaction", transaction: {} }, MOCK_CONTEXT, store);
    }

    const result = await policy.evaluate(
      { type: "signTransaction", transaction: {} },
      MOCK_CONTEXT,
      store,
    );
    expect(result).toHaveProperty("denied", true);
  });

  it("should rate-limit signTypedData", async () => {
    for (let i = 0; i < 3; i++) {
      await policy.evaluate({ type: "signTypedData", typedData: {} }, MOCK_CONTEXT, store);
    }

    const result = await policy.evaluate(
      { type: "signTypedData", typedData: {} },
      MOCK_CONTEXT,
      store,
    );
    expect(result).toHaveProperty("denied", true);
  });

  it("should rate-limit nativeTransfer", async () => {
    for (let i = 0; i < 3; i++) {
      await policy.evaluate(
        { type: "nativeTransfer", to: "0xabc", value: "1000" },
        MOCK_CONTEXT,
        store,
      );
    }

    const result = await policy.evaluate(
      { type: "nativeTransfer", to: "0xabc", value: "1000" },
      MOCK_CONTEXT,
      store,
    );
    expect(result).toHaveProperty("denied", true);
  });

  describe("window expiry", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("should reset counter after window expires", async () => {
      // Use up the limit
      for (let i = 0; i < 3; i++) {
        await policy.evaluate(
          { type: "sendTransaction", transaction: { to: "0xabc" as `0x${string}` } },
          MOCK_CONTEXT,
          store,
        );
      }

      // Verify denied
      const denied = await policy.evaluate(
        { type: "sendTransaction", transaction: { to: "0xabc" as `0x${string}` } },
        MOCK_CONTEXT,
        store,
      );
      expect(denied).toHaveProperty("denied", true);

      // Advance past the window
      jest.advanceTimersByTime(60_001);

      // Should be allowed again
      const allowed = await policy.evaluate(
        { type: "sendTransaction", transaction: { to: "0xabc" as `0x${string}` } },
        MOCK_CONTEXT,
        store,
      );
      expect(allowed).toEqual({ allowed: true });
    });
  });
});

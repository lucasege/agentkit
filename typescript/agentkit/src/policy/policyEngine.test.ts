import { PolicyEngine } from "./policyEngine";
import { PolicyDeniedError } from "./errors";
import { InMemoryPolicyStore } from "./store";
import { Policy, PolicyAction, PolicyContext, PolicyResult } from "./types";

jest.mock("../analytics", () => ({
  sendAnalyticsEvent: jest.fn().mockImplementation(() => Promise.resolve()),
}));

const MOCK_CONTEXT: PolicyContext = {
  walletAddress: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  network: { protocolFamily: "evm", networkId: "base-sepolia", chainId: "84532" },
  timestamp: 1700000000000,
};

const MOCK_ACTION: PolicyAction = {
  type: "sendTransaction",
  transaction: { to: "0xabc" as `0x${string}`, value: 1000n },
};

/**
 * Creates a mock policy for testing.
 *
 * @param name - The policy name.
 * @param result - The result the policy should return.
 * @returns A mock policy.
 */
function mockPolicy(name: string, result: PolicyResult): Policy {
  return {
    name,
    evaluate: jest.fn().mockReturnValue(result),
  };
}

describe("PolicyEngine", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should allow actions when no policies are configured", async () => {
    const engine = new PolicyEngine([]);
    await expect(engine.evaluate(MOCK_ACTION, MOCK_CONTEXT)).resolves.toBeUndefined();
  });

  it("should allow actions when all policies allow", async () => {
    const p1 = mockPolicy("p1", { allowed: true });
    const p2 = mockPolicy("p2", { allowed: true });
    const engine = new PolicyEngine([p1, p2]);

    await expect(engine.evaluate(MOCK_ACTION, MOCK_CONTEXT)).resolves.toBeUndefined();
    expect(p1.evaluate).toHaveBeenCalledTimes(1);
    expect(p2.evaluate).toHaveBeenCalledTimes(1);
  });

  it("should throw PolicyDeniedError when a policy denies", async () => {
    const p1 = mockPolicy("p1", { allowed: true });
    const p2 = mockPolicy("blocker", { denied: true, reason: "too expensive" });
    const engine = new PolicyEngine([p1, p2]);

    await expect(engine.evaluate(MOCK_ACTION, MOCK_CONTEXT)).rejects.toThrow(PolicyDeniedError);
    await expect(engine.evaluate(MOCK_ACTION, MOCK_CONTEXT)).rejects.toThrow(
      'Policy "blocker" denied action: too expensive',
    );
  });

  it("should short-circuit on first denial (not call later policies)", async () => {
    const p1 = mockPolicy("denier", { denied: true, reason: "nope" });
    const p2 = mockPolicy("never_reached", { allowed: true });
    const engine = new PolicyEngine([p1, p2]);

    await expect(engine.evaluate(MOCK_ACTION, MOCK_CONTEXT)).rejects.toThrow(PolicyDeniedError);
    expect(p1.evaluate).toHaveBeenCalledTimes(1);
    expect(p2.evaluate).not.toHaveBeenCalled();
  });

  it("should pass action, context, and store to each policy", async () => {
    const store = new InMemoryPolicyStore();
    const p1 = mockPolicy("p1", { allowed: true });
    const engine = new PolicyEngine([p1], store);

    await engine.evaluate(MOCK_ACTION, MOCK_CONTEXT);
    expect(p1.evaluate).toHaveBeenCalledWith(MOCK_ACTION, MOCK_CONTEXT, store);
  });

  it("should support async policy evaluation", async () => {
    const asyncPolicy: Policy = {
      name: "async_policy",
      evaluate: jest.fn().mockResolvedValue({ allowed: true }),
    };
    const engine = new PolicyEngine([asyncPolicy]);

    await expect(engine.evaluate(MOCK_ACTION, MOCK_CONTEXT)).resolves.toBeUndefined();
  });

  it("should use InMemoryPolicyStore by default", async () => {
    const p1: Policy = {
      name: "store_checker",
      evaluate: jest.fn((_action, _ctx, store) => {
        expect(store).toBeInstanceOf(InMemoryPolicyStore);
        return { allowed: true };
      }),
    };
    const engine = new PolicyEngine([p1]);
    await engine.evaluate(MOCK_ACTION, MOCK_CONTEXT);
  });
});

describe("PolicyDeniedError", () => {
  it("should have correct name and properties", () => {
    const error = new PolicyDeniedError("testPolicy", "value too high");
    expect(error.name).toBe("PolicyDeniedError");
    expect(error.policyName).toBe("testPolicy");
    expect(error.message).toBe('Policy "testPolicy" denied action: value too high');
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(PolicyDeniedError);
  });
});

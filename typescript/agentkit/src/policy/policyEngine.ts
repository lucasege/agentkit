import { PolicyDeniedError } from "./errors";
import { InMemoryPolicyStore } from "./store";
import { Policy, PolicyAction, PolicyContext, PolicyStore } from "./types";

/**
 * PolicyEngine evaluates an ordered list of policies against an action.
 * If any policy denies the action, a PolicyDeniedError is thrown.
 * Policies are evaluated in order — first denial wins.
 */
export class PolicyEngine {
  private policies: Policy[];
  private store: PolicyStore;

  /**
   * Creates a new PolicyEngine.
   *
   * @param policies - The ordered list of policies to evaluate.
   * @param store - The state backend for stateful policies.
   */
  constructor(policies: Policy[], store: PolicyStore = new InMemoryPolicyStore()) {
    this.policies = policies;
    this.store = store;
  }

  /**
   * Evaluate all policies against the given action.
   * Throws PolicyDeniedError if any policy denies the action.
   *
   * @param action - The action to evaluate.
   * @param context - Runtime context for the evaluation.
   */
  async evaluate(action: PolicyAction, context: PolicyContext): Promise<void> {
    for (const policy of this.policies) {
      const result = await policy.evaluate(action, context, this.store);
      if ("denied" in result && result.denied) {
        throw new PolicyDeniedError(policy.name, result.reason);
      }
    }
  }
}

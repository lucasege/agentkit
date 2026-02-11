/**
 * Error thrown when a policy denies an action.
 */
export class PolicyDeniedError extends Error {
  public readonly policyName: string;

  /**
   * Creates a new PolicyDeniedError.
   *
   * @param policyName - The name of the policy that denied the action.
   * @param reason - The reason the action was denied.
   */
  constructor(policyName: string, reason: string) {
    super(`Policy "${policyName}" denied action: ${reason}`);
    this.name = "PolicyDeniedError";
    this.policyName = policyName;
  }
}

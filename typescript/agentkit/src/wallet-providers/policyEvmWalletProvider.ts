// TODO: Improve type safety
/* eslint-disable @typescript-eslint/no-explicit-any */

import { toAccount } from "viem/accounts";
import {
  TransactionRequest,
  ReadContractParameters,
  ReadContractReturnType,
  ContractFunctionName,
  Abi,
  ContractFunctionArgs,
  Address,
  PublicClient,
  LocalAccount,
} from "viem";
import { EvmWalletProvider } from "./evmWalletProvider";
import { Network } from "../network";
import { PolicyEngine } from "../policy/policyEngine";
import { PolicyContext } from "../policy/types";

/**
 * PolicyEvmWalletProvider wraps any EvmWalletProvider and enforces
 * policy engine rules before delegating to the inner provider.
 *
 * Read-only operations (getAddress, getNetwork, getBalance, readContract,
 * getPublicClient, waitForTransactionReceipt) pass through directly.
 *
 * Signing and sending operations are evaluated by the policy engine first.
 * If any policy denies the action, a PolicyDeniedError is thrown before
 * the inner provider is called.
 */
export class PolicyEvmWalletProvider extends EvmWalletProvider {
  private inner: EvmWalletProvider;
  private engine: PolicyEngine;

  /**
   * Creates a new PolicyEvmWalletProvider.
   *
   * @param inner - The inner wallet provider to delegate to.
   * @param engine - The policy engine to evaluate actions against.
   */
  constructor(inner: EvmWalletProvider, engine: PolicyEngine) {
    super();
    this.inner = inner;
    this.engine = engine;
  }

  /**
   * Get the address of the inner wallet provider.
   *
   * @returns The wallet address.
   */
  getAddress(): string {
    return this.inner.getAddress();
  }

  /**
   * Get the network of the inner wallet provider.
   *
   * @returns The network configuration.
   */
  getNetwork(): Network {
    return this.inner.getNetwork();
  }

  /**
   * Get the name of this wallet provider, prefixed with "policy_".
   *
   * @returns The prefixed provider name.
   */
  getName(): string {
    return `policy_${this.inner.getName()}`;
  }

  /**
   * Get the balance of the inner wallet.
   *
   * @returns The balance in native asset units.
   */
  async getBalance(): Promise<bigint> {
    return this.inner.getBalance();
  }

  /**
   * Read a contract through the inner provider.
   *
   * @param params - The contract read parameters.
   * @returns The contract read result.
   */
  async readContract<
    const abi extends Abi | readonly unknown[],
    functionName extends ContractFunctionName<abi, "pure" | "view">,
    const args extends ContractFunctionArgs<abi, "pure" | "view", functionName>,
  >(
    params: ReadContractParameters<abi, functionName, args>,
  ): Promise<ReadContractReturnType<abi, functionName, args>> {
    return this.inner.readContract(params);
  }

  /**
   * Get the public client from the inner provider.
   *
   * @returns The Viem PublicClient.
   */
  getPublicClient(): PublicClient {
    return this.inner.getPublicClient();
  }

  /**
   * Wait for a transaction receipt through the inner provider.
   *
   * @param txHash - The transaction hash.
   * @returns The transaction receipt.
   */
  async waitForTransactionReceipt(txHash: `0x${string}`): Promise<any> {
    return this.inner.waitForTransactionReceipt(txHash);
  }

  /**
   * Send a transaction after policy evaluation.
   *
   * @param transaction - The transaction to send.
   * @returns The transaction hash.
   */
  async sendTransaction(transaction: TransactionRequest): Promise<`0x${string}`> {
    await this.engine.evaluate({ type: "sendTransaction", transaction }, this.getContext());
    return this.inner.sendTransaction(transaction);
  }

  /**
   * Sign a transaction after policy evaluation.
   *
   * @param transaction - The transaction to sign.
   * @returns The signed transaction.
   */
  async signTransaction(transaction: TransactionRequest): Promise<`0x${string}`> {
    await this.engine.evaluate({ type: "signTransaction", transaction }, this.getContext());
    return this.inner.signTransaction(transaction);
  }

  /**
   * Sign a message after policy evaluation.
   *
   * @param message - The message to sign.
   * @returns The signature.
   */
  async signMessage(message: string | Uint8Array): Promise<`0x${string}`> {
    await this.engine.evaluate({ type: "signMessage", message }, this.getContext());
    return this.inner.signMessage(message);
  }

  /**
   * Sign typed data after policy evaluation.
   *
   * @param typedData - The typed data to sign.
   * @returns The signature.
   */
  async signTypedData(typedData: any): Promise<`0x${string}`> {
    await this.engine.evaluate({ type: "signTypedData", typedData }, this.getContext());
    return this.inner.signTypedData(typedData);
  }

  /**
   * Sign a raw hash after policy evaluation.
   *
   * @param hash - The hash to sign.
   * @returns The signature.
   */
  async sign(hash: `0x${string}`): Promise<`0x${string}`> {
    await this.engine.evaluate({ type: "sign", hash }, this.getContext());
    return this.inner.sign(hash);
  }

  /**
   * Transfer native tokens after policy evaluation.
   *
   * @param to - The destination address.
   * @param value - The amount to transfer.
   * @returns The transaction hash.
   */
  async nativeTransfer(to: string, value: string): Promise<string> {
    await this.engine.evaluate({ type: "nativeTransfer", to, value }, this.getContext());
    return this.inner.nativeTransfer(to, value);
  }

  /**
   * Returns a LocalAccount whose signing methods also go through
   * the policy engine. This is critical for x402 payments which
   * call walletProvider.toSigner().signTypedData() directly.
   *
   * @returns A policy-wrapped LocalAccount signer.
   */
  toSigner(): LocalAccount {
    return toAccount({
      type: "local",
      address: this.getAddress() as Address,
      sign: async ({ hash }) => {
        return this.sign(hash as `0x${string}`);
      },
      signMessage: async ({ message }) => {
        return this.signMessage(message as string | Uint8Array);
      },
      signTransaction: async transaction => {
        return this.signTransaction(transaction as TransactionRequest);
      },
      signTypedData: async typedData => {
        return this.signTypedData(typedData);
      },
    });
  }

  /**
   * Build the policy context from the inner wallet state.
   *
   * @returns The policy evaluation context.
   */
  private getContext(): PolicyContext {
    return {
      walletAddress: this.inner.getAddress(),
      network: this.inner.getNetwork(),
      timestamp: Date.now(),
    };
  }
}

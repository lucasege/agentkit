/* eslint-disable @typescript-eslint/no-explicit-any */
import { PublicClient, TransactionRequest } from "viem";
import { PolicyEvmWalletProvider } from "./policyEvmWalletProvider";
import { EvmWalletProvider } from "./evmWalletProvider";
import { PolicyEngine } from "../policy/policyEngine";
import { PolicyDeniedError } from "../policy/errors";
import { Network } from "../network";

// =========================================================
// mocks
// =========================================================

jest.mock("../analytics", () => ({
  sendAnalyticsEvent: jest.fn().mockImplementation(() => Promise.resolve()),
}));

// =========================================================
// constants
// =========================================================

const MOCK_ADDRESS = "0x742d35Cc6634C0532925a3b844Bc454e4438f44e";
const MOCK_SIGNATURE =
  "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1b01" as `0x${string}`;
const MOCK_TX_HASH =
  "0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890" as `0x${string}`;
const MOCK_NETWORK: Network = {
  protocolFamily: "evm",
  networkId: "base-sepolia",
  chainId: "84532",
};

const mockPublicClient = {
  waitForTransactionReceipt: jest.fn(),
  readContract: jest.fn(),
} as unknown as jest.Mocked<PublicClient>;

// =========================================================
// mock inner wallet
// =========================================================

const mockInnerWallet = {
  getAddress: jest.fn().mockReturnValue(MOCK_ADDRESS),
  getNetwork: jest.fn().mockReturnValue(MOCK_NETWORK),
  getName: jest.fn().mockReturnValue("viem"),
  getBalance: jest.fn().mockResolvedValue(BigInt("1000000000000000000")),
  sendTransaction: jest.fn().mockResolvedValue(MOCK_TX_HASH),
  signTransaction: jest.fn().mockResolvedValue(MOCK_SIGNATURE),
  signMessage: jest.fn().mockResolvedValue(MOCK_SIGNATURE),
  signTypedData: jest.fn().mockResolvedValue(MOCK_SIGNATURE),
  sign: jest.fn().mockResolvedValue(MOCK_SIGNATURE),
  nativeTransfer: jest.fn().mockResolvedValue(MOCK_TX_HASH),
  readContract: jest.fn().mockResolvedValue("mock_result"),
  getPublicClient: jest.fn().mockReturnValue(mockPublicClient),
  waitForTransactionReceipt: jest.fn().mockResolvedValue({ status: "success" }),
  toSigner: jest.fn(),
} as unknown as jest.Mocked<EvmWalletProvider>;

// =========================================================
// mock policy engine
// =========================================================

const mockEngine = {
  evaluate: jest.fn().mockResolvedValue(undefined),
} as unknown as jest.Mocked<PolicyEngine>;

describe("PolicyEvmWalletProvider", () => {
  let provider: PolicyEvmWalletProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset engine mock to allow by default (undo any deny overrides from prior blocks)
    (mockEngine.evaluate as jest.Mock).mockResolvedValue(undefined);
    provider = new PolicyEvmWalletProvider(
      mockInnerWallet as unknown as EvmWalletProvider,
      mockEngine as unknown as PolicyEngine,
    );
  });

  // =========================================================
  // Pass-through methods
  // =========================================================

  describe("pass-through methods", () => {
    it("should return the inner wallet address", () => {
      expect(provider.getAddress()).toBe(MOCK_ADDRESS);
      expect(mockInnerWallet.getAddress).toHaveBeenCalled();
    });

    it("should return the inner wallet network", () => {
      expect(provider.getNetwork()).toBe(MOCK_NETWORK);
      expect(mockInnerWallet.getNetwork).toHaveBeenCalled();
    });

    it("should prefix the inner wallet name", () => {
      expect(provider.getName()).toBe("policy_viem");
    });

    it("should return the inner wallet balance", async () => {
      const balance = await provider.getBalance();
      expect(balance).toBe(BigInt("1000000000000000000"));
      expect(mockInnerWallet.getBalance).toHaveBeenCalled();
    });

    it("should pass through readContract", async () => {
      const params = { address: "0xabc" as `0x${string}`, abi: [], functionName: "balanceOf" };
      await provider.readContract(params as any);
      expect(mockInnerWallet.readContract).toHaveBeenCalledWith(params);
    });

    it("should pass through getPublicClient", () => {
      const client = provider.getPublicClient();
      expect(client).toBe(mockPublicClient);
      expect(mockInnerWallet.getPublicClient).toHaveBeenCalled();
    });

    it("should pass through waitForTransactionReceipt", async () => {
      const receipt = await provider.waitForTransactionReceipt(MOCK_TX_HASH);
      expect(receipt).toEqual({ status: "success" });
      expect(mockInnerWallet.waitForTransactionReceipt).toHaveBeenCalledWith(MOCK_TX_HASH);
    });

    it("should NOT call policy engine for pass-through methods", async () => {
      provider.getAddress();
      provider.getNetwork();
      provider.getName();
      await provider.getBalance();
      provider.getPublicClient();
      await provider.waitForTransactionReceipt(MOCK_TX_HASH);
      expect(mockEngine.evaluate).not.toHaveBeenCalled();
    });
  });

  // =========================================================
  // Intercepted methods — allowed
  // =========================================================

  describe("intercepted methods (allowed)", () => {
    it("should evaluate policy then delegate sendTransaction", async () => {
      const tx: TransactionRequest = { to: "0xabc" as `0x${string}`, value: 1000n };
      const result = await provider.sendTransaction(tx);

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "sendTransaction", transaction: tx },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
      expect(mockInnerWallet.sendTransaction).toHaveBeenCalledWith(tx);
      expect(result).toBe(MOCK_TX_HASH);
    });

    it("should evaluate policy then delegate signTransaction", async () => {
      const tx: TransactionRequest = { to: "0xabc" as `0x${string}` };
      const result = await provider.signTransaction(tx);

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "signTransaction", transaction: tx },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
      expect(mockInnerWallet.signTransaction).toHaveBeenCalledWith(tx);
      expect(result).toBe(MOCK_SIGNATURE);
    });

    it("should evaluate policy then delegate signMessage", async () => {
      const result = await provider.signMessage("hello");

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "signMessage", message: "hello" },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
      expect(mockInnerWallet.signMessage).toHaveBeenCalledWith("hello");
      expect(result).toBe(MOCK_SIGNATURE);
    });

    it("should evaluate policy then delegate signTypedData", async () => {
      const typedData = { domain: {}, message: { value: "100" } };
      const result = await provider.signTypedData(typedData);

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "signTypedData", typedData },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
      expect(mockInnerWallet.signTypedData).toHaveBeenCalledWith(typedData);
      expect(result).toBe(MOCK_SIGNATURE);
    });

    it("should evaluate policy then delegate sign", async () => {
      const hash = "0xdeadbeef" as `0x${string}`;
      const result = await provider.sign(hash);

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "sign", hash },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
      expect(mockInnerWallet.sign).toHaveBeenCalledWith(hash);
      expect(result).toBe(MOCK_SIGNATURE);
    });

    it("should evaluate policy then delegate nativeTransfer", async () => {
      const result = await provider.nativeTransfer("0xabc", "1000");

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "nativeTransfer", to: "0xabc", value: "1000" },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
      expect(mockInnerWallet.nativeTransfer).toHaveBeenCalledWith("0xabc", "1000");
      expect(result).toBe(MOCK_TX_HASH);
    });
  });

  // =========================================================
  // Intercepted methods — denied
  // =========================================================

  describe("intercepted methods (denied)", () => {
    beforeEach(() => {
      (mockEngine.evaluate as jest.Mock).mockRejectedValue(
        new PolicyDeniedError("testPolicy", "blocked"),
      );
    });

    it("should throw PolicyDeniedError for sendTransaction", async () => {
      await expect(provider.sendTransaction({ to: "0xabc" as `0x${string}` })).rejects.toThrow(
        PolicyDeniedError,
      );
      expect(mockInnerWallet.sendTransaction).not.toHaveBeenCalled();
    });

    it("should throw PolicyDeniedError for signTransaction", async () => {
      await expect(provider.signTransaction({})).rejects.toThrow(PolicyDeniedError);
      expect(mockInnerWallet.signTransaction).not.toHaveBeenCalled();
    });

    it("should throw PolicyDeniedError for signMessage", async () => {
      await expect(provider.signMessage("hello")).rejects.toThrow(PolicyDeniedError);
      expect(mockInnerWallet.signMessage).not.toHaveBeenCalled();
    });

    it("should throw PolicyDeniedError for signTypedData", async () => {
      await expect(provider.signTypedData({})).rejects.toThrow(PolicyDeniedError);
      expect(mockInnerWallet.signTypedData).not.toHaveBeenCalled();
    });

    it("should throw PolicyDeniedError for sign", async () => {
      await expect(provider.sign("0xdeadbeef" as `0x${string}`)).rejects.toThrow(PolicyDeniedError);
      expect(mockInnerWallet.sign).not.toHaveBeenCalled();
    });

    it("should throw PolicyDeniedError for nativeTransfer", async () => {
      await expect(provider.nativeTransfer("0xabc", "1000")).rejects.toThrow(PolicyDeniedError);
      expect(mockInnerWallet.nativeTransfer).not.toHaveBeenCalled();
    });
  });

  // =========================================================
  // Policy context
  // =========================================================

  describe("policy context", () => {
    it("should pass correct wallet address and network in context", async () => {
      await provider.sendTransaction({ to: "0xabc" as `0x${string}` });

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          walletAddress: MOCK_ADDRESS,
          network: MOCK_NETWORK,
          timestamp: expect.any(Number),
        }),
      );
    });
  });

  // =========================================================
  // toSigner() wrapping
  // =========================================================

  describe("toSigner()", () => {
    it("should return a signer with the correct address", () => {
      const signer = provider.toSigner();
      expect(signer.address.toLowerCase()).toBe(MOCK_ADDRESS.toLowerCase());
    });

    it("should route signTypedData through policy engine", async () => {
      const signer = provider.toSigner();
      const typedData = { domain: {}, message: { value: "100" } };

      await signer.signTypedData!(typedData as any);

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "signTypedData", typedData },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
    });

    it("should route signMessage through policy engine", async () => {
      const signer = provider.toSigner();
      await signer.signMessage!({ message: "hello" });

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "signMessage", message: "hello" },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
    });

    it("should route signTransaction through policy engine", async () => {
      const signer = provider.toSigner();
      const tx = { to: "0xabc" as `0x${string}` };
      await signer.signTransaction!(tx as any);

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "signTransaction", transaction: tx },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
    });

    it("should route sign through policy engine", async () => {
      const signer = provider.toSigner();
      await signer.sign!({ hash: "0xdeadbeef" as `0x${string}` });

      expect(mockEngine.evaluate).toHaveBeenCalledWith(
        { type: "sign", hash: "0xdeadbeef" },
        expect.objectContaining({ walletAddress: MOCK_ADDRESS }),
      );
    });

    it("should block signer signTypedData when policy denies", async () => {
      (mockEngine.evaluate as jest.Mock).mockRejectedValue(
        new PolicyDeniedError("spendLimit", "over budget"),
      );

      const signer = provider.toSigner();
      await expect(signer.signTypedData!({} as any)).rejects.toThrow(PolicyDeniedError);
      expect(mockInnerWallet.signTypedData).not.toHaveBeenCalled();
    });
  });
});

import { createAnthropic } from "@ai-sdk/anthropic";
import { generateText, Message } from "ai";
import { getVercelAITools } from "@coinbase/agentkit-vercel-ai-sdk";
import {
  AgentKit,
  walletActionProvider,
  erc20ActionProvider,
  x402ActionProvider,
  ViemWalletProvider,
  PolicyEvmWalletProvider,
} from "@coinbase/agentkit";
import { createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import * as dotenv from "dotenv";
import * as readline from "readline";
import { createDemoPolicyEngine } from "../policies";

dotenv.config();

const SERVER_URL = process.env.SERVER_URL || "http://localhost:4021";

const system = `You are a research agent that gathers data from paid x402-gated APIs. You have a small budget and should use it wisely.

Available x402 endpoints on ${SERVER_URL}:
- GET ${SERVER_URL}/weather — Weather data ($0.001)
- GET ${SERVER_URL}/market — Crypto market data ($0.005)
- GET ${SERVER_URL}/summarize?topic=<topic> — AI research summary ($0.01)

Your workflow:
1. Start by checking your wallet balance and registered x402 services.
2. Make requests to the APIs to gather useful information.
3. Synthesize findings into a clear summary for the user.
4. If a policy blocks your request (PolicyDeniedError), explain what happened and summarize what you've gathered so far instead of retrying.

Be efficient — you have limited budget. Prioritize the most valuable data sources for the user's request.`;

async function main() {
  // Validate environment
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("Error: ANTHROPIC_API_KEY is required");
    process.exit(1);
  }
  if (!process.env.WALLET_PRIVATE_KEY) {
    console.error("Error: WALLET_PRIVATE_KEY is required");
    process.exit(1);
  }

  // Set up wallet
  const privateKey = process.env.WALLET_PRIVATE_KEY.startsWith("0x")
    ? (process.env.WALLET_PRIVATE_KEY as `0x${string}`)
    : (`0x${process.env.WALLET_PRIVATE_KEY}` as `0x${string}`);

  const account = privateKeyToAccount(privateKey);
  const rpcUrl = process.env.RPC_URL || "https://sepolia.base.org";

  const walletClient = createWalletClient({
    account,
    chain: baseSepolia,
    transport: http(rpcUrl),
  });

  // Create wallet provider wrapped with policy engine
  const innerWallet = new ViemWalletProvider(walletClient);
  const policyEngine = createDemoPolicyEngine();
  const policyWallet = new PolicyEvmWalletProvider(innerWallet, policyEngine);

  console.log(`Wallet address: ${policyWallet.getAddress()}`);
  console.log(`Network: ${policyWallet.getNetwork().networkId}`);
  console.log(`Policy engine active with ${4} policies\n`);

  // Create AgentKit with x402 action provider
  const agentKit = await AgentKit.from({
    walletProvider: policyWallet,
    actionProviders: [
      walletActionProvider(),
      erc20ActionProvider(),
      x402ActionProvider({
        registeredServices: [SERVER_URL],
        maxPaymentUsdc: 0.05,
      }),
    ],
  });

  const tools = getVercelAITools(agentKit);

  const anthropic = createAnthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  // Interactive chat mode
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (prompt: string): Promise<string> =>
    new Promise(resolve => rl.question(prompt, resolve));

  console.log("x402 Research Agent ready. Type a research task or 'exit' to quit.\n");
  console.log("Example: 'Get me the latest weather and market data'\n");

  const messages: { role: "user" | "assistant"; content: string }[] = [];

  try {
    while (true) {
      const userInput = await question("Research task: ");
      if (userInput.toLowerCase() === "exit") break;

      messages.push({ role: "user", content: userInput });

      console.log("\nResearching...\n");

      const result = await generateText({
        model: anthropic("claude-sonnet-4-5-20250929"),
        tools,
        system,
        messages,
        maxSteps: 20,
      });

      console.log(result.text);
      console.log("\n-------------------\n");

      messages.push({ role: "assistant", content: result.text });
    }
  } finally {
    rl.close();
  }
}

main().catch(error => {
  console.error("Fatal error:", error);
  process.exit(1);
});

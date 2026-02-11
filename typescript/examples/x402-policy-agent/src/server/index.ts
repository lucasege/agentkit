import express from "express";
import { createMockFacilitator } from "./mock-facilitator";
import * as dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = Number(process.env.SERVER_PORT) || 4021;
const FACILITATOR_MODE = process.env.FACILITATOR_MODE || "mock";

// --- Mock facilitator endpoints ---
const mockFacilitator = createMockFacilitator();
app.post("/facilitator/verify", mockFacilitator.verify);
app.post("/facilitator/settle", mockFacilitator.settle);

const FACILITATOR_URL =
  FACILITATOR_MODE === "mock"
    ? `http://localhost:${PORT}/facilitator`
    : "https://x402.org/facilitator";

/**
 * Helper: create x402 payment requirements for a given price in USDC.
 */
function paymentRequired(priceUsdc: number) {
  const amount = String(Math.floor(priceUsdc * 1e6)); // USDC has 6 decimals
  return {
    "x-payment-requirements": JSON.stringify([
      {
        scheme: "exact",
        network: "base-sepolia",
        asset: "0x036CbD53842c5426634e7929541eC2318f3dCF7e", // USDC on Base Sepolia
        maxAmountRequired: amount,
        resource: "",
        description: "Access to this API endpoint",
        mimeType: "application/json",
        payTo: "0x0000000000000000000000000000000000000001",
        facilitator: FACILITATOR_URL,
      },
    ]),
  };
}

/**
 * Middleware that returns 402 with payment requirements if no payment header.
 * In a real setup, @x402/express does this. We simulate it for the mock flow.
 */
function x402Gate(priceUsdc: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    // If request has x-payment header, assume payment was made
    const payment = req.headers["x-payment"];
    if (payment) {
      return next();
    }

    // Return 402 with payment requirements
    const requirements = paymentRequired(priceUsdc);
    res.status(402).set(requirements).json({
      error: "Payment Required",
      paymentRequirements: JSON.parse(requirements["x-payment-requirements"]),
    });
  };
}

// --- x402-gated API endpoints ---

app.get("/weather", x402Gate(0.001), (_req, res) => {
  res.json({
    location: "San Francisco, CA",
    temperature: 68,
    unit: "fahrenheit",
    conditions: "Partly cloudy",
    humidity: 72,
    wind: { speed: 12, direction: "WSW" },
    forecast: [
      { day: "Tomorrow", high: 71, low: 55, conditions: "Sunny" },
      { day: "Day after", high: 65, low: 52, conditions: "Fog" },
    ],
    source: "x402-weather-api",
    timestamp: new Date().toISOString(),
  });
});

app.get("/market", x402Gate(0.005), (_req, res) => {
  res.json({
    assets: [
      { symbol: "BTC", price: 98542.31, change24h: 2.4, volume: "32.1B" },
      { symbol: "ETH", price: 3821.67, change24h: -0.8, volume: "18.7B" },
      { symbol: "SOL", price: 187.42, change24h: 5.1, volume: "4.2B" },
    ],
    marketCap: "3.2T",
    dominance: { BTC: 54.2, ETH: 16.8 },
    fearGreedIndex: 72,
    source: "x402-market-api",
    timestamp: new Date().toISOString(),
  });
});

app.get("/summarize", x402Gate(0.01), (req, res) => {
  const topic = req.query.topic || "cryptocurrency markets";
  res.json({
    topic,
    summary: `The ${topic} landscape continues to evolve rapidly. Key developments include increased institutional adoption, regulatory clarity in major jurisdictions, and technological advances in layer-2 scaling solutions. Market sentiment remains cautiously optimistic with growing interest from traditional finance sectors.`,
    keyPoints: [
      "Institutional adoption accelerating across major economies",
      "Layer-2 solutions reducing transaction costs by 95%",
      "Regulatory frameworks becoming clearer in US and EU",
      "DeFi TVL reaching new highs with improved security practices",
    ],
    confidence: 0.87,
    source: "x402-research-api",
    timestamp: new Date().toISOString(),
  });
});

// --- Health check ---
app.get("/health", (_req, res) => {
  res.json({ status: "ok", facilitator: FACILITATOR_MODE });
});

app.listen(PORT, () => {
  console.log(`x402 test server running on http://localhost:${PORT}`);
  console.log(`Facilitator mode: ${FACILITATOR_MODE}`);
  console.log(`\nEndpoints:`);
  console.log(`  GET /weather    - $0.001 USDC`);
  console.log(`  GET /market     - $0.005 USDC`);
  console.log(`  GET /summarize  - $0.010 USDC`);
  console.log(`  GET /health     - free`);
});

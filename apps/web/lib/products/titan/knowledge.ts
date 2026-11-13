import { TITAN_GITBOOK_DOCS } from "./gitbook-content";

/**
 * What the companion knows about Titan: the official GitBook (summarised in gitbook-content.ts)
 * plus what the live titan.exchange/pro page shows (captured Nov 2026). Generated from the docs
 * data, so it stays in step when that content is refreshed.
 */
const DOCS = Object.values(TITAN_GITBOOK_DOCS)
  .map((d) => `- ${d.title}: ${d.summary} ${d.content.overview.replace(/\s+/g, " ").slice(0, 320)}`)
  .join("\n");

export const TITAN_KNOWLEDGE = `TITAN FACTS (titan.exchange and the official Titan docs):
${DOCS}

COMPARED WITH A SINGLE AGGREGATOR (such as Jupiter): Titan is a meta-aggregator. It asks several aggregators and RFQ market makers for quotes at once, adds its own Argos routing, simulates them and executes the best one, so a swap should do at least as well as any single aggregator. Prime adds zero Titan protocol fees and private, MEV-protected submission.

TITAN PRO PAGE (titan.exchange/pro), what's on screen:
- Top nav: Swap, Pro (New), Profile, Rewards, More. SOL price chip and Connect Wallet at top right.
- Left: token list with All / Your tokens / Watchlist, a search box, and filters Trending, Stocks, Memes, DART. Each row shows price, market cap and 24h change.
- Centre: the selected token header (address, price, 24H change, 24H volume, market cap, FDV, liquidity, holders, a watchlist star), then Chart / Info, timeframes and indicators, then Holdings / Open orders / Order history.
- Right: order panel with Market, Limit and Slice tabs and a Prime badge; Buy / Sell; "Pay with" amount and token, quick 5% / 10% / 25% / 50% / Max; "Est. receive"; the rate line.
- Conditional orders (Limit, Slice) need a Titan embedded wallet that holds tokens until your price is hit; your keys stay yours and you can withdraw any time.
- Slice splits a large order into smaller pieces to reduce price impact.
- There's a guided Titan Pro tour for new users.
- In this demo, prices are fixed demo values and the wallet is simulated.

TITAN DEVELOPERS PORTAL (portal.api.titan.exchange & developer.titan.exchange):
- Self-serve REST access to Titan's Argos and DART swap routing engine.
- Sign in at developer.titan.exchange to create an API key scoped to your organization.
- Base URL: https://portal.api.titan.exchange (automatically routes requests to the nearest region).
- Pass your API key in the x-api-key header on every request.
- Response format: MessagePack by default; pass 'Accept: application/json' to receive standard JSON with base58 addresses and base64 instruction data.
- Four REST endpoints (all GET):
  1. /api/v1/quote/swap: Quoted routes with executable instructions.
  2. /api/v1/info: Protocol version and parameter bounds.
  3. /api/v1/venues: Available venue labels for routing filters.
  4. /api/v1/providers: Active quote providers.
- Tier plans:
  * Sandbox: $0, 1 req/sec (testing & prototyping).
  * Build: $25/mo, 10 req/sec (first integration).
  * Scale: $100/mo, 50 req/sec (production).
  * Growth: $500/mo, 150 req/sec (high-volume production).
  * Enterprise: Custom limits, Titan Direct WebSocket streaming, SLAs and dedicated support.
- Quote parsing: 'quotes' in response is an object keyed by provider ID, not an array. Iterate with Object.entries(quotes). Select 'metadata.ExpectedWinner' rather than sorting by outAmount.
- Portal vs Distributor: Portal uses self-serve x-api-key at portal.api.titan.exchange with REST. Distributors (Triton/QuickNode) use Bearer JWT. Credentials are NOT interchangeable.`;

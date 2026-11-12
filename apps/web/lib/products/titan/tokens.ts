import type { Token } from "./types";

/*
 * Hardcoded Titan token set (D-011: only the LLM is live, nothing here is fetched).
 *
 * Identities (mint, decimals, name, logo) come from the captured Titan API fixtures
 * (api_tokens_dart.json / api_tokens_lists.json). Where a token's full mint was not in
 * those fixtures, `mint` is a deterministic `demo-<SYMBOL>` placeholder and `demoMint`
 * is true, so nobody mistakes it for a real on-chain address.
 *
 * Prices and 24h change are a snapshot of the live ticker on 2026-11-09.
 */

export const TOKEN_SOL: Token = {
  symbol: "SOL",
  name: "Wrapped SOL",
  decimals: 9,
  mint: "So11111111111111111111111111111111111111112",
  icon: "https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/So11111111111111111111111111111111111111112/logo.png",
  usdPrice: 86.54,
  balance: 12.5,
  change24h: -3.21,
  verified: true,
};

export const TOKEN_USDC: Token = {
  symbol: "USDC",
  name: "USD Coin",
  decimals: 6,
  mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  icon: "https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v/logo.png",
  usdPrice: 0.9997,
  balance: 2500.0,
  change24h: 0,
  verified: true,
};

export const TOKEN_USDT: Token = {
  symbol: "USDT",
  name: "USDT",
  decimals: 6,
  mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  icon: "https://assets.labsapis.com/tokens/usdt.ebe5e8004bc8.svg",
  usdPrice: 0.9988,
  balance: 1850.0,
  change24h: 0,
  verified: true,
};

export const TOKEN_NVDAX: Token = {
  symbol: "NVDAx",
  name: "NVIDIA xStock",
  decimals: 8,
  mint: "demo-NVDAx",
  icon: "https://xstocks-metadata.backed.fi/logos/tokens/NVDAx.png",
  usdPrice: 177.21,
  balance: 0,
  change24h: -5.61,
  verified: true,
  demoMint: true,
};

export const TOKEN_CBBTC: Token = {
  symbol: "cbBTC",
  name: "Coinbase Wrapped BTC",
  decimals: 8,
  mint: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",
  icon: "https://gateway.titan.exchange/token-image/rehost/965546137bf15cba1566f863da643d07",
  usdPrice: 74879.19,
  balance: 0.085,
  change24h: -1.49,
  verified: true,
};

export const TOKEN_WBTC: Token = {
  symbol: "WBTC",
  name: "Wrapped BTC (Portal)",
  decimals: 8,
  mint: "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh",
  icon: "https://assets.labsapis.com/tokens/wbtc.78b36c647d88.svg",
  usdPrice: 74675.31,
  balance: 0.12,
  change24h: -1.66,
  verified: true,
};

export const TOKEN_ZEC: Token = {
  symbol: "ZEC",
  name: "Zcash",
  decimals: 8,
  mint: "A7bdiYdS5GjqGFtxf17ppRHtDKPkkRqbKtR27dxvQXaS",
  icon: "https://coin-images.coingecko.com/coins/images/70472/small/zcash.png?1762156993",
  usdPrice: 1220.42,
  balance: 2.1,
  change24h: -3.79,
  verified: true,
};

export const TOKEN_PUMP: Token = {
  symbol: "PUMP",
  name: "Pump",
  decimals: 6,
  mint: "pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn",
  icon: "https://gateway.titan.exchange/token-image/rehost/6759d2a647c665aac8de942fd7319ad7",
  usdPrice: 0.0037,
  balance: 125000.0,
  change24h: 0.23,
  verified: true,
};

export const TOKEN_NVDA: Token = {
  symbol: "NVDA",
  name: "Nvidia - Backpack Securities",
  decimals: 6,
  mint: "NVDAVuiB7hwd3m5Wa1JuHNovPaPG6BH1QNztbKFxNjv",
  icon: "https://backpack.exchange/api/stock-logo/NVDA",
  usdPrice: 177.64,
  balance: 0,
  change24h: -5.87,
  marketCap: 780532,
  verified: true,
};

export const TOKEN_ETH: Token = {
  symbol: "ETH",
  name: "Ether (Portal)",
  decimals: 8,
  mint: "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs",
  icon: "https://assets.labsapis.com/tokens/eth.27806287531b.svg",
  usdPrice: 2121.19,
  balance: 1.45,
  change24h: -5.15,
  verified: true,
};

export const TOKEN_HYPE: Token = {
  symbol: "HYPE",
  name: "HYPE",
  decimals: 9,
  mint: "98sMhvDwXj1RQi5c5Mndm3vPe9cBqPrbLaufMXFNMh5g",
  icon: "https://assets.labsapis.com/tokens/hype.571f1e7ae589.svg",
  usdPrice: 73.78,
  balance: 45.0,
  change24h: -4.9,
  verified: true,
};

export const TOKEN_STONK: Token = {
  symbol: "STONK",
  name: "STONK",
  decimals: 6,
  mint: "demo-STONK",
  icon: "https://gateway.titan.exchange/token-image/stonks/64b781094c0a0e86863b593723b91277",
  usdPrice: 0.0555,
  balance: 0,
  change24h: -12.1,
  verified: true,
  demoMint: true,
};

export const TOKEN_SPCX: Token = {
  symbol: "SPCX",
  name: "SpaceX - Backpack Securities",
  decimals: 6,
  mint: "SPCXxcqXj6e5dJDVNovHN8744zkbhM2bYudU45BimGb",
  icon: "https://s3-symbol-logo.tradingview.com/spacex.svg",
  usdPrice: 137.48,
  balance: 0,
  change24h: 2.71,
  marketCap: 13583229,
  verified: true,
};

export const TOKEN_TRUMP: Token = {
  symbol: "TRUMP",
  name: "OFFICIAL TRUMP",
  decimals: 6,
  mint: "6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN",
  icon: "https://arweave.net/VQrPjACwnQRmxdKBTqNwPiyo65x7LAT773t8Kd7YBzw",
  usdPrice: 1.1349,
  balance: 500.0,
  change24h: -1.88,
  verified: true,
};

export const TOKEN_ANSEM: Token = {
  symbol: "ANSEM",
  name: "ANSEM",
  decimals: 6,
  mint: "demo-ANSEM",
  icon: "https://www.blackbullsol.com/images/icon-ansem.png",
  usdPrice: 0.0535,
  balance: 0,
  change24h: 25.65,
  verified: true,
  demoMint: true,
};

export const TOKEN_TTWO: Token = {
  symbol: "TTWO",
  name: "Take-Two Interactive Software - Backpack Securities",
  decimals: 6,
  mint: "TTWofwAge91oFhZs7kpQdyrVRkmevgM88xijGvQFbKo",
  icon: "https://backpack.exchange/api/stock-logo/TTWO",
  usdPrice: 217.03,
  balance: 0,
  change24h: 0.12,
  marketCap: 3335336,
  verified: true,
};

export const TOKEN_SPYX: Token = {
  symbol: "SPYx",
  name: "SP500 xStock",
  decimals: 8,
  mint: "demo-SPYx",
  icon: "https://xstocks-metadata.backed.fi/logos/tokens/SPYx.png",
  usdPrice: 742.02,
  balance: 0,
  change24h: 0.89,
  verified: true,
  demoMint: true,
};

export const TOKEN_JLP: Token = {
  symbol: "JLP",
  name: "Jupiter Perps LP",
  decimals: 6,
  mint: "demo-JLP",
  icon: "https://static.jup.ag/jlp/icon.png",
  usdPrice: 4.1179,
  balance: 0,
  change24h: -2.09,
  verified: true,
  demoMint: true,
};

export const TOKEN_COINX: Token = {
  symbol: "COINx",
  name: "Coinbase xStock",
  decimals: 8,
  mint: "demo-COINx",
  icon: "https://xstocks-metadata.backed.fi/logos/tokens/COINx.png",
  usdPrice: 133.21,
  balance: 0,
  change24h: -1.13,
  verified: true,
  demoMint: true,
};

export const TOKEN_FLOAT: Token = {
  symbol: "FLOAT",
  name: "FLOAT",
  decimals: 6,
  mint: "demo-FLOAT",
  icon: "https://float.mypinata.cloud/ipfs/bafybeia4zlazqj7yvf3u2yvm3prs4di67m4hjtm4ytms4vgzseu6sldbma",
  usdPrice: 0.0122,
  balance: 0,
  change24h: -6.52,
  verified: true,
  demoMint: true,
};

export const TOKEN_JITOSOL: Token = {
  symbol: "JitoSOL",
  name: "Jito Staked SOL",
  decimals: 9,
  mint: "demo-JitoSOL",
  icon: "https://storage.googleapis.com/token-metadata/JitoSOL-256.png",
  usdPrice: 113.35,
  balance: 0,
  change24h: -3.22,
  verified: true,
  demoMint: true,
};

export const TOKEN_CARDS: Token = {
  symbol: "CARDS",
  name: "Collector Crypt",
  decimals: 6,
  mint: "demo-CARDS",
  icon: "https://dtuun44arxijmo4xqgzhiiciv6fwyagkk2gt3iaub7mvzcfgktaa.mainnet-1.datasprite-cdn.com/2wrjAk4pYAACF3siDHAxt7yJY7kHgt57TZAkbgecKHMR/",
  usdPrice: 0.2097,
  balance: 0,
  change24h: -5.7,
  verified: true,
  demoMint: true,
};

export const TOKEN_JUP: Token = {
  symbol: "JUP",
  name: "Jupiter",
  decimals: 6,
  mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  icon: "https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN/logo.png",
  usdPrice: 1.08,
  balance: 3450.0,
  verified: true,
};

export const TOKEN_BONK: Token = {
  symbol: "BONK",
  name: "Bonk",
  decimals: 5,
  mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  icon: "https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263/logo.png",
  usdPrice: 0.0000224,
  balance: 45000000.0,
  verified: true,
};

/** Keyed by display symbol (case as shown on Titan, e.g. "cbBTC", "NVDAx"). */
export const TITAN_TOKENS: Record<string, Token> = {
  SOL: TOKEN_SOL,
  USDC: TOKEN_USDC,
  USDT: TOKEN_USDT,
  NVDAx: TOKEN_NVDAX,
  cbBTC: TOKEN_CBBTC,
  WBTC: TOKEN_WBTC,
  ZEC: TOKEN_ZEC,
  PUMP: TOKEN_PUMP,
  NVDA: TOKEN_NVDA,
  ETH: TOKEN_ETH,
  HYPE: TOKEN_HYPE,
  STONK: TOKEN_STONK,
  SPCX: TOKEN_SPCX,
  TRUMP: TOKEN_TRUMP,
  ANSEM: TOKEN_ANSEM,
  TTWO: TOKEN_TTWO,
  SPYx: TOKEN_SPYX,
  JLP: TOKEN_JLP,
  COINx: TOKEN_COINX,
  FLOAT: TOKEN_FLOAT,
  JitoSOL: TOKEN_JITOSOL,
  CARDS: TOKEN_CARDS,
  JUP: TOKEN_JUP,
  BONK: TOKEN_BONK,
};

/** The live ticker's "popular tokens" order (captured 2026-11-09). */
export const TITAN_TICKER_SYMBOLS: readonly string[] = [
  "SOL", "NVDAx", "cbBTC", "WBTC", "ZEC", "PUMP", "NVDA", "ETH", "HYPE", "STONK",
  "SPCX", "TRUMP", "ANSEM", "TTWO", "SPYx", "JLP", "COINx", "FLOAT", "JitoSOL", "CARDS",
];

export const DEFAULT_INPUT_TOKEN: Token = TOKEN_USDC;
export const DEFAULT_OUTPUT_TOKEN: Token = TOKEN_SOL;

/** Looks a token up by symbol; exact key first, then case-insensitive (so "CBBTC" finds "cbBTC"). */
export function findToken(symbol: string): Token | undefined {
  if (TITAN_TOKENS[symbol]) return TITAN_TOKENS[symbol];
  const wanted = symbol.toUpperCase();
  return Object.values(TITAN_TOKENS).find((t) => t.symbol.toUpperCase() === wanted);
}

export function getToken(symbol: string): Token {
  const t = findToken(symbol);
  if (!t) throw new Error(`Unknown token: ${symbol}`);
  return t;
}

export function formatTokenAmount(amount: number, decimals = 4): string {
  if (isNaN(amount) || amount === 0) return "0";
  if (amount < 0.0001) return "<0.0001";
  return amount.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatUsd(amount: number): string {
  return amount.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Ticker-style price: 2 decimals at $10 and above, 4 below (matches the live ticker, e.g. $86.54, $1.1349, $0.0037). */
export function formatTickerPrice(usd: number): string {
  const digits = usd >= 10 ? 2 : 4;
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** Signed percent with 2 decimals, e.g. "+0.23%" / "-3.21%". */
export function formatChangePct(pct: number): string {
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
}

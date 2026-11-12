import type { Token } from "@/lib/products/titan/types";
import { TITAN_TOKENS } from "@/lib/products/titan/tokens";

/*
 * Picker metadata derived from the hardcoded token list. TITAN_TOKENS is read on every
 * call (never copied), so tokens another module adds show up automatically.
 */

export type TokenCategory = "Trending" | "DART" | "Backpack" | "Equities" | "ETFs" | "Commodities" | "RWAs" | "Other";

export const MORE_CATEGORIES: TokenCategory[] = ["Equities", "ETFs", "Commodities", "RWAs", "Other"];

/** Tokens eligible for DART on-chain re-splitting in this simulation. */
const DART_SYMBOLS = new Set(["SOL", "USDC", "USDT", "cbBTC", "WBTC", "ETH", "JitoSOL", "JUP", "JLP", "BONK", "PUMP", "HYPE"]);
/** Tokens listed on Backpack in this simulation. */
const BACKPACK_SYMBOLS = new Set(["SOL", "USDC", "USDT", "JUP", "BONK", "WBTC", "ETH", "PUMP", "JitoSOL"]);
const ETF_SYMBOLS = new Set(["SPYx", "QQQx", "GLDx", "TQQQx"]);
const COMMODITY_SYMBOLS = new Set(["GLDx", "XAUt", "PAXG", "OIL"]);
const RWA_SYMBOLS = new Set(["ONDO", "USDY", "PRCL", "SPCX", "STONK"]);
/** A known equity ticker (NVDA, TTWO…) or an xStock (NVDAx, COINx…). */
const EQUITY_SYMBOLS = new Set(["NVDA", "TTWO", "AAPL", "TSLA", "MSTR", "COIN", "AMZN", "GOOGL", "META"]);

export function allTokens(): Token[] {
  return Object.values(TITAN_TOKENS);
}

export function isVerified(t: Token): boolean {
  return t.verified ?? true;
}

export function isDart(t: Token): boolean {
  return DART_SYMBOLS.has(t.symbol);
}

export function tokenCategories(t: Token): TokenCategory[] {
  const cats: TokenCategory[] = ["Trending"];
  if (isDart(t)) cats.push("DART");
  if (BACKPACK_SYMBOLS.has(t.symbol)) cats.push("Backpack");
  if (ETF_SYMBOLS.has(t.symbol)) cats.push("ETFs");
  else if (EQUITY_SYMBOLS.has(t.symbol) || /^[A-Z]{2,5}x$/.test(t.symbol)) cats.push("Equities");
  if (COMMODITY_SYMBOLS.has(t.symbol)) cats.push("Commodities");
  if (RWA_SYMBOLS.has(t.symbol)) cats.push("RWAs");
  if (cats.length === 1 || (cats.length === 2 && cats[1] === "DART")) cats.push("Other");
  return cats;
}

export function shortAddress(mint: string): string {
  if (mint.length <= 10) return mint;
  return `${mint.slice(0, 4)}...${mint.slice(-4)}`;
}

/** Finds a hardcoded token by its exact mint (Paste CA, URL pair). */
export function findTokenByMint(mint: string): Token | undefined {
  const m = mint.trim();
  if (!m) return undefined;
  return allTokens().find((t) => t.mint === m);
}

/**
 * Parses the live URL format `?<inputMint>-<outputMint>`. Placeholder mints can contain
 * "-" themselves (e.g. "demo-NVDAx"), so we match known mints as prefixes instead of
 * splitting on the first dash.
 */
export function parsePairQuery(raw: string): { input: Token; output: Token } | null {
  const q = decodeURIComponent(raw.replace(/^\?/, "")).split("&")[0]!.replace(/=$/, "");
  if (!q) return null;
  for (const input of allTokens()) {
    if (!q.startsWith(`${input.mint}-`)) continue;
    const output = findTokenByMint(q.slice(input.mint.length + 1));
    if (output && output.mint !== input.mint) return { input, output };
  }
  return null;
}

/** Hardcoded market stats for the right-side panel (no fetching). */
export function marketStats(t: Token) {
  const seed = t.symbol.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const marketCap = t.marketCap ?? t.usdPrice * (1_000_000 + (seed % 97) * 3_100_000);
  return {
    marketCap,
    fdv: marketCap * (1.04 + (seed % 9) / 100),
    volume: marketCap * (0.02 + (seed % 7) / 100),
    change24h: t.change24h ?? 0,
  };
}

export function formatCompactUsd(n: number): string {
  if (!isFinite(n)) return "-";
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}K`;
  return `$${n.toFixed(2)}`;
}

/** Plain-number formatting for amounts: no exponent, up to `max` decimals, trailing zeros dropped. */
export function formatAmount(n: number, max = 6): string {
  if (!isFinite(n) || n === 0) return "0";
  const decimals = n >= 1000 ? 2 : n >= 1 ? Math.min(max, 4) : max;
  return n.toLocaleString("en-US", { maximumFractionDigits: decimals, useGrouping: false });
}

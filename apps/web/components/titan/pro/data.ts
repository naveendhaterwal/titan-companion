/*
 * Pure, hardcoded data for the Pro terminal (D-011: nothing here is fetched).
 *
 * Markets are derived from TITAN_TOKENS at call time, so tokens another module adds to
 * tokens.ts show up in the explorer automatically. Per-token market facts that tokens.ts
 * does not carry (volume, FDV, holders, categories, badges) live in MARKET_META, a snapshot
 * of the live /pro page on 2026-11-09; tokens without an entry get derived fallbacks.
 *
 * Candles are generated from a seeded PRNG keyed by symbol + timeframe and anchored to a
 * fixed snapshot time, so server and client render identical series (no hydration drift)
 * and switching timeframe always shows the same history for the same token.
 */
import { TITAN_TICKER_SYMBOLS, TITAN_TOKENS } from "@/lib/products/titan/tokens";
import type { Token } from "@/lib/products/titan/types";

export type ProCategory = "Trending" | "Stocks" | "Memes" | "DART";
export const PRO_CATEGORIES: ProCategory[] = ["Trending", "Stocks", "Memes", "DART"];
export type MemeSubFilter = "Stonk" | "Pump";
export type TokenBadge = "xstock" | "securities" | "pump" | "stonk";

export interface ProMarket {
  token: Token;
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  marketCap: number;
  volume24h: number;
  fdv: number;
  liquidity: number;
  holders: number;
  circulating: number;
  totalSupply: number;
  categories: ProCategory[];
  dart: boolean;
  badges: TokenBadge[];
  /** Small ticker pill next to the symbol (e.g. STONK tracks "SPYX"). */
  tag?: string;
  memeSub?: MemeSubFilter;
  website?: string;
}

interface MarketMeta {
  mc?: number;
  vol?: number;
  fdv?: number;
  liq?: number;
  holders?: number;
  circ?: number;
  total?: number;
  cats?: ProCategory[];
  dart?: boolean;
  badges?: TokenBadge[];
  tag?: string;
  memeSub?: MemeSubFilter;
}

const B = 1e9;
const M = 1e6;
const K = 1e3;

/** Snapshot of the live list (MC column, header stats) on 2026-11-09. */
const MARKET_META: Record<string, MarketMeta> = {
  SOL: { mc: 51.04 * B, vol: 2.32 * B, fdv: 54.86 * B, liq: 5.12 * B, holders: 8_966_394, circ: 590.34 * M, total: 635.31 * M, dart: true },
  NVDAx: { mc: 36.43 * M, vol: 4.12 * M, cats: ["Stocks"], badges: ["xstock"] },
  cbBTC: { mc: 222.7 * M, vol: 61.2 * M, dart: true },
  WBTC: { mc: 178.34 * M, vol: 18.4 * M },
  ZEC: { mc: 130.7 * M, vol: 22.8 * M, dart: true },
  PUMP: { mc: 1.5 * B, vol: 141 * M, cats: ["Memes"], dart: true },
  NVDA: { mc: 782.74 * K, vol: 96 * K, cats: ["Stocks"], badges: ["securities"] },
  ETH: { mc: 90.5 * M, vol: 12.6 * M, dart: true },
  HYPE: { mc: 48.09 * M, vol: 6.3 * M, dart: true },
  STONK: { mc: 40.58 * M, vol: 9.1 * M, cats: ["Memes"], badges: ["stonk"], tag: "SPYX", memeSub: "Stonk" },
  SPCX: { mc: 13.65 * M, vol: 1.9 * M, cats: ["Stocks"], dart: true, badges: ["securities"] },
  TRUMP: { mc: 321.54 * M, vol: 38.7 * M, cats: ["Memes"], dart: true },
  ANSEM: { mc: 22.5 * M, vol: 7.4 * M, cats: ["Memes"], badges: ["pump"], memeSub: "Pump" },
  TTWO: { mc: 3.34 * M, vol: 210 * K, cats: ["Stocks"], badges: ["securities"] },
  SPYx: { mc: 118.2 * M, vol: 9.6 * M, cats: ["Stocks"], badges: ["xstock"] },
  JLP: { mc: 1.21 * B, vol: 24.3 * M, dart: true },
  COINx: { mc: 21.7 * M, vol: 2.2 * M, cats: ["Stocks"], badges: ["xstock"] },
  FLOAT: { mc: 10.23 * M, vol: 1.4 * M, cats: ["Memes"], badges: ["pump"], memeSub: "Pump" },
  JitoSOL: { mc: 1.62 * B, vol: 31.5 * M, dart: true },
  CARDS: { mc: 41.9 * M, vol: 3.8 * M, cats: ["Memes"] },
  JUP: { mc: 3.24 * B, vol: 88 * M, dart: true },
  BONK: { mc: 1.84 * B, vol: 64 * M, cats: ["Memes"], badges: ["pump"], memeSub: "Pump" },
};

/** Quote assets are what you pay with, not markets to chart. */
const QUOTE_SYMBOLS = new Set(["USDC", "USDT"]);

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: tiny deterministic PRNG, good enough for chart noise. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isStockName(name: string): boolean {
  return /xStock|Securities/i.test(name);
}

export function buildMarket(token: Token): ProMarket {
  const meta = MARKET_META[token.symbol] ?? {};
  const rand = seededRandom(hashString(token.symbol));
  const mc = meta.mc ?? token.marketCap ?? Math.round(token.usdPrice * (2 + rand() * 40) * M);
  const fdv = meta.fdv ?? mc * (1 + rand() * 0.15);
  const circ = meta.circ ?? mc / Math.max(token.usdPrice, 1e-12);
  const extraCats = meta.cats ?? (isStockName(token.name) ? (["Stocks"] as ProCategory[]) : []);
  const dart = meta.dart ?? false;
  const categories: ProCategory[] = ["Trending", ...extraCats];
  if (dart) categories.push("DART");
  return {
    token,
    symbol: token.symbol,
    name: token.name,
    price: token.usdPrice,
    change24h: token.change24h ?? 0,
    marketCap: mc,
    volume24h: meta.vol ?? mc * (0.03 + rand() * 0.08),
    fdv,
    liquidity: meta.liq ?? mc * (0.04 + rand() * 0.06),
    holders: meta.holders ?? Math.round(8_000 + rand() * 400_000),
    circulating: circ,
    totalSupply: meta.total ?? circ * (fdv / mc),
    categories,
    dart,
    badges: meta.badges ?? (isStockName(token.name) ? (/xStock/i.test(token.name) ? ["xstock"] : ["securities"]) : []),
    tag: meta.tag,
    memeSub: meta.memeSub,
  };
}

/** All chartable markets, live ticker order first, then any other token in tokens.ts. */
export function getProMarkets(): ProMarket[] {
  const all = Object.values(TITAN_TOKENS).filter((t) => !QUOTE_SYMBOLS.has(t.symbol));
  const rank = (sym: string) => {
    const i = TITAN_TICKER_SYMBOLS.indexOf(sym);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return all
    .map((t, i) => ({ t, i }))
    .sort((a, b) => rank(a.t.symbol) - rank(b.t.symbol) || a.i - b.i)
    .map(({ t }) => buildMarket(t));
}

export type SortKey = "volume" | "marketCap" | "change";

export function sortMarkets(list: ProMarket[], key: SortKey | "default"): ProMarket[] {
  if (key === "default") return list;
  const v = (m: ProMarket) => (key === "volume" ? m.volume24h : key === "marketCap" ? m.marketCap : m.change24h);
  return [...list].sort((a, b) => v(b) - v(a));
}

export function matchesSearch(m: ProMarket, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return m.symbol.toLowerCase().includes(s) || m.name.toLowerCase().includes(s) || m.token.mint.toLowerCase().startsWith(s);
}

/* ------------------------------------------------------------------ formatting */

/** Price like the live list: 5 significant digits, never fewer than 2 decimals ($86.365, $74,791.20, $0.0036925). */
export function formatProPrice(usd: number): string {
  if (!isFinite(usd) || usd === 0) return "$0.00";
  const abs = Math.abs(usd);
  let decimals: number;
  if (abs >= 1) decimals = Math.max(2, 5 - Math.floor(Math.log10(abs)) - 1);
  else decimals = Math.min(10, 5 - Math.floor(Math.log10(abs)) - 1);
  return `$${usd.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

/** Compact USD like "$51.04B", "$1.5B", "$782.74K" (trailing zeros trimmed, as on live). */
export function formatCompactUsd(usd: number): string {
  const abs = Math.abs(usd);
  const units: [number, string][] = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]];
  for (const [d, u] of units) {
    if (abs >= d) return `$${trimZeros((usd / d).toFixed(2))}${u}`;
  }
  return `$${usd.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function formatCompactNumber(n: number): string {
  const abs = Math.abs(n);
  const units: [number, string][] = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]];
  for (const [d, u] of units) {
    if (abs >= d) return `${trimZeros((n / d).toFixed(2))}${u}`;
  }
  return trimZeros(n.toFixed(2));
}

function trimZeros(s: string): string {
  return s.includes(".") ? s.replace(/\.?0+$/, "") : s;
}

export function formatPct(pct: number): string {
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
}

/** Absolute 24h move implied by the % change: price - price / (1 + pct). */
export function changeAbs(price: number, pct: number): number {
  return price - price / (1 + pct / 100);
}

export function shortMint(mint: string): string {
  if (mint.startsWith("demo-")) return mint;
  return mint.length > 10 ? `${mint.slice(0, 4)}...${mint.slice(-4)}` : mint;
}

export function formatAmount(n: number, maxDecimals = 6): string {
  if (!isFinite(n) || n === 0) return "0";
  const abs = Math.abs(n);
  const d = abs >= 1000 ? 2 : abs >= 1 ? 4 : maxDecimals;
  return trimZeros(n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: d }).replace(/,/g, ","));
}

/* ------------------------------------------------------------------ candles */

export type Timeframe = "1m" | "5m" | "15m" | "1h" | "4h" | "1D";
export const PRIMARY_TIMEFRAMES: Timeframe[] = ["1m", "5m", "15m", "1h"];
export const MORE_TIMEFRAMES: Timeframe[] = ["4h", "1D"];
export const TIMEFRAME_MINUTES: Record<Timeframe, number> = { "1m": 1, "5m": 5, "15m": 15, "1h": 60, "4h": 240, "1D": 1440 };

/** Fixed "now" for the hardcoded series: 2026-11-09 13:20 UTC. */
export const SNAPSHOT_END_MS = Date.UTC(2026, 10, 9, 13, 20, 0);

export interface Candle {
  time: number; // ms, candle open
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function dailyVol(m: ProMarket): number {
  if (m.categories.includes("Stocks")) return 0.018;
  if (m.categories.includes("Memes")) return 0.09;
  if (/BTC/.test(m.symbol)) return 0.025;
  return 0.045;
}

/**
 * Deterministic random walk generated backwards from the current price, so the last close
 * always equals the price shown in the header and list.
 */
export function generateCandles(m: ProMarket, tf: Timeframe, count = 140): Candle[] {
  const rand = seededRandom(hashString(`${m.symbol}|${tf}`));
  const minutes = TIMEFRAME_MINUTES[tf];
  const sigma = dailyVol(m) * Math.sqrt(minutes / 1440);
  const stepMs = minutes * 60_000;
  const end = Math.floor(SNAPSHOT_END_MS / stepMs) * stepMs;
  // Box-Muller normal from the seeded uniform source.
  const normal = () => {
    const u = Math.max(rand(), 1e-9);
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const closes: number[] = new Array(count);
  closes[count - 1] = m.price;
  // A gentle drift so the window's overall direction agrees with the 24h change sign.
  const drift = (m.change24h / 100) * (minutes / 1440) * 0.6;
  for (let i = count - 1; i > 0; i--) {
    const r = drift + sigma * normal();
    closes[i - 1] = closes[i]! / (1 + r);
  }
  const candles: Candle[] = [];
  for (let i = 0; i < count; i++) {
    const close = closes[i]!;
    const open = i === 0 ? close * (1 + sigma * normal() * 0.5) : closes[i - 1]!;
    const wickUp = Math.abs(normal()) * sigma * 0.45;
    const wickDn = Math.abs(normal()) * sigma * 0.45;
    candles.push({
      time: end - (count - 1 - i) * stepMs,
      open,
      close,
      high: Math.max(open, close) * (1 + wickUp),
      low: Math.min(open, close) * (1 - wickDn),
      volume: (m.volume24h / (1440 / minutes)) * (0.4 + rand() * 1.2),
    });
  }
  return candles;
}

/* ------------------------------------------------------------------ indicators */

export type IndicatorId = "ma" | "ema" | "vwap";
export const INDICATORS: { id: IndicatorId; label: string; detail: string; color: string }[] = [
  { id: "ma", label: "MA 20", detail: "Simple moving average of the last 20 closes", color: "#f2d363" },
  { id: "ema", label: "EMA 50", detail: "Exponential moving average, 50 periods", color: "#7aa2ff" },
  { id: "vwap", label: "VWAP", detail: "Volume-weighted average price for the window", color: "#c084fc" },
];

export function sma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i]!;
    if (i >= period) sum -= values[i - period]!;
    out.push(i >= period - 1 ? sum / period : null);
  }
  return out;
}

export function ema(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  const k = 2 / (period + 1);
  let prev: number | null = null;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      out.push(null);
      continue;
    }
    if (prev === null) {
      let s = 0;
      for (let j = i - period + 1; j <= i; j++) s += values[j]!;
      prev = s / period;
    } else {
      prev = values[i]! * k + prev * (1 - k);
    }
    out.push(prev);
  }
  return out;
}

export function vwap(candles: Candle[]): number[] {
  let pv = 0;
  let v = 0;
  return candles.map((c) => {
    const typical = (c.high + c.low + c.close) / 3;
    pv += typical * c.volume;
    v += c.volume;
    return v === 0 ? typical : pv / v;
  });
}

export function indicatorSeries(id: IndicatorId, candles: Candle[]): (number | null)[] {
  const closes = candles.map((c) => c.close);
  if (id === "ma") return sma(closes, 20);
  if (id === "ema") return ema(closes, 50);
  return vwap(candles);
}

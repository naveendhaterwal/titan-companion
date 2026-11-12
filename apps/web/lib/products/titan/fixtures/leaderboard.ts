/**
 * Simulated Titan leaderboard. Every trader name and wallet address here is generated from a fixed
 * seed (no real users): the same 100 rows come back on every render, server or client, so the page
 * never hydrates differently and tests can pin the shape.
 *
 * Columns per metric mirror titan.exchange/leaderboard (captured 1440px): Spot and Limit show
 * "Volume", Edge shows Outperformance / Fee Savings / Trading Edge, DCA and Conditional show a
 * volume plus an order count.
 */

export type LeaderboardMetric = "spot" | "limit" | "edge" | "dca" | "conditional";

export interface LeaderboardColumn {
  key: string;
  label: string;
  format: "usd" | "count";
}

export interface LeaderboardMetricDef {
  id: LeaderboardMetric;
  label: string;
  /** Rows are ranked by this column, descending. */
  sortKey: string;
  columns: LeaderboardColumn[];
}

export interface LeaderboardRow {
  rank: number;
  /** Username if the trader set one, otherwise null (the table then shows the short address). */
  username: string | null;
  address: string;
  vip: boolean;
  values: Record<string, number>;
}

export const LEADERBOARD_SIZE = 100;
export const LEADERBOARD_PER_PAGE = 10;

/** The simulated wallet the header's "Connect Wallet" produces (see lib/products/titan/state.ts). */
export const SIMULATED_WALLET_ADDRESS = "So11111111111111111111111111111111111111112";

export const LEADERBOARD_METRICS: LeaderboardMetricDef[] = [
  { id: "spot", label: "Spot volume", sortKey: "volume", columns: [{ key: "volume", label: "Volume", format: "usd" }] },
  { id: "limit", label: "Limit order volume", sortKey: "volume", columns: [{ key: "volume", label: "Volume", format: "usd" }] },
  {
    id: "edge",
    label: "Edge",
    sortKey: "edge",
    columns: [
      { key: "outperformance", label: "Outperformance", format: "usd" },
      { key: "feeSavings", label: "Fee Savings", format: "usd" },
      { key: "edge", label: "Trading Edge", format: "usd" },
    ],
  },
  {
    id: "dca",
    label: "DCA volume",
    sortKey: "volume",
    columns: [
      { key: "volume", label: "DCA Volume", format: "usd" },
      { key: "orders", label: "DCA Orders", format: "count" },
    ],
  },
  {
    id: "conditional",
    label: "Conditional volume",
    sortKey: "volume",
    columns: [
      { key: "volume", label: "Conditional Volume", format: "usd" },
      { key: "orders", label: "Conditional Orders", format: "count" },
    ],
  },
];

/** Per-metric generator knobs: top value, how fast values fall off, VIP share, where the simulated wallet sits. */
const PROFILE: Record<LeaderboardMetric, { seed: number; top: number; decay: number; vip: number; youAt: number }> = {
  spot: { seed: 11, top: 640_000_000, decay: 0.95, vip: 0.75, youAt: 42 },
  limit: { seed: 23, top: 24_000_000, decay: 1.05, vip: 0.45, youAt: 8 },
  edge: { seed: 37, top: 1_900_000, decay: 1.1, vip: 0.6, youAt: 25 },
  dca: { seed: 41, top: 1_800_000, decay: 1.0, vip: 0.35, youAt: 63 },
  conditional: { seed: 53, top: 68_000, decay: 0.7, vip: 0.2, youAt: 17 },
};

/** mulberry32: tiny deterministic PRNG, so fixtures are stable across runs and environments. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const WORDS = [
  "moss", "quill", "ember", "tidal", "nimbus", "copper", "vexa", "orbit", "fjord", "zephyr", "kestrel", "lumen",
  "basalt", "drift", "pylon", "sable", "quartz", "harbor", "cinder", "marlo", "tundra", "glint", "rook", "saffron",
];

function makeAddress(r: () => number) {
  let s = "";
  for (let i = 0; i < 44; i++) s += BASE58[Math.floor(r() * BASE58.length)];
  return s;
}

function makeUsername(r: () => number) {
  const w = () => WORDS[Math.floor(r() * WORDS.length)]!;
  const style = Math.floor(r() * 4);
  if (style === 0) return `${w()}_${w()}`;
  if (style === 1) return `${w()}${Math.floor(r() * 90 + 10)}`;
  if (style === 2) return `0x${w()[0]!.toUpperCase()}${w().slice(1)}`;
  return `${w()}.${w().slice(0, 3)}`;
}

const cents = (n: number) => Math.round(n * 100) / 100;

const cache = new Map<LeaderboardMetric, LeaderboardRow[]>();

/** The full 100-row ranking for one metric, rank 1 first. */
export function leaderboardRows(metric: LeaderboardMetric): LeaderboardRow[] {
  const hit = cache.get(metric);
  if (hit) return hit;
  const p = PROFILE[metric];
  const def = LEADERBOARD_METRICS.find((m) => m.id === metric)!;
  const r = rng(p.seed);

  // Power-law values with jitter, then sorted so ranks are always descending.
  const keys = Array.from({ length: LEADERBOARD_SIZE }, (_, i) => cents(p.top * Math.pow(i + 1, -p.decay) * (0.8 + r() * 0.4)));
  keys.sort((a, b) => b - a);

  const rows: LeaderboardRow[] = keys.map((key, i) => {
    const rank = i + 1;
    const isYou = rank === p.youAt;
    const values: Record<string, number> = {};
    if (metric === "edge") {
      const share = 0.35 + r() * 0.4;
      const outperformance = cents(key * share);
      values.outperformance = outperformance;
      values.feeSavings = cents(key - outperformance);
      values.edge = key;
    } else {
      values[def.sortKey] = key;
      if (metric === "dca") values.orders = Math.max(1, Math.round((key / 380) * (0.6 + r() * 0.8)));
      if (metric === "conditional") values.orders = Math.max(1, Math.round((key / 9_000) * (0.6 + r() * 0.8)));
    }
    const named = r() < 0.55;
    const username = isYou ? null : named ? makeUsername(r) : null;
    const address = isYou ? SIMULATED_WALLET_ADDRESS : makeAddress(r);
    return { rank, username, address, vip: isYou ? false : r() < p.vip * (rank <= 20 ? 1.2 : 0.9), values };
  });
  cache.set(metric, rows);
  return rows;
}

export interface LeaderboardPage {
  rows: LeaderboardRow[];
  /** 1-based, as the live pager prints "1-10 of 100". */
  from: number;
  to: number;
  total: number;
  pages: number;
}

/** One page (0-based) of a metric's ranking; out-of-range pages are clamped. */
export function leaderboardPage(metric: LeaderboardMetric, page: number, perPage = LEADERBOARD_PER_PAGE): LeaderboardPage {
  const all = leaderboardRows(metric);
  const pages = Math.max(1, Math.ceil(all.length / perPage));
  const p = Math.min(Math.max(0, Math.floor(page)), pages - 1);
  const rows = all.slice(p * perPage, (p + 1) * perPage);
  return { rows, from: rows.length ? p * perPage + 1 : 0, to: p * perPage + rows.length, total: all.length, pages };
}

/** "3cmf...rdan" style, as the live table prints addresses. Already-short input is returned unchanged. */
export function shortAddress(address: string) {
  if (address.includes("...") || address.includes("…") || address.length <= 11) return address.replace("…", "...");
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

/** Same wallet? Compares short forms, because the simulated wallet state stores an already-shortened address. */
export function sameWallet(a: string, b: string) {
  return shortAddress(a) === shortAddress(b);
}

/** Rank (1-based) of a wallet in a metric, or null when it is not in the top 100. */
export function rankOf(metric: LeaderboardMetric, address: string): number | null {
  return leaderboardRows(metric).find((row) => sameWallet(row.address, address))?.rank ?? null;
}

export function formatLeaderboardValue(value: number, format: LeaderboardColumn["format"]) {
  return format === "count"
    ? value.toLocaleString("en-US")
    : value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

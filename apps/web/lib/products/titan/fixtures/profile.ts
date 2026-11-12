/**
 * Simulated profile data for the connected (fake) wallet. Stat names follow Titan's docs
 * (getting-started/analytics, usernames-and-referrals): outperformance + fee savings = trading edge,
 * plus volume, trade count, referrals and badges.
 */

/** Simulated 24h price change per symbol, in percent. Unknown symbols fall back to a stable hash. */
const CHANGE_24H: Record<string, number> = { SOL: 3.42, USDC: 0.01, USDT: -0.02, HYPE: -2.18, PUMP: 7.9, JUP: 1.36, BONK: -4.05, ETH: 1.12 };

export function change24h(symbol: string): number {
  if (symbol in CHANGE_24H) return CHANGE_24H[symbol]!;
  let h = 0;
  for (const c of symbol) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ((h % 1000) - 500) / 100; // -5.00% .. +4.99%
}

export const PROFILE_STATS = {
  totalVolumeUsd: 184_320.55,
  trades: 412,
  outperformanceUsd: 1_284.17,
  feeSavingsUsd: 655.42,
};

export const PROFILE_ACTIVITY = [
  { id: "a-1", type: "Limit order filled", detail: "Buy 2 SOL @ $91.20", when: "Yesterday", tx: "9fQk...2mLe" },
  { id: "a-2", type: "DCA order", detail: "Bought 25 USDC → JUP (4 of 10)", when: "2 days ago", tx: "Hc3V...wq8P" },
  { id: "a-3", type: "Swap", detail: "1,000 USDC → 10.71 SOL", when: "4 days ago", tx: "3tYb...Lk2Z" },
  { id: "a-4", type: "Conditional order", detail: "Take-profit HYPE @ $95.00 (placed)", when: "1 week ago", tx: "Pz7n...Ux4d" },
];

export const PROFILE_REFERRALS = [
  { name: "lumen_drift", joined: "3 weeks ago", volumeUsd: 22_410.0 },
  { name: "Cn4f...9aRt", joined: "1 month ago", volumeUsd: 8_902.35 },
  { name: "orbit77", joined: "2 months ago", volumeUsd: 41_005.8 },
];

export const PROFILE_BADGES = [
  { id: "early", label: "Early Titan", hint: "Traded in the first month" },
  { id: "edge", label: "Edge Hunter", hint: "Earned $1,000+ trading edge" },
  { id: "limit", label: "Limit Pro", hint: "Filled 25 limit orders" },
];

/** Usernames: 3-15 chars, lowercase letters, digits, underscore. */
export function validateUsername(raw: string): string | null {
  const v = raw.trim();
  if (v.length < 3) return "At least 3 characters.";
  if (v.length > 15) return "At most 15 characters.";
  if (!/^[a-z0-9_]+$/.test(v)) return "Use lowercase letters, numbers and _ only.";
  return null;
}

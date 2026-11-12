/**
 * Simulated Forge (token cleanup) data. Every Solana token account holds a rent deposit; closing an
 * empty/dust/spam account returns that deposit to the owner. Nothing here touches a chain: the page
 * removes rows locally and adds the rent to a simulated rewards tally.
 */

/** Rent-exempt deposit of one SPL token account (165 bytes), in SOL. */
export const TOKEN_ACCOUNT_RENT_SOL = 0.00203928;

export type CleanupKind = "dust" | "spam" | "empty";

export interface CleanupAccount {
  id: string;
  symbol: string;
  name: string;
  kind: CleanupKind;
  /** Token balance left in the account (burned on cleanup). */
  balance: number;
  /** USD value of that balance; 0 for spam with no market. */
  valueUsd: number;
  rentSol: number;
}

/** Dust leftovers use real token symbols (priced at call time); spam/empty ones are made-up names. */
const DUST: { symbol: string; balance: number }[] = [
  { symbol: "BONK", balance: 1_204.55 },
  { symbol: "JUP", balance: 0.0412 },
  { symbol: "PUMP", balance: 18.3 },
  { symbol: "USDT", balance: 0.0031 },
  { symbol: "TRUMP", balance: 0.00042 },
];

const SPAM_AND_EMPTY: Omit<CleanupAccount, "id" | "rentSol">[] = [
  { symbol: "CLAIM", name: "Claim-Your-Airdrop (spam)", kind: "spam", balance: 5_000, valueUsd: 0 },
  { symbol: "FREEJUP", name: "Free JUP Voucher (spam)", kind: "spam", balance: 1, valueUsd: 0 },
  { symbol: "WINSOL", name: "You Won SOL (spam)", kind: "spam", balance: 777, valueUsd: 0 },
  { symbol: "MOSSY", name: "Mossy Frog", kind: "empty", balance: 0, valueUsd: 0 },
  { symbol: "QUILL", name: "Quill Finance", kind: "empty", balance: 0, valueUsd: 0 },
  { symbol: "EMBR", name: "Ember Coin", kind: "empty", balance: 0, valueUsd: 0 },
];

export function cleanupAccounts(prices: Record<string, { name: string; usdPrice: number }>): CleanupAccount[] {
  const dust = DUST.filter((d) => prices[d.symbol]).map((d) => {
    const t = prices[d.symbol]!;
    return { id: `dust-${d.symbol}`, symbol: d.symbol, name: t.name, kind: "dust" as const, balance: d.balance, valueUsd: d.balance * t.usdPrice, rentSol: TOKEN_ACCOUNT_RENT_SOL };
  });
  const rest = SPAM_AND_EMPTY.map((a) => ({ ...a, id: `${a.kind}-${a.symbol}`, rentSol: TOKEN_ACCOUNT_RENT_SOL }));
  return [...dust, ...rest];
}

export function reclaimableSol(accounts: Pick<CleanupAccount, "rentSol">[]) {
  return accounts.reduce((sum, a) => sum + a.rentSol, 0);
}

/** Simulated history shown in the rewards tracker before the user cleans anything this session. */
export const FORGE_HISTORY = [
  { id: "f-3", when: "12 days ago", accounts: 9, sol: 9 * TOKEN_ACCOUNT_RENT_SOL },
  { id: "f-2", when: "1 month ago", accounts: 4, sol: 4 * TOKEN_ACCOUNT_RENT_SOL },
  { id: "f-1", when: "2 months ago", accounts: 14, sol: 14 * TOKEN_ACCOUNT_RENT_SOL },
];

/** Simulated Forge points: 100 per closed account. */
export const POINTS_PER_ACCOUNT = 100;

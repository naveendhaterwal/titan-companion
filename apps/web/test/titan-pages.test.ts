import { describe, expect, it } from "vitest";
import {
  LEADERBOARD_METRICS,
  LEADERBOARD_PER_PAGE,
  LEADERBOARD_SIZE,
  SIMULATED_WALLET_ADDRESS,
  leaderboardPage,
  leaderboardRows,
  rankOf,
  sameWallet,
  shortAddress,
} from "@/lib/products/titan/fixtures/leaderboard";
import { TOKEN_ACCOUNT_RENT_SOL, reclaimableSol } from "@/lib/products/titan/fixtures/forge";
import { validateUsername } from "@/lib/products/titan/fixtures/profile";

describe("simulated leaderboard", () => {
  it.each(LEADERBOARD_METRICS.map((m) => [m.id, m] as const))("%s has 100 ranked rows sorted descending", (_id, def) => {
    const rows = leaderboardRows(def.id);
    expect(rows).toHaveLength(LEADERBOARD_SIZE);
    expect(rows.map((r) => r.rank)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.values[def.sortKey]!).toBeLessThanOrEqual(rows[i - 1]!.values[def.sortKey]!);
    for (const row of rows) for (const c of def.columns) expect(Number.isFinite(row.values[c.key])).toBe(true);
    expect(new Set(rows.map((r) => shortAddress(r.address))).size).toBe(100);
  });

  it("is deterministic (same rows on server and client)", () => {
    expect(leaderboardRows("spot")[0]).toEqual(leaderboardRows("spot")[0]);
  });

  it("edge = outperformance + fee savings", () => {
    for (const r of leaderboardRows("edge")) expect(r.values.outperformance! + r.values.feeSavings!).toBeCloseTo(r.values.edge!, 1);
  });

  it("pages 10 at a time like the live pager and clamps out-of-range pages", () => {
    const first = leaderboardPage("spot", 0);
    expect([first.from, first.to, first.total, first.pages, first.rows.length]).toEqual([1, 10, 100, 10, LEADERBOARD_PER_PAGE]);
    const last = leaderboardPage("spot", 9);
    expect([last.from, last.to, last.rows[9]!.rank]).toEqual([91, 100, 100]);
    expect(leaderboardPage("spot", 42).from).toBe(91);
    expect(leaderboardPage("spot", -3).from).toBe(1);
  });

  it("finds the simulated wallet in both full and shortened forms", () => {
    expect(rankOf("spot", SIMULATED_WALLET_ADDRESS)).toBe(42);
    expect(rankOf("spot", "So11...1112")).toBe(42);
    expect(sameWallet("So11...1112", SIMULATED_WALLET_ADDRESS)).toBe(true);
    expect(rankOf("spot", "Nope1111111111111111111111111111111111111111")).toBeNull();
  });
});

describe("forge and profile fixtures", () => {
  it("sums rent per closed account", () => {
    expect(reclaimableSol([{ rentSol: TOKEN_ACCOUNT_RENT_SOL }, { rentSol: TOKEN_ACCOUNT_RENT_SOL }])).toBeCloseTo(0.00407856, 8);
  });
  it("validates usernames", () => {
    expect(validateUsername("ab")).not.toBeNull();
    expect(validateUsername("Bad Name")).not.toBeNull();
    expect(validateUsername("moss_trader")).toBeNull();
  });
});

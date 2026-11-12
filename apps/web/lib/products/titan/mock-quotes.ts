import type { DartMode, FeeMethod, Quote, RouteHop, Token } from "./types";
import { TITAN_TOKENS } from "./tokens";

/*
 * Deterministic quote calculation for the Titan Exchange simulation.
 * Nothing here is fetched: prices come from the hardcoded token list and the
 * route is a believable, deterministic split across hardcoded venues.
 */

/** Stablecoins: a stable/stable pair uses the "Stable/LST" slippage setting (docs: quickstart-1). */
const STABLE_SYMBOLS = new Set(["USDC", "USDT", "PYUSD", "USDS", "USDG", "USD1", "FDUSD", "DAI"]);
/** Liquid staking tokens: SOL/LST and LST/SOL pairs also use the "Stable/LST" setting. */
const LST_SYMBOLS = new Set(["JITOSOL", "MSOL", "BSOL", "JUPSOL", "INF", "BNSOL", "HSOL", "DSOL", "VSOL"]);

export function isStableToken(t: Pick<Token, "symbol">): boolean {
  return STABLE_SYMBOLS.has(t.symbol.toUpperCase());
}

function isLst(t: Pick<Token, "symbol">): boolean {
  return LST_SYMBOLS.has(t.symbol.toUpperCase());
}

/**
 * True when the pair falls in the "Stable/LST" slippage bucket: stablecoin-to-stablecoin,
 * or SOL/LST and LST/SOL. Everything else is a "Base Tokens" pair.
 */
export function isStableOrLstPair(a: Pick<Token, "symbol">, b: Pick<Token, "symbol">): boolean {
  if (isStableToken(a) && isStableToken(b)) return true;
  const solish = (t: Pick<Token, "symbol">) => t.symbol.toUpperCase() === "SOL" || isLst(t);
  return solish(a) && solish(b) && (isLst(a) || isLst(b));
}

/**
 * Prime Mode picks slippage automatically. Simulated rule: a floor per bucket, widened
 * as the trade's own price impact grows, capped at 3%.
 */
export function primeAutoSlippageBps(priceImpactPct: number, stableOrLst: boolean): number {
  if (stableOrLst) return Math.min(50, Math.max(5, Math.ceil(priceImpactPct * 100 * 1.5)));
  return Math.min(300, Math.max(30, Math.ceil(priceImpactPct * 100 * 2)));
}

/** Venues the simulated router can use. AMM Exclusion removes names from this list. */
export const TITAN_AMMS = [
  "Orca Whirlpool",
  "Raydium CLMM",
  "Meteora DLMM",
  "Phoenix",
  "SolFi",
  "HumidiFi",
  "Lifinity",
  "Raydium CPMM",
] as const;

export interface QuoteOptions {
  /** Venues the user excluded in settings (AMM Exclusion). */
  excludedAmms?: readonly string[];
  /** Broadcast fee method chosen in settings. */
  feeMethod?: FeeMethod;
  /** Priority fee (Priority Fees mode) or tip (MEV Protect mode), in SOL. */
  feeSol?: number;
}

const BASE_NETWORK_FEE_SOL = 0.000005;

export function generateTitanQuote(
  inputToken: Token,
  outputToken: Token,
  inAmountStr: string,
  slippageBps = 50,
  dartMode: DartMode = "auto",
  prime = true,
  opts: QuoteOptions = {},
): Quote | null {
  const parsedIn = parseFloat(inAmountStr);
  if (isNaN(parsedIn) || parsedIn <= 0) {
    return null;
  }
  if (!outputToken.usdPrice || !inputToken.usdPrice) return null;

  const rawRate = inputToken.usdPrice / outputToken.usdPrice;
  const inUsd = parsedIn * inputToken.usdPrice;

  // Price impact model: gentle for small trades, progressive for large notional.
  const impactPct = Math.min(15.0, Math.max(0.01, 0.01 + Math.pow(inUsd, 0.78) * 0.00006));

  const effectiveRate = rawRate * (1 - impactPct / 100);
  const outAmountNum = parsedIn * effectiveRate;

  const outDecimals = outputToken.decimals > 6 ? 6 : outputToken.decimals;
  const outAmountStr = outAmountNum.toFixed(outDecimals);

  // Minimum received after the slippage tolerance.
  const slippageFactor = 1 - slippageBps / 10000;
  const minReceivedStr = (outAmountNum * slippageFactor).toFixed(outDecimals);

  // Fees
  const titanFeePct = prime ? 0.0 : 0.05; // 0% in Prime
  const titanFeeUsd = (inUsd * titanFeePct) / 100;

  const isDartActive = dartMode !== "off";
  const dartFeePct = isDartActive ? 0.01 : 0.0; // up to 1 bps
  const dartFeeUsd = (inUsd * dartFeePct) / 100;

  const solUsd = TITAN_TOKENS.SOL?.usdPrice ?? 86.54;
  const feeMethod: FeeMethod = opts.feeMethod ?? "priority";
  const feeSol = opts.feeSol ?? (prime ? 0.0001 : 0.00005);
  const networkFeeSol = BASE_NETWORK_FEE_SOL + (feeMethod === "priority" ? feeSol : 0);
  const networkFeeUsd = networkFeeSol * solUsd;
  const mevTipSol = feeMethod === "mev" ? feeSol : 0;
  const mevTipUsd = mevTipSol * solUsd;

  // Route: deterministic split across the venues the user has not excluded.
  const excluded = new Set(opts.excludedAmms ?? []);
  const venues = TITAN_AMMS.filter((v) => !excluded.has(v));
  const usable = venues.length > 0 ? venues : [TITAN_AMMS[0]];
  const pairLabel = `${inputToken.symbol}-${outputToken.symbol}`;
  const seed = (inputToken.symbol + outputToken.symbol).split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const pick = (i: number) => usable[(seed + i) % usable.length]!;

  const hops: RouteHop[] = [];
  let summary: string;
  if (isDartActive && usable.length > 1) {
    const first = 55 + (seed % 20); // 55–74%
    hops.push({ venue: pick(0), percentage: first, pools: [`${pairLabel} 0.05%`] });
    hops.push({ venue: pick(1), percentage: 100 - first, pools: [`${pairLabel} Pool #${100 + (seed % 50)}`] });
    summary = `Argos Optimizer (2 DEXes, 2 Pools) + DART Real-Time Re-Split`;
  } else if (isDartActive) {
    hops.push({ venue: pick(0), percentage: 100, pools: [`${pairLabel} 0.05%`] });
    summary = `Argos Optimizer (1 DEX) + DART Real-Time Re-Split`;
  } else {
    hops.push({ venue: pick(0), percentage: 100, pools: [`${pairLabel} 0.05%`] });
    summary = `Direct Route (${pick(0)})`;
  }

  return {
    inputToken,
    outputToken,
    inAmount: inAmountStr,
    outAmount: outAmountStr,
    rate: effectiveRate,
    priceImpactPct: parseFloat(impactPct.toFixed(3)),
    minReceived: minReceivedStr,
    routeSummary: summary,
    routeHops: hops,
    isDartRoute: isDartActive,
    fees: {
      titanFeePct,
      titanFeeUsd,
      dartFeePct,
      dartFeeUsd,
      networkFeeSol,
      networkFeeUsd,
      mevTipSol,
      mevTipUsd,
    },
    provenance: "mock",
    simulated: true,
    updatedAt: Date.now(),
  };
}

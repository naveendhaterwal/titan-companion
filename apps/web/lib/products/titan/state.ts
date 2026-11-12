"use client";

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import type {
  DartMode,
  FeeMethod,
  LimitExpiry,
  LimitOrderState,
  LimitSide,
  PriorityTier,
  Quote,
  SlippageSettings,
  TitanAppState,
  Token,
} from "./types";
import { DEFAULT_INPUT_TOKEN, DEFAULT_OUTPUT_TOKEN, TOKEN_SOL, TOKEN_USDC, TITAN_TOKENS } from "./tokens";
import { generateTitanQuote, isStableOrLstPair, primeAutoSlippageBps } from "./mock-quotes";

/** Which spot order type an order came from (drives the open-orders list on the spot page). */
export type SpotOrderKind = "limit" | "dca" | "conditional" | "slice";

export interface PlacedOrder {
  id: string;
  pair: string;
  side: "buy" | "sell";
  price: string;
  amount: string;
  time: string;
  type: string;
  /** Spot order family; absent on the older seeded orders. */
  kind?: SpotOrderKind;
  /** Short human status, e.g. "Open", "2/5 slices", "Completed". */
  status?: string;
  /** One-line description of the order's parameters. */
  detail?: string;
  /** Simulated deposit taken from the wallet at creation; refunded when the order is cancelled. */
  deposit?: { symbol: string; amount: number };
  /** Slice Orders cannot be cancelled once confirmed (docs: special-order-types/order-types/slice). */
  cancellable?: boolean;
}

/** Auto picks a fee (capped by maxCapSol); Custom pays exactly customSol. Docs: quickstart-1. */
export interface TxFeeSetting {
  mode: "auto" | "custom";
  maxCapSol: number;
  customSol: number;
}

export interface TradeHistoryItem {
  id: string;
  inToken: string;
  outToken: string;
  inAmount: string;
  outAmount: string;
  time: string;
  txHash: string;
}

export interface ToastNotification {
  message: string;
  type: "success" | "info" | "error";
}

export interface TitanContextValue extends TitanAppState {
  setPage: (page: "swap" | "limit" | "learn") => void;
  setMode: (mode: "instant" | "limit" | "dca" | "slice") => void;
  setPrime: (prime: boolean) => void;
  setDart: (dart: DartMode) => void;
  setInputToken: (token: Token) => void;
  setOutputToken: (token: Token) => void;
  setAmount: (amount: string) => void;
  switchTokens: () => void;
  setSettingsOpen: (open: boolean) => void;
  setReviewModalOpen: (open: boolean) => void;
  setChartOpen: (open: boolean) => void;
  setBaseSlippageBps: (bps: number) => void;
  setStableSlippageBps: (bps: number) => void;
  setFeeMethod: (method: FeeMethod) => void;
  setPriorityTier: (tier: PriorityTier) => void;
  refreshQuote: () => void;
  // Wallet state & actions
  walletConnected: boolean;
  walletAddress: string;
  walletName: string;
  walletModalOpen: boolean;
  setWalletModalOpen: (open: boolean) => void;
  connectWallet: (name?: string) => void;
  disconnectWallet: () => void;
  // Limit order actions
  setLimitPair: (pair: string) => void;
  setLimitSide: (side: LimitSide) => void;
  setLimitPrice: (price: string) => void;
  setLimitQuantity: (quantity: string) => void;
  setLimitExpiry: (expiry: LimitExpiry) => void;
  // Interactive features
  toast: ToastNotification | null;
  showToast: (message: string, type?: "success" | "info" | "error") => void;
  watchlist: string[];
  toggleWatchlist: (symbol: string) => void;
  isWatchlisted: (symbol: string) => boolean;
  orders: PlacedOrder[];
  addOrder: (order: Omit<PlacedOrder, "id" | "time">) => string;
  cancelOrder: (id: string) => void;
  updateOrder: (id: string, patch: Partial<PlacedOrder>) => void;
  /** Adds (or with a negative delta, removes) a simulated wallet balance. */
  adjustBalance: (symbol: string, delta: number) => void;
  // Manual-mode settings beyond SlippageSettings
  txFees: Record<FeeMethod, TxFeeSetting>;
  setTxFee: (method: FeeMethod, patch: Partial<TxFeeSetting>) => void;
  excludedAmms: string[];
  toggleExcludedAmm: (amm: string) => void;
  /** The slippage the current quote uses: Prime's automatic value, or the manual bucket. */
  activeSlippageBps: number;
  slippageIsAuto: boolean;
  // Titan embedded wallet (simulated) for DCA / Conditional / Slice
  embeddedWallet: string | null;
  embeddedWalletCreating: boolean;
  createEmbeddedWallet: () => void;
  tradeHistory: TradeHistoryItem[];
  addTradeToHistory: (trade: { inToken: string; outToken: string; inAmount: string; outAmount: string }) => void;
  userBalances: Record<string, number>;
  getUserBalance: (symbol: string) => number;
  selectTokenBySymbol: (symbol: string) => void;
}

const TitanContext = createContext<TitanContextValue | null>(null);

const DEFAULT_SLIPPAGE: SlippageSettings = {
  baseBps: 50, // 0.5%
  stableBps: 10, // 0.1%
  feeMethod: "priority",
  priorityTier: "auto",
  customPrioritySol: 0.0001,
  mevProtection: true,
};

export function TitanStateProvider({ children }: { children: React.ReactNode }) {
  const [page, setPage] = useState<"swap" | "limit" | "learn">("swap");
  const [mode, setMode] = useState<"instant" | "limit" | "dca" | "slice">("instant");
  const [prime, setPrime] = useState(true);
  const [dart, setDart] = useState<DartMode>("auto");
  const [inputToken, setInputToken] = useState<Token>(DEFAULT_INPUT_TOKEN);
  const [outputToken, setOutputToken] = useState<Token>(DEFAULT_OUTPUT_TOKEN);
  // Empty like the live site: the field shows a "0" placeholder until the user types.
  const [amount, setAmount] = useState<string>("");
  const [slippageSettings, setSlippageSettings] = useState<SlippageSettings>(DEFAULT_SLIPPAGE);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [quoteTimestamp, setQuoteTimestamp] = useState(Date.now());

  // Toast feedback
  const [toast, setToast] = useState<ToastNotification | null>(null);
  const showToast = useCallback((message: string, type: "success" | "info" | "error" = "info") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((cur) => (cur?.message === message ? null : cur));
    }, 3200);
  }, []);

  // Watchlist tokens
  const [watchlist, setWatchlist] = useState<string[]>(["SOL", "HYPE", "PUMP", "cbBTC"]);
  const toggleWatchlist = useCallback((symbol: string) => {
    setWatchlist((prev) => {
      const exists = prev.includes(symbol);
      const next = exists ? prev.filter((s) => s !== symbol) : [...prev, symbol];
      showToast(exists ? `Removed ${symbol} from watchlist` : `Added ${symbol} to watchlist`, "info");
      return next;
    });
  }, [showToast]);

  const isWatchlisted = useCallback((symbol: string) => watchlist.includes(symbol), [watchlist]);

  // Orders
  const [orders, setOrders] = useState<PlacedOrder[]>([
    { id: "ord-8831", pair: "SOL/USDC", side: "buy", price: "91.50", amount: "2.5", time: "10 mins ago", type: "LIMIT" },
    { id: "ord-4920", pair: "HYPE/USDC", side: "sell", price: "92.00", amount: "10", time: "42 mins ago", type: "CONDITIONAL" },
  ]);

  // User simulated balances
  const [userBalances, setUserBalances] = useState<Record<string, number>>({
    SOL: 12.50,
    USDC: 2500.00,
    HYPE: 45.00,
    PUMP: 100000.00,
    JUP: 350.00,
  });

  const adjustBalance = useCallback((symbol: string, delta: number) => {
    setUserBalances((prev) => ({ ...prev, [symbol]: Math.max(0, (prev[symbol] ?? 0) + delta) }));
  }, []);

  const addOrder = useCallback((order: Omit<PlacedOrder, "id" | "time">) => {
    const id = `ord-${Math.floor(1000 + Math.random() * 9000)}`;
    const newOrd: PlacedOrder = { ...order, id, time: "Just now" };
    setOrders((prev) => [newOrd, ...prev]);
    if (order.deposit) adjustBalance(order.deposit.symbol, -order.deposit.amount);
    showToast(`Order placed: ${order.side.toUpperCase()} ${order.amount} ${order.pair} at $${order.price}`, "success");
    return id;
  }, [showToast, adjustBalance]);

  const cancelOrder = useCallback((id: string) => {
    setOrders((prev) => {
      const found = prev.find((o) => o.id === id);
      if (found?.deposit && found.status !== "Completed") adjustBalance(found.deposit.symbol, found.deposit.amount);
      return prev.filter((o) => o.id !== id);
    });
    showToast(`Order ${id} cancelled`, "info");
  }, [showToast, adjustBalance]);

  const updateOrder = useCallback((id: string, patch: Partial<PlacedOrder>) => {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }, []);

  // Trade History
  const [tradeHistory, setTradeHistory] = useState<TradeHistoryItem[]>([
    { id: "tx-9941", inToken: "USDC", outToken: "SOL", inAmount: "500.00", outAmount: "5.332", time: "25 mins ago", txHash: "4xZ9...jK7q" },
    { id: "tx-8812", inToken: "SOL", outToken: "USDC", inAmount: "2.00", outAmount: "187.52", time: "2 hrs ago", txHash: "7mK1...p9Lw" },
  ]);

  const addTradeToHistory = useCallback((trade: { inToken: string; outToken: string; inAmount: string; outAmount: string }) => {
    const newItem: TradeHistoryItem = {
      id: `tx-${Math.floor(1000 + Math.random() * 9000)}`,
      ...trade,
      time: "Just now",
      txHash: `${Math.random().toString(36).substring(2, 6)}...${Math.random().toString(36).substring(2, 6)}`,
    };
    setTradeHistory((prev) => [newItem, ...prev]);
    showToast(`Swap complete: ${trade.inAmount} ${trade.inToken} → ${trade.outAmount} ${trade.outToken}`, "success");
  }, [showToast]);

  const getUserBalance = useCallback((symbol: string) => {
    return userBalances[symbol] ?? 0;
  }, [userBalances]);

  // Select token anywhere
  const selectTokenBySymbol = useCallback((symbol: string) => {
    const found = Object.values(TITAN_TOKENS).find((t) => t.symbol.toUpperCase() === symbol.toUpperCase());
    if (found) {
      setOutputToken(found);
      showToast(`Selected ${found.symbol} (${found.name})`, "info");
    }
  }, [showToast]);

  // Wallet connection state
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState("So11111111111111111111111111111111111111112");
  const [walletName, setWalletName] = useState("Phantom");
  const [walletModalOpen, setWalletModalOpen] = useState(false);

  const connectWallet = useCallback((name = "Phantom") => {
    setWalletName(name);
    setWalletAddress("So11...1112");
    setWalletConnected(true);
    setWalletModalOpen(false);
    showToast(`Wallet connected via ${name}`, "success");
  }, [showToast]);

  const disconnectWallet = useCallback(() => {
    setWalletConnected(false);
    showToast("Wallet disconnected", "info");
  }, [showToast]);

  // Titan embedded wallet (simulated: no keys are generated, the address is a fixed placeholder)
  const [embeddedWallet, setEmbeddedWallet] = useState<string | null>(null);
  const [embeddedWalletCreating, setEmbeddedWalletCreating] = useState(false);
  const createEmbeddedWallet = useCallback(() => {
    setEmbeddedWalletCreating(true);
    setTimeout(() => {
      setEmbeddedWallet("EmbD...7xQe");
      setEmbeddedWalletCreating(false);
      showToast("Titan embedded wallet created (simulated)", "success");
    }, 1200);
  }, [showToast]);

  // Limit order state (live defaults: SOL/USDC, Buy, price = market, empty quantity, Never)
  const [limitPair, setLimitPair] = useState("SOL/USDC");
  const [limitSide, setLimitSide] = useState<LimitSide>("buy");
  const [limitPrice, setLimitPrice] = useState<string>(() =>
    formatLimitPrice(TOKEN_SOL.usdPrice / (TOKEN_USDC.usdPrice || 1)),
  );
  const [limitQuantity, setLimitQuantity] = useState<string>("");
  const [limitExpiry, setLimitExpiry] = useState<LimitExpiry>("never");

  // Manual-mode fee settings and AMM exclusion
  const [txFees, setTxFees] = useState<Record<FeeMethod, TxFeeSetting>>({
    priority: { mode: "auto", maxCapSol: 0.001, customSol: 0.0001 },
    mev: { mode: "auto", maxCapSol: 0.001, customSol: 0.0001 },
  });
  const setTxFee = useCallback((method: FeeMethod, patch: Partial<TxFeeSetting>) => {
    setTxFees((prev) => ({ ...prev, [method]: { ...prev[method], ...patch } }));
  }, []);
  const [excludedAmms, setExcludedAmms] = useState<string[]>([]);
  const toggleExcludedAmm = useCallback((amm: string) => {
    setExcludedAmms((prev) => (prev.includes(amm) ? prev.filter((a) => a !== amm) : [...prev, amm]));
  }, []);

  // Quote: Prime picks slippage + fees automatically; Manual uses the user's settings.
  const { quote, activeSlippageBps } = useMemo(() => {
    const stableOrLst = isStableOrLstPair(inputToken, outputToken);
    const feeMethod: FeeMethod = prime ? "mev" : slippageSettings.feeMethod;
    const fee = txFees[feeMethod];
    const autoFee = feeMethod === "mev" ? AUTO_MEV_TIP_SOL : AUTO_PRIORITY_FEE_SOL;
    const feeSol = prime ? autoFee : fee.mode === "custom" ? fee.customSol : Math.min(autoFee, fee.maxCapSol);
    const opts = { excludedAmms, feeMethod, feeSol };
    let bps = stableOrLst ? slippageSettings.stableBps : slippageSettings.baseBps;
    if (prime) {
      const probe = generateTitanQuote(inputToken, outputToken, amount, 0, dart, prime, opts);
      bps = primeAutoSlippageBps(probe?.priceImpactPct ?? 0, stableOrLst);
    }
    return {
      quote: generateTitanQuote(inputToken, outputToken, amount, bps, dart, prime, opts),
      activeSlippageBps: bps,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputToken, outputToken, amount, slippageSettings, txFees, excludedAmms, dart, prime, quoteTimestamp]);

  const refreshQuote = useCallback(() => {
    setIsLoadingQuote(true);
    showToast("Fetching freshest Argos & DART route...", "info");
    setTimeout(() => {
      setQuoteTimestamp(Date.now());
      setIsLoadingQuote(false);
      showToast("Quote updated across 14 DEX pools", "success");
    }, 350);
  }, [showToast]);

  const switchTokens = useCallback(() => {
    const prevInput = inputToken;
    const prevOutput = outputToken;
    setInputToken(prevOutput);
    setOutputToken(prevInput);
    if (quote?.outAmount) {
      setAmount(quote.outAmount);
    }
    showToast(`Switched pair: ${prevOutput.symbol} → ${prevInput.symbol}`, "info");
  }, [inputToken, outputToken, quote, showToast]);

  // Limit order validation (docs: getting-started/titan-limit-orders)
  //  - $10 minimum notional
  //  - a buy can't be priced above market, a sell can't be priced below market
  const limitOrder: LimitOrderState = useMemo(() => {
    const [baseSym = "SOL", quoteSym = "USDC"] = limitPair.split("/");
    const baseToken = findBySymbol(baseSym) ?? TOKEN_SOL;
    const quoteToken = findBySymbol(quoteSym) ?? TOKEN_USDC;
    const marketPrice = baseToken.usdPrice / (quoteToken.usdPrice || 1);

    const parsedPrice = parseFloat(limitPrice) || 0;
    const parsedQty = parseFloat(limitQuantity) || 0;
    const notionalUsd = parsedPrice * parsedQty * quoteToken.usdPrice;

    let isValid = true;
    let validationError: string | undefined;
    // Rounded so a price filled from "Market: ~x" never trips the "worse than market" rule.
    const tolerance = marketPrice * 1e-6;

    if (parsedPrice <= 0) {
      isValid = false;
      validationError = "Enter a limit price";
    } else if (limitSide === "buy" && parsedPrice > marketPrice + tolerance) {
      isValid = false;
      validationError = `Limit price can't be above the market price (~${formatLimitPrice(marketPrice, 4)} ${quoteToken.symbol})`;
    } else if (limitSide === "sell" && parsedPrice < marketPrice - tolerance) {
      isValid = false;
      validationError = `Limit price can't be below the market price (~${formatLimitPrice(marketPrice, 4)} ${quoteToken.symbol})`;
    } else if (parsedQty <= 0) {
      // Nothing typed yet: not valid, but no error (the live form stays quiet too).
      isValid = false;
    } else if (notionalUsd < 10) {
      isValid = false;
      validationError = `Minimum order value is $10 (current: $${notionalUsd.toFixed(2)})`;
    }

    return {
      pair: limitPair,
      baseToken,
      quoteToken,
      side: limitSide,
      limitPrice,
      marketPrice,
      quantity: limitQuantity,
      expiry: limitExpiry,
      notionalUsd,
      isValid,
      validationError,
    };
  }, [limitPair, limitSide, limitPrice, limitQuantity, limitExpiry]);

  const value: TitanContextValue = {
    page,
    mode,
    prime,
    dart,
    inputToken,
    outputToken,
    amount,
    quote,
    isLoadingQuote,
    slippageSettings,
    settingsOpen,
    reviewModalOpen,
    chartOpen,
    limitOrder,
    setPage,
    setMode,
    setPrime,
    setDart,
    setInputToken,
    setOutputToken,
    setAmount,
    switchTokens,
    setSettingsOpen,
    setReviewModalOpen,
    setChartOpen,
    setBaseSlippageBps: (bps) =>
      setSlippageSettings((s) => ({ ...s, baseBps: bps })),
    setStableSlippageBps: (bps) =>
      setSlippageSettings((s) => ({ ...s, stableBps: bps })),
    setFeeMethod: (feeMethod) =>
      setSlippageSettings((s) => ({ ...s, feeMethod })),
    setPriorityTier: (priorityTier) => {
      setSlippageSettings((s) => ({ ...s, priorityTier }));
      if (priorityTier === "auto" || priorityTier === "custom") setTxFee("priority", { mode: priorityTier });
    },
    refreshQuote,
    walletConnected,
    walletAddress,
    walletName,
    walletModalOpen,
    setWalletModalOpen,
    connectWallet,
    disconnectWallet,
    setLimitPair,
    setLimitSide,
    setLimitPrice,
    setLimitQuantity,
    setLimitExpiry,
    toast,
    showToast,
    watchlist,
    toggleWatchlist,
    isWatchlisted,
    orders,
    addOrder,
    cancelOrder,
    tradeHistory,
    addTradeToHistory,
    userBalances,
    getUserBalance,
    selectTokenBySymbol,
    updateOrder,
    adjustBalance,
    txFees,
    setTxFee,
    excludedAmms,
    toggleExcludedAmm,
    activeSlippageBps,
    slippageIsAuto: prime,
    embeddedWallet,
    embeddedWalletCreating,
    createEmbeddedWallet,
  };

  return React.createElement(TitanContext.Provider, { value }, children);
}

/** Simulated auto fee levels (SOL). Manual "Auto" mode caps these at the user's max. */
export const AUTO_PRIORITY_FEE_SOL = 0.00012;
export const AUTO_MEV_TIP_SOL = 0.0001;

function findBySymbol(symbol: string): Token | undefined {
  return Object.values(TITAN_TOKENS).find((t) => t.symbol.toUpperCase() === symbol.toUpperCase());
}

/** Limit prices keep ~10 significant digits like the live form (e.g. 86.466723055). */
export function formatLimitPrice(price: number, maxDecimals = 9): string {
  if (!isFinite(price) || price <= 0) return "0";
  const decimals = Math.min(maxDecimals, Math.max(2, 10 - Math.floor(Math.log10(price)) - 1));
  return parseFloat(price.toFixed(decimals)).toString();
}

export function useTitan() {
  const ctx = useContext(TitanContext);
  if (!ctx) {
    throw new Error("useTitan must be used within a TitanStateProvider");
  }
  return ctx;
}

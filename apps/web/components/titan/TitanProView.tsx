"use client";

/*
 * Titan Pro trading terminal (hardcoded clone, D-011: only the LLM is live).
 *
 * This file owns the cross-panel state (selected market, side, order mode, simulated
 * balance changes, tour phase) and composes the panels in components/titan/pro/. Panels
 * are presentational and talk back through callbacks, so each one can be read alone.
 *
 * Wallet, balances, orders and history come from useTitan(); fills here are simulated:
 * nothing is signed or sent. Balance changes from Pro fills are kept as local deltas on top
 * of the shared balances because the shared state exposes no balance setter.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTitan } from "@/lib/products/titan/state";
import { findToken } from "@/lib/products/titan/tokens";
import { useCompanionContext } from "@/components/companion/CompanionProvider";
import { getProMarkets, formatAmount, type ProCategory, type ProMarket, type Timeframe } from "./pro/data";
import { AssetExplorer } from "./pro/AssetExplorer";
import { TokenHeader } from "./pro/TokenHeader";
import { ChartPanel } from "./pro/ChartPanel";
import { BottomPanel, type BottomTab, type HoldingRow } from "./pro/BottomPanel";
import { OrderPanel, type MarketFill, type OrderRequest, type ProOrderMode } from "./pro/OrderPanel";
import { ProTour, readTourDone, type TourPhase, type TourStep } from "./pro/ProTour";
import type { PositionLine } from "./pro/chartDraw";

/** Hardcoded average entry for balances held before this session (2% above spot). */
const SEEDED_ENTRY_PREMIUM = 1.02;

export function TitanProView() {
  const {
    prime,
    setPrime,
    amount,
    setAmount,
    walletConnected,
    setWalletModalOpen,
    showToast,
    toggleWatchlist,
    isWatchlisted,
    orders,
    addOrder,
    cancelOrder,
    tradeHistory,
    addTradeToHistory,
    userBalances,
    getUserBalance,
  } = useTitan();

  // Read at render so tokens added to tokens.ts appear without touching this file.
  const markets = useMemo(() => getProMarkets(), []);
  const [selectedSymbol, setSelectedSymbol] = useState("SOL");
  const market = markets.find((m) => m.symbol === selectedSymbol) ?? markets[0]!;

  const [category, setCategory] = useState<ProCategory>("Trending");
  const [view, setView] = useState<"chart" | "info">("chart");
  const [timeframe, setTimeframe] = useState<Timeframe>("5m");
  const [hidePositions, setHidePositions] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [mode, setMode] = useState<ProOrderMode>("market");
  const [bottomTab, setBottomTab] = useState<BottomTab>("holdings");
  const [deltas, setDeltas] = useState<Record<string, number>>({});
  const [entries, setEntries] = useState<Record<string, number>>({});
  const [tourPhase, setTourPhase] = useState<TourPhase>("idle");

  // First visit: show the welcome dialog (storage is read after mount to keep SSR stable).
  useEffect(() => {
    if (!readTourDone()) setTourPhase("welcome");
  }, []);

  const balanceOf = useCallback(
    (symbol: string) => (walletConnected ? Math.max(0, getUserBalance(symbol) + (deltas[symbol] ?? 0)) : 0),
    [walletConnected, getUserBalance, deltas],
  );

  const selectMarket = useCallback((m: ProMarket) => setSelectedSymbol(m.symbol), []);
  const connect = useCallback(() => setWalletModalOpen(true), [setWalletModalOpen]);

  const holdings: HoldingRow[] = useMemo(() => {
    if (!walletConnected) return [];
    const symbols = Array.from(new Set([...Object.keys(userBalances), ...Object.keys(deltas)]));
    return symbols
      .map((s) => {
        const t = findToken(s);
        const m = markets.find((x) => x.symbol === s);
        return {
          symbol: s,
          icon: t?.icon,
          balance: balanceOf(s),
          price: t?.usdPrice ?? 0,
          change24h: t?.change24h ?? 0,
          tradable: !!m,
        };
      })
      .filter((h) => h.balance > 1e-9)
      .sort((a, b) => b.balance * b.price - a.balance * a.price);
  }, [walletConnected, userBalances, deltas, markets, balanceOf]);
  const totalUsd = holdings.reduce((s, h) => s + h.balance * h.price, 0);

  const positions: PositionLine[] = useMemo(() => {
    if (!walletConnected) return [];
    const lines: PositionLine[] = [];
    const held = balanceOf(market.symbol);
    if (held > 0) {
      const entry = entries[market.symbol] ?? market.price * SEEDED_ENTRY_PREMIUM;
      lines.push({ price: entry, label: `Avg entry · ${formatAmount(held)} ${market.symbol}`, color: "#f2d363" });
    }
    for (const o of orders) {
      if (o.pair !== `${market.symbol}/USDC`) continue;
      const p = parseFloat(o.price);
      if (!isFinite(p)) continue;
      lines.push({ price: p, label: `${o.type.split(" ")[0]} ${o.side} ${o.amount}`, color: o.side === "buy" ? "#00d692" : "#f34f6a" });
    }
    return lines;
  }, [walletConnected, balanceOf, market, entries, orders]);

  const onMarketFill = (f: MarketFill) => {
    setDeltas((d) => ({
      ...d,
      [f.payToken.symbol]: (d[f.payToken.symbol] ?? 0) - f.payAmount,
      [f.receiveToken.symbol]: (d[f.receiveToken.symbol] ?? 0) + f.receiveAmount,
    }));
    if (f.receiveToken.symbol === market.symbol) {
      // Weighted average entry across the old balance and this fill.
      const prevQty = balanceOf(market.symbol);
      const prevEntry = entries[market.symbol] ?? market.price * SEEDED_ENTRY_PREMIUM;
      const qty = prevQty + f.receiveAmount;
      setEntries((e) => ({ ...e, [market.symbol]: qty > 0 ? (prevQty * prevEntry + f.receiveAmount * market.price) / qty : market.price }));
    }
    addTradeToHistory({
      inToken: f.payToken.symbol,
      outToken: f.receiveToken.symbol,
      inAmount: formatAmount(f.payAmount),
      outAmount: formatAmount(f.receiveAmount),
    });
    for (const x of f.extraOrders) {
      addOrder({
        pair: `${market.symbol}/USDC`,
        side: side === "buy" ? "sell" : "buy",
        price: String(+x.price.toPrecision(6)),
        amount: formatAmount(side === "buy" ? f.receiveAmount : f.payAmount),
        type: x.type,
      });
    }
    setAmount("");
    setBottomTab("history");
  };

  const onPlaceOrder = (o: OrderRequest) => {
    addOrder({
      pair: `${market.symbol}/USDC`,
      side: o.side,
      price: String(+o.price.toPrecision(6)),
      amount: formatAmount(o.amount),
      type: o.type,
    });
    setAmount("");
    setBottomTab("orders");
  };

  const onTradeHolding = (symbol: string) => {
    const m = markets.find((x) => x.symbol === symbol);
    if (!m) return;
    setSelectedSymbol(symbol);
    setSide("sell");
    setMode("market");
    setAmount(String(+balanceOf(symbol).toPrecision(6)));
    showToast(`Loaded ${symbol} to sell (simulated)`, "info");
  };

  const copyMint = () => {
    const mint = market.token.mint;
    try {
      void navigator.clipboard?.writeText(mint);
      showToast(`Copied ${mint.length > 12 ? `${mint.slice(0, 4)}...${mint.slice(-4)}` : mint}`, "success");
    } catch {
      showToast("Clipboard is not available here", "error");
    }
  };

  // Tour copy is written for this clone; the structure mirrors the live tour's sections.
  const tourSteps: TourStep[] = useMemo(
    () => [
      { section: "Token", target: "token-header", title: "Token info", body: "The pair you are trading: live price, 24h move, volume, market cap and more. Tap the star to keep it on your watchlist. A gold coin mark means DART can route this token, picking the best execution path as you trade.", before: () => setView("chart") },
      { section: "Token", target: "chart", title: "Chart", body: "Candles with 1m to 1h timeframes, indicators, chart settings and a snapshot button. Switch to Info for links, supply and contract facts.", before: () => setView("chart") },
      { section: "Assets", target: "explorer-scopes", title: "Your lists", body: "See every market, only the tokens in your wallet, or just the ones you starred." },
      { section: "Assets", target: "explorer-search", title: "Search", body: "Look up any asset by name, ticker or mint address. The switch limits results to verified tokens." },
      { section: "Assets", target: "explorer-settings", title: "List settings", body: "Choose the list that opens by default, sort by volume, market cap or 24h change, and show DART tokens only." },
      { section: "Assets", target: "explorer-categories", title: "Categories", body: "Hop between Trending, Stocks, Memes and DART markets. The … menu hides categories you don't use.", before: () => setCategory("Trending") },
      { section: "Assets", target: "explorer-subfilters", title: "Sub-filters", body: "Some categories split further. Memes, for example, can be narrowed to Stonk or Pump launches.", before: () => setCategory("Memes") },
      { section: "Order", target: "order-type", title: "Order type", body: "Market fills right away; Limit waits for your price. The third tab holds Slice (many quick smaller fills), DCA (buys on a schedule) and Conditional (fires when price crosses a level).", before: () => { setCategory("Trending"); setMode("market"); } },
      { section: "Order", target: "order-side", title: "Buy or sell", body: "Choose which side of the trade you are on." },
      { section: "Order", target: "order-pay", title: "Pay with", body: "Type how much to spend. Underneath you see its dollar value and your balance; the % buttons size it from that balance." },
      { section: "Order", target: "order-pay-token", title: "Switch token", body: "Pick which token you pay with. Only tokens you hold are offered once a wallet is connected." },
      { section: "Order", target: "order-receive", title: "Est. receive", body: "Roughly what you get after routing and slippage. Use the token button here to change what you buy." },
      { section: "Order", target: "order-conditional", title: "Conditional orders", body: "Optionally attach a take profit, stop loss or trailing stop that watches the position after your fill." },
      { section: "Order", target: "order-submit", title: "Place order", body: "Check the numbers, then confirm. In this demo every fill is simulated and nothing is signed." },
      { section: "Activity", target: "bottom-holdings", title: "Holdings", body: "Your wallet's tokens and what they are worth. Trade loads one straight into the order panel." },
      { section: "Activity", target: "bottom-orders", title: "Open orders", body: "Limit, DCA, Slice and Conditional orders that have not filled yet. Cancel any of them here." },
      { section: "Activity", target: "bottom-history", title: "Order history", body: "Every filled or cancelled order, newest first." },
      { section: "Help", target: "tour-replay", title: "Replay anytime", body: "Open this menu to run the tour again whenever you need a refresher." },
    ],
    [],
  );

  useCompanionContext({
    product: "Titan Exchange",
    view: "Pro Trading Terminal",
    selectedToken: market.symbol,
    selectedTokenPrice: market.price,
    orderSide: side,
    orderType: mode,
    payToken: side === "buy" ? "USDC" : market.symbol,
    receiveToken: side === "buy" ? market.symbol : "USDC",
    payAmount: amount || "0",
    estReceive:
      amount && parseFloat(amount) > 0
        ? side === "buy"
          ? (parseFloat(amount) / market.price).toFixed(4)
          : (parseFloat(amount) * market.price).toFixed(2)
        : "0",
    rate: `1 ${market.symbol} = $${market.price} USDC`,
    prime,
    walletConnected,
    timeframe,
    chartView: view,
    explorerCategory: category,
    balances: {
      SOL: balanceOf("SOL"),
      USDC: balanceOf("USDC"),
      [market.symbol]: balanceOf(market.symbol),
    },
    availableTokens: markets.map((m) => ({
      symbol: m.symbol,
      price: m.price,
      change: m.change24h,
      marketCap: m.marketCap,
      categories: m.categories,
    })),
    openOrdersCount: orders.length,
    tourOpen: tourPhase !== "idle",
  });

  return (
    <div className="-mt-3 text-white sm:-mx-1">
      <div className="flex flex-col gap-2 lg:grid lg:h-[940px] lg:grid-cols-[320px_minmax(0,1fr)_320px]">
        <div className="order-2 h-[560px] lg:order-none lg:h-auto lg:min-h-0">
          <AssetExplorer
            markets={markets}
            selectedSymbol={market.symbol}
            onSelect={selectMarket}
            category={category}
            setCategory={setCategory}
            walletConnected={walletConnected}
            balanceOf={balanceOf}
            isWatchlisted={isWatchlisted}
            toggleWatchlist={toggleWatchlist}
          />
        </div>

        <div className="order-1 flex min-h-0 min-w-0 flex-col gap-2 lg:order-none">
          <TokenHeader
            market={market}
            markets={markets}
            onSelect={selectMarket}
            starred={isWatchlisted(market.symbol)}
            onToggleStar={() => toggleWatchlist(market.symbol)}
            onCopyMint={copyMint}
            onShowInfo={() => setView("info")}
            onReplayTour={() => setTourPhase("welcome")}
          />
          <div className="flex h-[520px] min-h-0 flex-col lg:h-auto lg:flex-1">
            <ChartPanel
              market={market}
              view={view}
              setView={setView}
              timeframe={timeframe}
              setTimeframe={setTimeframe}
              hidePositions={hidePositions}
              setHidePositions={setHidePositions}
              positions={positions}
              fullscreen={fullscreen}
              setFullscreen={setFullscreen}
              notify={showToast}
            />
          </div>
          <BottomPanel
            tab={bottomTab}
            setTab={setBottomTab}
            walletConnected={walletConnected}
            onConnect={connect}
            holdings={holdings}
            orders={orders}
            onCancel={cancelOrder}
            history={tradeHistory}
            onTrade={onTradeHolding}
            totalUsd={totalUsd}
          />
        </div>

        <div className="order-3 lg:order-none lg:min-h-0">
          <OrderPanel
            market={market}
            markets={markets}
            onSelectMarket={selectMarket}
            side={side}
            setSide={setSide}
            mode={mode}
            setMode={setMode}
            prime={prime}
            setPrime={setPrime}
            amount={amount}
            setAmount={setAmount}
            walletConnected={walletConnected}
            onConnect={connect}
            balanceOf={balanceOf}
            onMarketFill={onMarketFill}
            onPlaceOrder={onPlaceOrder}
            notify={showToast}
          />
        </div>
      </div>

      <ProTour phase={tourPhase} setPhase={setTourPhase} steps={tourSteps} previewMarket={market} />
    </div>
  );
}

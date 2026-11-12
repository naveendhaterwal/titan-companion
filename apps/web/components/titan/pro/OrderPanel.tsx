"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, ChevronDown, ChevronUp, Crosshair, Layers, Loader2, Sparkles, Wallet, Coins } from "lucide-react";
import { TITAN_TOKENS, findToken } from "@/lib/products/titan/tokens";
import type { Token } from "@/lib/products/titan/types";
import { useGuidedField } from "@/components/companion/CompanionProvider";
import { formatAmount, formatProPrice, matchesSearch, type ProMarket } from "./data";
import { CheckBox, MENU, PANEL, TokenLogo, usePopover } from "./ui";

export type ProOrderMode = "market" | "limit" | "slice" | "dca" | "conditional";
export type OtherMode = "slice" | "dca" | "conditional";

const OTHER_MODES: { id: OtherMode; label: string; detail: string; icon: React.ReactNode; isNew?: boolean }[] = [
  { id: "slice", label: "Slice", detail: "Break a big order into a quick run of smaller fills.", icon: <Layers className="h-5 w-5" />, isNew: true },
  { id: "dca", label: "DCA", detail: "Buy or sell a fixed amount on a schedule.", icon: <Coins className="h-5 w-5" /> },
  { id: "conditional", label: "Conditional", detail: "Trigger an order once price crosses your level.", icon: <Crosshair className="h-5 w-5" /> },
];

const EXPIRIES = ["Custom", "7D", "1D", "1H", "Never"] as const;
const DCA_EVERY = ["1H", "4H", "1D", "1W"] as const;
const SLICE_INTERVAL = ["10s", "30s", "1m"] as const;

export interface MarketFill {
  payToken: Token;
  payAmount: number;
  receiveToken: Token;
  receiveAmount: number;
  extraOrders: { type: string; price: number }[];
}

export interface OrderRequest {
  side: "buy" | "sell";
  type: string;
  price: number;
  amount: number;
}

function parse(v: string): number {
  const n = parseFloat(v);
  return isFinite(n) ? n : 0;
}

function cleanNumber(v: string): string {
  const s = v.replace(/[^0-9.]/g, "");
  const [a, ...rest] = s.split(".");
  return rest.length ? `${a}.${rest.join("")}` : a ?? "";
}

export function OrderPanel({
  market,
  markets,
  onSelectMarket,
  side,
  setSide,
  mode,
  setMode,
  prime,
  setPrime,
  amount,
  setAmount,
  walletConnected,
  onConnect,
  balanceOf,
  onMarketFill,
  onPlaceOrder,
  notify,
}: {
  market: ProMarket;
  markets: ProMarket[];
  onSelectMarket: (m: ProMarket) => void;
  side: "buy" | "sell";
  setSide: (s: "buy" | "sell") => void;
  mode: ProOrderMode;
  setMode: (m: ProOrderMode) => void;
  prime: boolean;
  setPrime: (p: boolean) => void;
  amount: string;
  setAmount: (a: string) => void;
  walletConnected: boolean;
  onConnect: () => void;
  balanceOf: (symbol: string) => number;
  onMarketFill: (f: MarketFill) => void;
  onPlaceOrder: (o: OrderRequest) => void;
  notify: (msg: string, type?: "success" | "info" | "error") => void;
}) {
  const onAmount = useGuidedField("titan-sell-amount-input", amount, setAmount);
  const [lastOther, setLastOther] = useState<OtherMode>("slice");
  const [payStable, setPayStable] = useState<string>("USDC");
  const [rateFlipped, setRateFlipped] = useState(false);
  const [condOpen, setCondOpen] = useState(true);
  const [tp, setTp] = useState({ on: false, pct: "10" });
  const [sl, setSl] = useState({ on: false, pct: "5" });
  const [tsl, setTsl] = useState({ on: false, pct: "3" });
  const [limitPrice, setLimitPrice] = useState("");
  const [expiry, setExpiry] = useState<(typeof EXPIRIES)[number]>("Never");
  const [slices, setSlices] = useState("5");
  const [sliceInterval, setSliceInterval] = useState<(typeof SLICE_INTERVAL)[number]>("30s");
  const [dcaEvery, setDcaEvery] = useState<(typeof DCA_EVERY)[number]>("1D");
  const [dcaCount, setDcaCount] = useState("7");
  const [trigger, setTrigger] = useState("");
  const [triggerDir, setTriggerDir] = useState<"below" | "above">("below");
  const [pending, setPending] = useState(false);
  const otherMenu = usePopover();
  const payMenu = usePopover();
  const recvMenu = usePopover();
  const [recvQuery, setRecvQuery] = useState("");

  // A new market resets the price-dependent inputs to sensible defaults.
  useEffect(() => {
    setLimitPrice(String(+market.price.toPrecision(6)));
    setTrigger(String(+(market.price * 0.95).toPrecision(6)));
  }, [market.symbol, market.price]);

  const stable = findToken(payStable) ?? TITAN_TOKENS.USDC!;
  const payToken = side === "buy" ? stable : market.token;
  const receiveToken = side === "buy" ? market.token : stable;
  const isLimit = mode === "limit";
  const qty = parse(amount);
  const limitPx = parse(limitPrice);

  // Market & scheduled modes: `amount` is what you pay. Limit: `amount` is the token quantity.
  const feeRate = prime ? 0 : 0.001;
  const receiveAmount = useMemo(() => {
    if (qty <= 0) return 0;
    if (isLimit) return side === "buy" ? qty : (qty * limitPx) / stable.usdPrice;
    return ((qty * payToken.usdPrice) / receiveToken.usdPrice) * (1 - feeRate) * (1 - 0.0005);
  }, [qty, isLimit, side, limitPx, stable.usdPrice, payToken.usdPrice, receiveToken.usdPrice, feeRate]);
  const limitCost = qty * limitPx; // in USD-ish stable

  const payBalance = balanceOf(isLimit && side === "buy" ? stable.symbol : payToken.symbol);
  const spend = isLimit ? (side === "buy" ? limitCost / stable.usdPrice : qty) : qty;
  const insufficient = walletConnected && spend > payBalance + 1e-9;

  const payOptions = useMemo(() => {
    const base = ["USDC", "USDT", "SOL"].filter((s) => s !== market.symbol);
    if (!walletConnected) return base;
    const held = Object.keys(TITAN_TOKENS).filter((s) => s !== market.symbol && balanceOf(s) > 0);
    return Array.from(new Set([...base.filter((s) => balanceOf(s) > 0), ...held]));
  }, [market.symbol, walletConnected, balanceOf]);

  const fillPct = (pct: number) => {
    if (!walletConnected) {
      notify("Connect a wallet to size from your balance", "info");
      return;
    }
    if (isLimit) {
      const base = side === "buy" ? (balanceOf(stable.symbol) * stable.usdPrice) / Math.max(limitPx, 1e-12) : balanceOf(market.symbol);
      onAmount(String(+(base * pct).toPrecision(6)));
    } else {
      onAmount(String(+(payBalance * pct).toPrecision(6)));
    }
  };

  const rateText = rateFlipped
    ? `1 USDC ≈ ${formatAmount(1 / market.price, 8)} ${market.symbol}`
    : `1 ${market.symbol} ≈ ${formatProPrice(market.price).slice(1)} USDC`;

  const otherActive = mode === "slice" || mode === "dca" || mode === "conditional";
  const otherLabel = OTHER_MODES.find((m) => m.id === (otherActive ? mode : lastOther))!.label;

  const actionLabel = !walletConnected
    ? "Connect Wallet"
    : qty <= 0
      ? "Enter an amount"
      : insufficient
        ? `Insufficient ${isLimit && side === "buy" ? stable.symbol : payToken.symbol}`
        : mode === "market"
          ? `${side === "buy" ? "Buy" : "Sell"} ${market.symbol}`
          : mode === "limit"
            ? `Place limit ${side}`
            : mode === "slice"
              ? `Start ${slices}-slice ${side}`
              : mode === "dca"
                ? `Start DCA ${side}`
                : `Place conditional ${side}`;

  const submit = () => {
    if (!walletConnected) return onConnect();
    if (qty <= 0 || insufficient || pending) return;
    if (mode === "market") {
      setPending(true);
      // A short beat stands in for wallet confirmation; nothing is signed or sent.
      window.setTimeout(() => {
        const px = market.price;
        const sign = side === "buy" ? 1 : -1;
        const extra: { type: string; price: number }[] = [];
        if (tp.on) extra.push({ type: "TAKE PROFIT", price: px * (1 + (sign * parse(tp.pct)) / 100) });
        if (sl.on) extra.push({ type: "STOP LOSS", price: px * (1 - (sign * parse(sl.pct)) / 100) });
        if (tsl.on) extra.push({ type: `TRAILING ${parse(tsl.pct)}%`, price: px * (1 - (sign * parse(tsl.pct)) / 100) });
        onMarketFill({ payToken, payAmount: qty, receiveToken, receiveAmount, extraOrders: extra });
        notify(`Simulated fill: ${side === "buy" ? "bought" : "sold"} ${formatAmount(receiveAmount)} ${receiveToken.symbol}`, "success");
        setPending(false);
      }, 650);
      return;
    }
    const tokenQty = isLimit ? qty : side === "buy" ? receiveAmount : qty;
    if (mode === "limit") onPlaceOrder({ side, type: `LIMIT · ${expiry}`, price: limitPx, amount: tokenQty });
    else if (mode === "slice") onPlaceOrder({ side, type: `SLICE ${slices}× / ${sliceInterval}`, price: market.price, amount: tokenQty });
    else if (mode === "dca") onPlaceOrder({ side, type: `DCA ${dcaCount}× / ${dcaEvery}`, price: market.price, amount: tokenQty });
    else onPlaceOrder({ side, type: `IF ${triggerDir === "below" ? "≤" : "≥"} ${trigger}`, price: parse(trigger), amount: tokenQty });
  };

  const modeTab = (active: boolean) =>
    `flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
      active ? "bg-[#2b2927] text-white" : "text-[#c2c1bc] hover:text-white"
    }`;
  const card = "rounded-2xl border border-white/[0.07] p-[14px]";
  const pill = "flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-[#2b2927] py-1.5 pl-1.5 pr-2 text-sm font-medium text-white hover:bg-[#34322f] cursor-pointer";
  const smallPills = (items: readonly string[], value: string, set: (v: string) => void) => (
    <div className="flex items-center gap-1">
      {items.map((x) => (
        <button
          key={x}
          type="button"
          onClick={() => set(x)}
          className={`rounded-full px-2 py-1 text-xs cursor-pointer ${value === x ? "bg-[#2b2927] text-white" : "text-[#c2c1bc] hover:text-white"}`}
        >
          {x}
        </button>
      ))}
    </div>
  );

  const payInput = (label: string) => (
    <div data-tour="order-pay" className={`${card} bg-[#20201d]`}>
      <div className="text-xs text-[#a8a69f]">{label}</div>
      <div className="mt-2 flex items-center gap-2">
        <input
          data-companion="titan-sell-amount-input"
          inputMode="decimal"
          value={amount}
          onChange={(e) => onAmount(cleanNumber(e.target.value))}
          placeholder="0"
          aria-label={label}
          className="min-w-0 flex-1 bg-transparent text-xl text-white placeholder-[#78766d] focus:outline-none tabular-nums"
        />
        {side === "buy" && !isLimit ? (
          <div ref={payMenu.ref} className="relative" data-tour="order-pay-token">
            <button type="button" className={pill} onClick={() => payMenu.setOpen(!payMenu.open)} aria-label="Change token you pay with">
              <TokenLogo src={payToken.icon} symbol={payToken.symbol} size={20} />
              {payToken.symbol}
              <ChevronDown className="h-3.5 w-3.5 text-[#a8a69f]" />
            </button>
            {payMenu.open && (
              <div className={`${MENU} right-0 top-10 w-48`}>
                {payOptions.length === 0 && <div className="px-2 py-2 text-xs text-[#78766d]">No other tokens held.</div>}
                {payOptions.map((s) => {
                  const t = findToken(s)!;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setPayStable(s);
                        payMenu.setOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-white hover:bg-white/[0.05] cursor-pointer"
                    >
                      <TokenLogo src={t.icon} symbol={s} size={20} />
                      {s}
                      <span className="ml-auto text-xs tabular-nums text-[#a8a69f]">{walletConnected ? formatAmount(balanceOf(s)) : ""}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <span className={`${pill} cursor-default hover:bg-[#2b2927]`} data-tour="order-pay-token">
            <TokenLogo src={(isLimit ? market.token : payToken).icon} symbol={(isLimit ? market.token : payToken).symbol} size={20} />
            {(isLimit ? market.token : payToken).symbol}
          </span>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-[#a8a69f]">
        <span className="tabular-nums">≈ ${(qty * (isLimit ? market.price : payToken.usdPrice)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        <span>Balance: {walletConnected ? formatAmount(balanceOf(isLimit ? market.symbol : payToken.symbol)) : "-"}</span>
      </div>
    </div>
  );

  const pctRow = (
    <div className="mt-1 grid grid-cols-5">
      {[0.05, 0.1, 0.25, 0.5, 1].map((p) => (
        <button key={p} type="button" onClick={() => fillPct(p)} className="h-6 text-xs font-medium text-[#c2c1bc] hover:text-white cursor-pointer">
          {p === 1 ? "Max" : `${p * 100}%`}
        </button>
      ))}
    </div>
  );

  return (
    <aside data-tour="order-panel" className={`${PANEL} flex flex-col self-start p-3`}>
      {/* Mode tabs + Prime */}
      <div className="flex items-center justify-between" data-tour="order-type">
        <div className="flex items-center gap-0.5">
          <button type="button" data-companion="titan-pro-mode-market" onClick={() => setMode("market")} className={modeTab(mode === "market")}>
            Market
          </button>
          <button type="button" data-companion="titan-pro-mode-limit" onClick={() => setMode("limit")} className={modeTab(mode === "limit")}>
            Limit
          </button>
          <div ref={otherMenu.ref} className="relative">
            <button
              type="button"
              data-companion="titan-pro-mode-slice"
              aria-expanded={otherMenu.open}
              onClick={() => otherMenu.setOpen(!otherMenu.open)}
              className={modeTab(otherActive)}
            >
              {otherLabel}
              {otherMenu.open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {otherMenu.open && (
              <div className={`${MENU} -left-[118px] top-10 w-[294px] p-1.5`} role="menu">
                {OTHER_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={mode === m.id}
                    onClick={() => {
                      setLastOther(m.id);
                      setMode(m.id);
                      otherMenu.setOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/[0.05] cursor-pointer ${mode === m.id ? "bg-white/[0.04]" : ""}`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2b2927] text-[#f2d363]">{m.icon}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-base text-white">
                        {m.label}
                        {m.isNew && <span className="rounded-full bg-[#262113] px-1.5 text-[10px] text-[#f2d363]">New</span>}
                      </span>
                      <span className="block truncate text-xs text-[#a8a69f]">{m.detail}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {isLimit ? (
          <span className="flex items-center gap-1.5 rounded-full border border-white/[0.1] px-2.5 py-1 text-xs text-[#c2c1bc]">
            Type: <span className="rounded bg-[#2b2927] px-1.5 text-[10px] text-white">Limit</span>
          </span>
        ) : (
          <button
            type="button"
            data-companion="titan-prime-toggle"
            aria-pressed={prime}
            onClick={() => {
              setPrime(!prime);
              notify(!prime ? "Prime on: 0% Titan fee (simulated)" : "Prime off", "info");
            }}
            className={`flex h-8 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium cursor-pointer ${
              prime ? "bg-[#262113] text-[#f2d363]" : "bg-[#20201d] text-[#78766d]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Prime
          </button>
        )}
      </div>

      {/* Buy / Sell */}
      <div className="mt-2 grid grid-cols-2 gap-2" data-tour="order-side">
        <button
          type="button"
          data-companion="titan-pro-side-buy"
          aria-pressed={side === "buy"}
          onClick={() => setSide("buy")}
          className={`h-10 rounded-xl text-base font-medium transition-colors cursor-pointer ${
            side === "buy" ? "bg-[#163b2e] text-[#00d692]" : "bg-[#20201d] text-[#78766d] hover:text-white"
          }`}
        >
          Buy
        </button>
        <button
          type="button"
          data-companion="titan-pro-side-sell"
          aria-pressed={side === "sell"}
          onClick={() => setSide("sell")}
          className={`h-10 rounded-xl text-base font-medium transition-colors cursor-pointer ${
            side === "sell" ? "bg-[#3d1a21] text-[#f34f6a]" : "bg-[#20201d] text-[#78766d] hover:text-white"
          }`}
        >
          Sell
        </button>
      </div>

      <div className="mt-2 flex flex-col">
        {isLimit ? (
          <>
            {payInput(side === "buy" ? "Quantity to buy" : "Quantity to sell")}
            {pctRow}
            <div className={`${card} mt-1 bg-[#20201d]`}>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#a8a69f]">Limit price</span>
                <button type="button" onClick={() => setLimitPrice(String(+market.price.toPrecision(6)))} className="text-[#a8a69f] hover:text-white cursor-pointer">
                  Market: <span className="text-[#f2d363]">~{formatProPrice(market.price)}</span>
                </button>
              </div>
              <input
                inputMode="decimal"
                value={limitPrice}
                onChange={(e) => setLimitPrice(cleanNumber(e.target.value))}
                aria-label="Limit price"
                className="mt-2 w-full bg-transparent text-xl text-white focus:outline-none tabular-nums"
              />
            </div>
            <div className={`${card} mt-2`}>
              <div className="text-xs text-[#a8a69f]">{side === "buy" ? "Pay with" : "Receive"}</div>
              <div className="mt-2 flex items-center justify-between">
                <span data-companion="titan-buy-amount-output" className="text-xl tabular-nums text-white">
                  {formatAmount(side === "buy" ? limitCost / stable.usdPrice : receiveAmount)}
                </span>
                <span className={`${pill} cursor-default hover:bg-[#2b2927]`}>
                  <TokenLogo src={stable.icon} symbol={stable.symbol} size={20} />
                  {stable.symbol}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-[#a8a69f]">
                <span>≈ ${limitCost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <span>Available: {walletConnected ? formatAmount(balanceOf(stable.symbol)) : "-"}</span>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-sm text-white">Expiry</span>
              {smallPills(EXPIRIES, expiry, (v) => setExpiry(v as (typeof EXPIRIES)[number]))}
            </div>
          </>
        ) : (
          <>
            {payInput(mode === "dca" ? "Total to spend" : "Pay with")}
            {pctRow}
            <div data-tour="order-receive" className={`${card} mt-1`}>
              <div className="text-xs text-[#a8a69f]">Est. receive</div>
              <div className="mt-2 flex items-center gap-2">
                <span data-companion="titan-buy-amount-output" className="min-w-0 flex-1 truncate text-xl tabular-nums text-white">
                  {qty > 0 ? formatAmount(receiveAmount) : <span className="text-[#78766d]">0</span>}
                </span>
                <div ref={recvMenu.ref} className="relative">
                  <button type="button" className={pill} onClick={() => recvMenu.setOpen(!recvMenu.open)} aria-label="Change token you receive">
                    <TokenLogo src={receiveToken.icon} symbol={receiveToken.symbol} size={20} />
                    {receiveToken.symbol}
                    <ChevronDown className="h-3.5 w-3.5 text-[#a8a69f]" />
                  </button>
                  {recvMenu.open && (
                    <div className={`${MENU} right-0 top-10 w-60`}>
                      {side === "buy" ? (
                        <>
                          <input
                            autoFocus
                            value={recvQuery}
                            onChange={(e) => setRecvQuery(e.target.value)}
                            placeholder="Search token..."
                            className="mb-1 w-full rounded-lg border border-white/[0.07] bg-transparent px-2 py-1.5 text-xs text-white placeholder-[#78766d] focus:outline-none"
                          />
                          <div className="max-h-64 overflow-y-auto no-scrollbar">
                            {markets
                              .filter((m) => matchesSearch(m, recvQuery))
                              .map((m) => (
                                <button
                                  key={m.symbol}
                                  type="button"
                                  onClick={() => {
                                    onSelectMarket(m);
                                    recvMenu.setOpen(false);
                                    setRecvQuery("");
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-white hover:bg-white/[0.05] cursor-pointer"
                                >
                                  <TokenLogo src={m.token.icon} symbol={m.symbol} size={20} />
                                  {m.symbol}
                                  <span className="ml-auto text-xs tabular-nums text-[#a8a69f]">{formatProPrice(m.price)}</span>
                                </button>
                              ))}
                          </div>
                        </>
                      ) : (
                        ["USDC", "USDT"].map((s) => {
                          const t = findToken(s)!;
                          return (
                            <button
                              key={s}
                              type="button"
                              onClick={() => {
                                setPayStable(s);
                                recvMenu.setOpen(false);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-white hover:bg-white/[0.05] cursor-pointer"
                            >
                              <TokenLogo src={t.icon} symbol={s} size={20} />
                              {s}
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-2 text-xs tabular-nums text-[#a8a69f]">
                ≈ ${(receiveAmount * receiveToken.usdPrice).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>

            {mode === "slice" && (
              <div className="mt-2 flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm text-white">
                  Slices
                  <input value={slices} onChange={(e) => setSlices(cleanNumber(e.target.value).split(".")[0] || "")} className="w-10 rounded-lg border border-white/[0.1] bg-transparent px-1.5 py-0.5 text-center text-xs text-white focus:outline-none" aria-label="Number of slices" />
                </label>
                {smallPills(SLICE_INTERVAL, sliceInterval, (v) => setSliceInterval(v as (typeof SLICE_INTERVAL)[number]))}
              </div>
            )}
            {mode === "dca" && (
              <div className="mt-2 flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm text-white">
                  Orders
                  <input value={dcaCount} onChange={(e) => setDcaCount(cleanNumber(e.target.value).split(".")[0] || "")} className="w-10 rounded-lg border border-white/[0.1] bg-transparent px-1.5 py-0.5 text-center text-xs text-white focus:outline-none" aria-label="Number of DCA orders" />
                </label>
                {smallPills(DCA_EVERY, dcaEvery, (v) => setDcaEvery(v as (typeof DCA_EVERY)[number]))}
              </div>
            )}
            {mode === "conditional" && (
              <div className={`${card} mt-2`}>
                <div className="flex items-center justify-between text-xs text-[#a8a69f]">
                  <span>Trigger when price is</span>
                  {smallPills(["below", "above"], triggerDir, (v) => setTriggerDir(v as "below" | "above"))}
                </div>
                <input inputMode="decimal" value={trigger} onChange={(e) => setTrigger(cleanNumber(e.target.value))} aria-label="Trigger price" className="mt-1 w-full bg-transparent text-xl text-white focus:outline-none tabular-nums" />
              </div>
            )}

            <div data-companion="titan-rate-display" className="mt-2 flex items-center gap-1 text-xs text-[#c2c1bc]">
              {rateText}
              <button type="button" aria-label="Flip rate" onClick={() => setRateFlipped(!rateFlipped)} className="hover:text-white cursor-pointer">
                <ArrowLeftRight className="h-3 w-3" />
              </button>
              {!prime && <span className="ml-auto text-[#78766d]">Fee 0.1%</span>}
            </div>

            {mode === "market" && (
              <div data-tour="order-conditional" className="mt-4">
                <button type="button" onClick={() => setCondOpen(!condOpen)} aria-expanded={condOpen} className="flex w-full items-center justify-between text-sm font-medium text-white cursor-pointer">
                  Conditional orders
                  {condOpen ? <ChevronUp className="h-3.5 w-3.5 text-[#a8a69f]" /> : <ChevronDown className="h-3.5 w-3.5 text-[#a8a69f]" />}
                </button>
                {condOpen &&
                  (walletConnected ? (
                    <div className={`${card} mt-2 space-y-2 py-3`}>
                      {[
                        { label: "Take profit", st: tp, set: setTp, hint: side === "buy" ? "above entry" : "below entry" },
                        { label: "Stop loss", st: sl, set: setSl, hint: side === "buy" ? "below entry" : "above entry" },
                        { label: "Trailing stop loss", st: tsl, set: setTsl, hint: "from peak" },
                      ].map((r) => (
                        <div key={r.label} className="flex items-center gap-2 text-xs">
                          <button type="button" onClick={() => r.set({ ...r.st, on: !r.st.on })} className="flex items-center gap-2 text-[#e8e7e3] cursor-pointer" aria-pressed={r.st.on}>
                            <CheckBox checked={r.st.on} />
                            {r.label}
                          </button>
                          <span className="ml-auto flex items-center gap-1 text-[#78766d]">
                            <input
                              value={r.st.pct}
                              disabled={!r.st.on}
                              onChange={(e) => r.set({ ...r.st, pct: cleanNumber(e.target.value) })}
                              aria-label={`${r.label} percent`}
                              className="w-10 rounded-md border border-white/[0.1] bg-transparent px-1 py-0.5 text-right text-white disabled:opacity-40 focus:outline-none"
                            />
                            % {r.hint}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className={`${card} mt-2`}>
                      <div className="flex items-center gap-2 text-sm font-medium text-white">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#262113] text-[#f2d363]">
                          <Wallet className="h-3.5 w-3.5" />
                        </span>
                        Titan embedded wallet
                      </div>
                      <p className="mt-1.5 text-xs leading-4 text-[#a8a69f]">
                        Conditional orders need a Titan wallet to hold your tokens until your price is hit. Your keys stay yours - withdraw any time.
                      </p>
                      <button type="button" onClick={onConnect} className="mt-2 text-xs text-[#78766d] hover:text-[#f2d363] cursor-pointer">
                        Connect a wallet to set one up.
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </>
        )}
      </div>

      <button
        type="button"
        data-companion="titan-swap-review"
        data-tour="order-submit"
        onClick={submit}
        disabled={walletConnected && (qty <= 0 || insufficient || pending)}
        className={`mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full text-base font-medium transition-colors cursor-pointer disabled:cursor-not-allowed ${
          !walletConnected
            ? "bg-[#f2d363] text-[#0d0d0c] hover:bg-[#ffe175]"
            : qty <= 0 || insufficient
              ? "bg-[#2b2927] text-[#78766d]"
              : side === "buy"
                ? "bg-[#00d692] text-[#0d0d0c] hover:bg-[#20e6a6]"
                : "bg-[#f34f6a] text-white hover:bg-[#fb7185]"
        }`}
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        {pending ? "Confirming (simulated)…" : actionLabel}
      </button>
      {walletConnected && <p className="mt-2 text-center text-[11px] text-[#78766d]">Simulated: no transaction is signed or sent.</p>}
    </aside>
  );
}

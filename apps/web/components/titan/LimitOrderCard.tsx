"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, Check, ChevronDown } from "lucide-react";
import { useTitan, formatLimitPrice } from "@/lib/products/titan/state";
import { TITAN_TOKENS } from "@/lib/products/titan/tokens";
import { useGuidedField } from "@/components/companion/CompanionProvider";
import type { LimitExpiry } from "@/lib/products/titan/types";
import { PairIcons, TokenIcon } from "./spot/TokenIcon";
import { FieldBox, PrimaryButton, cleanNumber } from "./spot/ui";
import { formatAmount } from "./spot/token-meta";
import { OpenOrders } from "./spot/OpenOrders";

/*
 * Titan Limit (Beta), inline on the spot page like the live site.
 * Rules (docs: getting-started/titan-limit-orders): limit orders run on specific pairs,
 * a buy can't be priced above market (a sell not below), and the order must be worth $10+.
 */

/** Pairs offered in the selector; only pairs whose tokens exist in TITAN_TOKENS are shown. */
const LIMIT_PAIRS = ["SOL/USDC", "SOL/USDT", "JitoSOL/SOL", "cbBTC/USDC", "WBTC/USDC", "ETH/USDC", "JUP/USDC", "BONK/USDC", "JLP/USDC"];

const EXPIRIES: { key: LimitExpiry; label: string }[] = [
  { key: "custom", label: "Custom" },
  { key: "7d", label: "7D" },
  { key: "1d", label: "1D" },
  { key: "1h", label: "1H" },
  { key: "never", label: "Never" },
];

function bySymbol(sym: string) {
  return Object.values(TITAN_TOKENS).find((t) => t.symbol === sym);
}

export function LimitOrderCard() {
  const {
    limitOrder,
    setLimitPair,
    setLimitSide,
    setLimitPrice,
    setLimitQuantity,
    setLimitExpiry,
    walletConnected,
    setWalletModalOpen,
    addOrder,
    getUserBalance,
  } = useTitan();

  const { baseToken: base, quoteToken: quote, side, marketPrice } = limitOrder;
  const onPrice = useGuidedField("titan-limit-price-input", limitOrder.limitPrice, (v) => setLimitPrice(cleanNumber(v)));
  const onQty = useGuidedField("titan-limit-quantity-input", limitOrder.quantity, (v) => setLimitQuantity(cleanNumber(v)));

  const [pairOpen, setPairOpen] = useState(false);
  const [qtyInQuote, setQtyInQuote] = useState(false);
  const [quoteQty, setQuoteQty] = useState("");
  const [customHours, setCustomHours] = useState("24");
  const pairRef = useRef<HTMLDivElement>(null);

  const pairs = useMemo(
    () => LIMIT_PAIRS.filter((p) => p.split("/").every((s) => bySymbol(s))),
    [],
  );

  useEffect(() => {
    if (!pairOpen) return;
    const close = (e: MouseEvent) => {
      if (!pairRef.current?.contains(e.target as Node)) setPairOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [pairOpen]);

  const price = parseFloat(limitOrder.limitPrice) || 0;
  const qty = parseFloat(limitOrder.quantity) || 0;
  const diffPct = marketPrice > 0 && price > 0 ? ((price - marketPrice) / marketPrice) * 100 : 0;
  // Buying under market / selling over market is the favourable direction.
  const favourable = side === "buy" ? diffPct < 0 : diffPct > 0;

  const available = side === "buy" ? getUserBalance(quote.symbol) : getUserBalance(base.symbol);
  const availableSym = side === "buy" ? quote.symbol : base.symbol;
  const orderValue = qty * price; // in quote token
  const deposit = side === "buy" ? orderValue : qty;
  const insufficient = walletConnected && qty > 0 && deposit > available + 1e-12;
  const error = limitOrder.validationError ?? (insufficient ? `Insufficient ${availableSym} balance` : undefined);
  const canPlace = walletConnected && limitOrder.isValid && !insufficient;

  const fillPct = (pct: number) => {
    if (!walletConnected) {
      setWalletModalOpen(true);
      return;
    }
    const baseQty = side === "buy" ? (price > 0 ? (available * pct) / price : 0) : available * pct;
    const v = formatAmount(baseQty, base.decimals > 6 ? 6 : base.decimals);
    onQty(v);
    setQuoteQty(formatAmount(baseQty * price, 2));
  };

  const place = () => {
    if (!walletConnected) {
      setWalletModalOpen(true);
      return;
    }
    if (!canPlace) return;
    const expiryLabel = limitOrder.expiry === "custom" ? `${customHours}h` : EXPIRIES.find((e) => e.key === limitOrder.expiry)?.label;
    addOrder({
      kind: "limit",
      pair: `${base.symbol}/${quote.symbol}`,
      side,
      price: limitOrder.limitPrice,
      amount: limitOrder.quantity,
      type: "LIMIT",
      status: "Open · 0% filled",
      detail: `${limitOrder.quantity} ${base.symbol} @ ${limitOrder.limitPrice} ${quote.symbol} · expiry ${expiryLabel}`,
      deposit: { symbol: availableSym, amount: deposit },
    });
    setLimitQuantity("");
    setQuoteQty("");
  };

  return (
    <div data-companion="titan-limit-form" className="flex flex-col gap-2">
      {/* Pair selector */}
      <div ref={pairRef} className="relative">
        <button
          type="button"
          data-companion="titan-limit-pair"
          onClick={() => setPairOpen((v) => !v)}
          className="flex h-[58px] w-full items-center gap-2 rounded-2xl border border-[#33312e] bg-[#151513] px-4 text-left hover:border-[#3b3935]"
        >
          <PairIcons base={base} quote={quote} />
          <span className="text-base font-medium text-white">
            {base.symbol} / {quote.symbol}
          </span>
          <ChevronDown className={`ml-auto h-4 w-4 text-[#c2c1bc] transition-transform ${pairOpen ? "rotate-180" : ""}`} />
        </button>
        {pairOpen && (
          <ul className="absolute left-0 right-0 top-[62px] z-20 rounded-2xl border border-[#33312e] bg-[#151513] p-1.5 shadow-2xl">
            {pairs.map((p) => {
              const [b, q] = p.split("/") as [string, string];
              return (
                <li key={p}>
                  <button
                    type="button"
                    onClick={() => {
                      setLimitPair(p);
                      const bt = bySymbol(b)!;
                      const qt = bySymbol(q)!;
                      setLimitPrice(formatLimitPrice(bt.usdPrice / (qt.usdPrice || 1)));
                      setLimitQuantity("");
                      setQuoteQty("");
                      setPairOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-white hover:bg-white/5"
                  >
                    <PairIcons base={bySymbol(b)!} quote={bySymbol(q)!} size={20} />
                    {b} / {q}
                    {limitOrder.pair === p && <Check className="ml-auto h-4 w-4 text-[#f2d363]" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Buy / Sell */}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          data-companion="titan-limit-side-buy"
          onClick={() => setLimitSide("buy")}
          className={`h-11 rounded-2xl text-base font-medium transition-colors ${
            side === "buy" ? "bg-[#00d692]/10 text-[#00d692]" : "bg-[#151513] text-[#78766d] hover:text-[#c2c1bc]"
          }`}
        >
          Buy {base.symbol}
        </button>
        <button
          type="button"
          data-companion="titan-limit-side-sell"
          onClick={() => setLimitSide("sell")}
          className={`h-11 rounded-2xl text-base font-medium transition-colors ${
            side === "sell" ? "bg-[#f34f6a]/10 text-[#f34f6a]" : "bg-[#151513] text-[#78766d] hover:text-[#c2c1bc]"
          }`}
        >
          Sell {base.symbol}
        </button>
      </div>

      {/* Limit price */}
      <FieldBox className="h-[106px] !py-[17px]">
        <div className="flex items-center justify-between">
          <p className="text-sm text-[#a8a69f]">Limit price</p>
          <span
            data-companion="titan-limit-diff"
            className={`text-sm font-medium ${Math.abs(diffPct) < 0.005 ? "text-[#a8a69f]" : favourable ? "text-[#00d692]" : "text-[#f34f6a]"}`}
          >
            {diffPct > 0 ? "+" : ""}
            {diffPct.toFixed(2)}%
          </span>
        </div>
        <div className="mt-3 flex items-end gap-1">
          <input
            data-companion="titan-limit-price-input"
            inputMode="decimal"
            value={limitOrder.limitPrice}
            onChange={(e) => onPrice(e.target.value)}
            placeholder="0"
            size={Math.max(1, limitOrder.limitPrice.length)}
            className="h-10 min-w-0 max-w-[260px] bg-transparent text-[32px] font-medium leading-10 text-white placeholder-[#78766d] caret-[#f2d363] outline-none"
          />
          <span className="text-[32px] font-medium leading-10 text-[#c2c1bc]">{quote.symbol}</span>
          <p className="ml-auto pb-1 text-sm text-[#78766d]">
            Market:{" "}
            <button
              type="button"
              data-companion="titan-limit-market-ref"
              onClick={() => onPrice(formatLimitPrice(marketPrice))}
              className="font-medium text-[#f2d363] hover:underline"
            >
              ~{formatLimitPrice(marketPrice, 4)}
            </button>
          </p>
        </div>
      </FieldBox>

      {/* Quantity */}
      <FieldBox className="h-[106px] !py-[17px]">
        <label className="text-sm text-[#a8a69f]" htmlFor="titan-limit-qty">
          Quantity to {side === "buy" ? "Buy" : "Sell"}
        </label>
        <div className="mt-3 flex items-end gap-1">
          <input
            id="titan-limit-qty"
            data-companion="titan-limit-quantity-input"
            inputMode="decimal"
            value={qtyInQuote ? quoteQty : limitOrder.quantity}
            onChange={(e) => {
              if (qtyInQuote) {
                const v = cleanNumber(e.target.value);
                setQuoteQty(v);
                onQty(price > 0 && v ? formatAmount((parseFloat(v) || 0) / price, 9) : "");
              } else {
                onQty(e.target.value);
              }
            }}
            placeholder="0"
            size={Math.max(1, (qtyInQuote ? quoteQty : limitOrder.quantity).length)}
            className="h-10 min-w-0 max-w-[260px] bg-transparent text-[32px] font-medium leading-10 text-white placeholder-[#c2c1bc] caret-[#f2d363] outline-none"
          />
          <span className="text-[32px] font-medium leading-10 text-[#c2c1bc]">{qtyInQuote ? quote.symbol : base.symbol}</span>
          <div className="ml-auto flex items-center gap-1 pb-1 text-sm font-semibold text-[#f2d363]">
            <button type="button" data-companion="titan-limit-max" onClick={() => fillPct(1)} className="hover:underline">
              Max
            </button>
            <span className="h-1 w-1 rounded-full bg-[#3b3935]" />
            <button type="button" onClick={() => fillPct(0.5)} className="hover:underline">
              50%
            </button>
            <span className="h-1 w-1 rounded-full bg-[#3b3935]" />
            <button type="button" onClick={() => fillPct(0.25)} className="hover:underline">
              25%
            </button>
            <button
              type="button"
              aria-label={`Enter quantity in ${qtyInQuote ? base.symbol : quote.symbol}`}
              onClick={() => {
                setQtyInQuote((v) => !v);
                setQuoteQty(qty > 0 ? formatAmount(qty * price, 2) : "");
              }}
              className="ml-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#33312e] bg-[#33312e] text-[#78766d] hover:text-white"
            >
              <ArrowUpDown className="h-3 w-3" />
            </button>
          </div>
        </div>
      </FieldBox>

      {/* Available / order value */}
      <div className="mt-2 space-y-1.5 rounded-2xl border border-[#33312e] px-4 py-[17px]">
        <div className="flex items-center justify-between text-sm">
          <p className="text-[#a8a69f]">Available to trade</p>
          <p className="flex items-center gap-1 font-medium text-white">
            {walletConnected ? formatAmount(available) : "-"}
            <TokenIcon token={side === "buy" ? quote : base} size={14} />
            <span className="text-[#a8a69f]">{availableSym}</span>
          </p>
        </div>
        <div className="flex items-center justify-between text-sm">
          <p className="text-[#a8a69f]">Order value</p>
          <p className="flex items-center gap-1 font-medium text-white">
            {qty > 0 && price > 0 ? formatAmount(orderValue, 4) : "-"}
            <TokenIcon token={quote} size={14} />
            <span className="text-[#a8a69f]">{quote.symbol}</span>
          </p>
        </div>
      </div>

      {/* Inline validation ($10 minimum, price vs market) */}
      <div data-companion="titan-limit-min-validation" className="empty:hidden">
        {error ? (
          <p role="alert" className="px-1 text-sm text-[#f34f6a]">
            {error}
          </p>
        ) : limitOrder.isValid ? (
          <p className="px-1 text-sm text-[#00d692]">Meets the $10 minimum order value</p>
        ) : null}
      </div>

      {/* Expiry */}
      <div className="mt-2 flex items-center justify-between">
        <p className="text-base font-medium text-white">Expiry</p>
        <div data-companion="titan-limit-expiry-select" className="flex items-center gap-1">
          {limitOrder.expiry === "custom" && (
            <label className="mr-1 flex items-center gap-1 text-sm text-[#a8a69f]">
              <input
                aria-label="Custom expiry in hours"
                value={customHours}
                onChange={(e) => setCustomHours(cleanNumber(e.target.value).replace(".", ""))}
                className="h-8 w-12 rounded-full border border-[#33312e] bg-[#151513] text-center text-sm text-white outline-none focus:border-[#f2d363]"
              />
              h
            </label>
          )}
          {EXPIRIES.map((e) => (
            <button
              key={e.key}
              type="button"
              onClick={() => setLimitExpiry(e.key)}
              className={`h-8 rounded-full px-3 text-sm font-medium transition-colors ${
                limitOrder.expiry === e.key ? "bg-[#2b2927] text-white" : "text-[#c2c1bc] hover:text-white"
              }`}
            >
              {e.label}
            </button>
          ))}
        </div>
      </div>

      <PrimaryButton
        data-companion="titan-limit-submit"
        className="mt-2"
        disabled={walletConnected && !canPlace}
        onClick={place}
      >
        {!walletConnected
          ? "Connect Wallet"
          : canPlace
          ? `Place ${side === "buy" ? "Buy" : "Sell"} order`
          : qty <= 0
          ? "Enter a quantity"
          : error ?? "Place order"}
      </PrimaryButton>
      <p className="text-center text-xs text-[#78766d]">10 bps fee · refundable rent · simulated, nothing is signed</p>

      <OpenOrders kind="limit" />
    </div>
  );
}

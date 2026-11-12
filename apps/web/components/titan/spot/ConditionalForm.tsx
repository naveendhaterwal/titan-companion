"use client";

import { useMemo, useState } from "react";
import { useTitan, formatLimitPrice } from "@/lib/products/titan/state";
import { formatUsd } from "@/lib/products/titan/tokens";
import { isStableToken } from "@/lib/products/titan/mock-quotes";
import { PairFields } from "./PairFields";
import { FieldBox, InlineError, PrimaryButton, Segmented, SummaryRow, cleanNumber } from "./ui";
import { formatAmount } from "./token-meta";
import { OpenOrders } from "./OpenOrders";

/*
 * Conditional orders, per docs special-order-types/order-types/{stop-loss-take-profit,oco,trailing}:
 *  - stop_loss fires when price <= triggerPrice; take_profit when price >= triggerPrice
 *  - OCO: one deposit, stopLossPrice strictly < takeProfitPrice, first leg to fire cancels the other
 *  - priceBasis "pair" (output per 1 input, default) or "usd" (USD per 1 input); "usd" is
 *    rejected with a stablecoin input
 *  - trailingStopBps 1–9999 (stop-loss, take-profit, or the OCO stop-loss leg)
 *  - minOutputAmount optional; on a stop-loss it can't exceed the output implied by the trigger
 *  - the $10 minimum applies to the full amount
 */

type Kind = "stop_loss" | "take_profit" | "oco";
type Basis = "pair" | "usd";

export function ConditionalForm({ onPick }: { onPick: (side: "in" | "out") => void }) {
  const { inputToken, outputToken, getUserBalance, addOrder, showToast } = useTitan();
  const [kind, setKind] = useState<Kind>("stop_loss");
  const [basis, setBasis] = useState<Basis>("pair");
  const [amount, setAmount] = useState("");
  const [trigger, setTrigger] = useState("");
  const [tp, setTp] = useState("");
  const [sl, setSl] = useState("");
  const [trailing, setTrailing] = useState(false);
  const [trailPct, setTrailPct] = useState("5");
  const [minOut, setMinOut] = useState("");
  const [expiry, setExpiry] = useState<"never" | "1d" | "7d" | "30d">("never");
  const [touched, setTouched] = useState(false);

  const current = basis === "usd" ? inputToken.usdPrice : inputToken.usdPrice / (outputToken.usdPrice || 1);
  const unit = basis === "usd" ? "USD" : outputToken.symbol;
  const amountNum = parseFloat(amount) || 0;
  const notional = amountNum * inputToken.usdPrice;
  const trailBps = Math.round((parseFloat(trailPct) || 0) * 100);

  const error = useMemo(() => {
    const trig = parseFloat(trigger) || 0;
    const tpN = parseFloat(tp) || 0;
    const slN = parseFloat(sl) || 0;
    if (inputToken.mint === outputToken.mint) return "Sell and buy tokens must be different";
    if (basis === "usd" && isStableToken(inputToken)) return "USD price basis isn't allowed with a stablecoin input; use Pair";
    if (amountNum <= 0) return "Enter an amount";
    if (notional < 10) return `Order must be worth at least $10 (now ${formatUsd(notional)})`;
    if (kind !== "oco") {
      if (trig <= 0) return "Enter a trigger price";
      if (kind === "stop_loss" && trig >= current) return `Stop-loss trigger must be below the current price (${formatLimitPrice(current, 6)} ${unit})`;
      if (kind === "take_profit" && trig <= current) return `Take-profit trigger must be above the current price (${formatLimitPrice(current, 6)} ${unit})`;
    } else {
      if (tpN <= 0 || slN <= 0) return "Enter both a take-profit and a stop-loss price";
      if (slN >= tpN) return "Stop-loss price must be strictly less than take-profit price";
      if (slN >= current || tpN <= current) return "The current price must sit between the stop-loss and take-profit prices";
    }
    if (trailing && (trailBps < 1 || trailBps > 9999)) return "Trailing distance must be between 0.01% and 99.99%";
    const minOutN = parseFloat(minOut) || 0;
    if (kind === "stop_loss" && minOutN > 0 && !trailing) {
      // Output implied by the trigger, in output tokens.
      const triggerUsd = basis === "usd" ? trig : trig * outputToken.usdPrice;
      const implied = (amountNum * triggerUsd) / (outputToken.usdPrice || 1);
      if (minOutN > implied) return `Min output is above what the stop can fill at (~${formatAmount(implied)} ${outputToken.symbol})`;
    }
    if (amountNum > getUserBalance(inputToken.symbol)) return `Insufficient ${inputToken.symbol} balance`;
    return null;
  }, [inputToken, outputToken, basis, amountNum, notional, kind, trigger, tp, sl, current, unit, trailing, trailBps, minOut, getUserBalance]);

  const preset = (set: (v: string) => void, pct: number) => set(formatLimitPrice(current * (1 + pct / 100), 6));

  const priceField = (label: string, value: string, set: (v: string) => void, id: string, presets: number[]) => (
    <FieldBox className="!py-3.5">
      <div className="flex items-center justify-between">
        <label className="text-sm text-[#a8a69f]" htmlFor={id}>
          {label}
        </label>
        <div className="flex gap-2 text-xs font-semibold text-[#f2d363]">
          {presets.map((p) => (
            <button key={p} type="button" onClick={() => preset(set, p)} className="hover:underline">
              {p > 0 ? "+" : ""}
              {p}%
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex items-end gap-1">
        <input
          id={id}
          data-companion={id}
          inputMode="decimal"
          value={value}
          onChange={(e) => set(cleanNumber(e.target.value))}
          placeholder="0"
          className="h-9 min-w-0 flex-1 bg-transparent text-2xl font-medium text-white placeholder-[#78766d] caret-[#f2d363] outline-none"
        />
        <span className="pb-1 text-base text-[#c2c1bc]">{unit}</span>
      </div>
    </FieldBox>
  );

  const submit = () => {
    setTouched(true);
    if (error) return;
    const label = kind === "stop_loss" ? "STOP-LOSS" : kind === "take_profit" ? "TAKE-PROFIT" : "OCO";
    const prices = kind === "oco" ? `TP ${tp} / SL ${sl}` : `trigger ${trigger}`;
    addOrder({
      kind: "conditional",
      type: trailing ? `${label} · trailing ${trailPct}%` : label,
      side: "sell",
      pair: `${inputToken.symbol}/${outputToken.symbol}`,
      price: kind === "oco" ? sl : trigger,
      amount,
      status: trailing && kind === "take_profit" ? "Waiting to arm" : "Watching",
      detail: `${amount} ${inputToken.symbol} · ${prices} ${unit} (${basis}) · expiry ${expiry}`,
      deposit: { symbol: inputToken.symbol, amount: amountNum },
    });
    showToast(`${label} order created (simulated)`, "success");
    setAmount("");
    setTouched(false);
  };

  const trigNum = parseFloat(kind === "oco" ? sl : trigger) || 0;
  const trailNote =
    kind === "take_profit"
      ? `Arms at the trigger, then fills if price falls ${trailPct}% from its high.`
      : `Trigger ratchets up with new highs, staying ${trailPct}% below the peak.`;

  return (
    <div className="flex flex-col gap-2" data-companion="titan-conditional-form">
      <div className="flex items-center justify-between">
        <Segmented
          data-companion="titan-conditional-type"
          value={kind}
          onChange={setKind}
          options={[
            { value: "stop_loss", label: "Stop-loss" },
            { value: "take_profit", label: "Take-profit" },
            { value: "oco", label: "OCO" },
          ]}
        />
        <Segmented
          size="sm"
          value={basis}
          onChange={setBasis}
          options={[
            { value: "pair", label: "Pair" },
            { value: "usd", label: "USD" },
          ]}
        />
      </div>

      <PairFields label="Sell" amount={amount} onAmount={setAmount} onPick={onPick} idPrefix="titan-conditional" />

      <p className="mt-1 px-1 text-sm text-[#a8a69f]">
        Current price: <span className="font-medium text-white">{formatLimitPrice(current, 6)} {unit}</span> per {inputToken.symbol}
      </p>

      {kind === "stop_loss" && priceField("Stop-loss trigger (sells at or below)", trigger, setTrigger, "titan-conditional-trigger", [-5, -10, -20])}
      {kind === "take_profit" && priceField("Take-profit trigger (sells at or above)", trigger, setTrigger, "titan-conditional-trigger", [5, 10, 20])}
      {kind === "oco" && (
        <>
          {priceField("Take-profit price", tp, setTp, "titan-conditional-tp", [5, 10, 20])}
          {priceField("Stop-loss price", sl, setSl, "titan-conditional-sl", [-5, -10, -20])}
        </>
      )}

      <FieldBox className="!py-3">
        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-white">
            <input
              type="checkbox"
              data-companion="titan-conditional-trailing"
              checked={trailing}
              onChange={(e) => setTrailing(e.target.checked)}
              className="h-4 w-4 accent-[#f2d363]"
            />
            Trailing {kind === "oco" ? "(stop-loss leg)" : ""}
          </label>
          {trailing && (
            <div className="flex items-center gap-1 text-sm text-[#a8a69f]">
              <input
                aria-label="Trailing distance percent"
                value={trailPct}
                onChange={(e) => setTrailPct(cleanNumber(e.target.value))}
                className="h-8 w-16 rounded-full border border-[#33312e] bg-[#20201d] text-center text-white outline-none focus:border-[#f2d363]"
              />
              %
            </div>
          )}
        </div>
        {trailing && <p className="mt-1 text-xs text-[#a8a69f]">{trailNote}</p>}
      </FieldBox>

      <FieldBox className="!py-3">
        <label className="text-sm text-[#a8a69f]" htmlFor="titan-conditional-min-out">
          Min output (optional)
        </label>
        <div className="mt-1 flex items-center gap-2">
          <input
            id="titan-conditional-min-out"
            inputMode="decimal"
            value={minOut}
            onChange={(e) => setMinOut(cleanNumber(e.target.value))}
            placeholder="0"
            className="h-8 min-w-0 flex-1 bg-transparent text-xl font-medium text-white placeholder-[#78766d] outline-none"
          />
          <span className="text-sm text-[#a8a69f]">{outputToken.symbol}</span>
        </div>
      </FieldBox>

      <div className="mt-2 flex items-center justify-between">
        <p className="text-base font-medium text-white">Expiry</p>
        <Segmented
          value={expiry}
          onChange={setExpiry}
          options={[
            { value: "1d", label: "1D" },
            { value: "7d", label: "7D" },
            { value: "30d", label: "30D" },
            { value: "never", label: "Never" },
          ]}
        />
      </div>

      <div className="mt-2 space-y-1.5 rounded-2xl border border-[#33312e] px-4 py-3.5">
        <SummaryRow label="Order value">{amountNum > 0 ? formatUsd(notional) : "-"}</SummaryRow>
        <SummaryRow label={kind === "oco" ? "Stop-loss distance" : "Trigger distance"}>
          {trigNum > 0 ? `${(((trigNum - current) / current) * 100).toFixed(2)}%` : "-"}
        </SummaryRow>
        <SummaryRow label="Minimum order">$10.00</SummaryRow>
      </div>

      {error && (touched || amountNum > 0) && <InlineError data-companion="titan-conditional-error">{error}</InlineError>}

      <PrimaryButton data-companion="titan-conditional-submit" className="mt-2" onClick={submit} disabled={touched && !!error}>
        Place {kind === "stop_loss" ? "stop-loss" : kind === "take_profit" ? "take-profit" : "OCO"} order
      </PrimaryButton>
      <p className="text-center text-xs text-[#78766d]">Simulated: nothing is signed or sent.</p>

      <OpenOrders kind="conditional" title="Active conditional orders" />
    </div>
  );
}

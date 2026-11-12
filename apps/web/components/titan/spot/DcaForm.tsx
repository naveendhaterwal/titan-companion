"use client";

import { useState } from "react";
import { useTitan } from "@/lib/products/titan/state";
import { formatUsd } from "@/lib/products/titan/tokens";
import { PairFields } from "./PairFields";
import { FieldBox, InlineError, PrimaryButton, Segmented, SummaryRow, cleanNumber } from "./ui";
import { formatAmount } from "./token-meta";
import { OpenOrders } from "./OpenOrders";

/*
 * DCA, per docs special-order-types/order-types/dca:
 *   totalAmount is deposited once; amountPerCycle is swapped every cycleFrequencySeconds.
 *   amountPerCycle must be worth >= $10; cycleFrequencySeconds >= 60; inputMint != outputMint;
 *   minOutputPerCycle / maxOutputPerCycle (optional) skip a cycle whose quote is outside the band;
 *   startAt / expiresAt optional.
 */

const UNITS = { minute: 60, hour: 3600, day: 86400, week: 604800 } as const;
type Unit = keyof typeof UNITS;
const MIN_NOTIONAL_USD = 10;
const MIN_FREQUENCY_S = 60;

export function DcaForm({ onPick }: { onPick: (side: "in" | "out") => void }) {
  const { inputToken, outputToken, getUserBalance, addOrder, showToast } = useTitan();
  const [total, setTotal] = useState("");
  const [every, setEvery] = useState("1");
  const [unit, setUnit] = useState<Unit>("day");
  const [orders, setOrders] = useState("5");
  const [minOut, setMinOut] = useState("");
  const [maxOut, setMaxOut] = useState("");
  const [start, setStart] = useState<"now" | "1h" | "1d">("now");
  const [expiry, setExpiry] = useState<"never" | "30d" | "90d">("never");
  const [touched, setTouched] = useState(false);

  const totalNum = parseFloat(total) || 0;
  const ordersNum = Math.floor(parseFloat(orders) || 0);
  const perCycle = ordersNum > 0 ? totalNum / ordersNum : 0;
  const perCycleUsd = perCycle * inputToken.usdPrice;
  const freqS = (parseFloat(every) || 0) * UNITS[unit];
  const minOutNum = parseFloat(minOut) || 0;
  const maxOutNum = parseFloat(maxOut) || 0;
  const estOutPerCycle = perCycle * (inputToken.usdPrice / (outputToken.usdPrice || 1));
  const balance = getUserBalance(inputToken.symbol);

  let error: string | null = null;
  if (inputToken.mint === outputToken.mint) error = "Sell and buy tokens must be different";
  else if (totalNum <= 0) error = "Enter a total amount";
  else if (ordersNum < 2) error = "Number of orders must be at least 2";
  else if (freqS < MIN_FREQUENCY_S) error = "Frequency must be at least 60 seconds";
  else if (perCycleUsd < MIN_NOTIONAL_USD)
    error = `Each order must be worth at least $10 (now ${formatUsd(perCycleUsd)} per order)`;
  else if (minOutNum > 0 && maxOutNum > 0 && minOutNum >= maxOutNum) error = "Min output per cycle must be below max output";
  else if (totalNum > balance) error = `Insufficient ${inputToken.symbol} balance`;

  const durationS = freqS * Math.max(0, ordersNum - 1);
  const durationLabel =
    durationS >= 86400 ? `${(durationS / 86400).toFixed(durationS % 86400 ? 1 : 0)} days` : durationS >= 3600 ? `${(durationS / 3600).toFixed(1)} hours` : `${Math.round(durationS / 60)} min`;

  const submit = () => {
    setTouched(true);
    if (error) return;
    addOrder({
      kind: "dca",
      type: "DCA",
      side: "buy",
      pair: `${inputToken.symbol}/${outputToken.symbol}`,
      price: "market",
      amount: total,
      status: `Active · 0/${ordersNum} cycles`,
      detail: `${formatAmount(perCycle)} ${inputToken.symbol} every ${every} ${unit}${parseFloat(every) === 1 ? "" : "s"} × ${ordersNum}`,
      deposit: { symbol: inputToken.symbol, amount: totalNum },
    });
    showToast(`DCA order created: ${ordersNum} orders of ${formatAmount(perCycle)} ${inputToken.symbol} (simulated)`, "success");
    setTotal("");
    setTouched(false);
  };

  const numInput = (value: string, set: (v: string) => void, label: string, id: string, suffix?: string) => (
    <FieldBox className="flex-1 !py-3">
      <label className="text-sm text-[#a8a69f]" htmlFor={id}>
        {label}
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          id={id}
          data-companion={id}
          inputMode="decimal"
          value={value}
          onChange={(e) => set(cleanNumber(e.target.value))}
          placeholder="0"
          className="h-8 min-w-0 flex-1 bg-transparent text-xl font-medium text-white placeholder-[#78766d] outline-none"
        />
        {suffix && <span className="text-sm text-[#a8a69f]">{suffix}</span>}
      </div>
    </FieldBox>
  );

  return (
    <div className="flex flex-col gap-2" data-companion="titan-dca-form">
      <PairFields label="Total amount" amount={total} onAmount={setTotal} onPick={onPick} idPrefix="titan-dca" />

      <div className="mt-2 flex gap-2">
        <FieldBox className="flex-1 !py-3">
          <label className="text-sm text-[#a8a69f]" htmlFor="titan-dca-every">
            Every
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id="titan-dca-every"
              data-companion="titan-dca-every"
              inputMode="numeric"
              value={every}
              onChange={(e) => setEvery(cleanNumber(e.target.value))}
              className="h-8 w-12 bg-transparent text-xl font-medium text-white outline-none"
            />
            <select
              aria-label="Interval unit"
              data-companion="titan-dca-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as Unit)}
              className="ml-auto rounded-full border border-[#33312e] bg-[#20201d] px-3 py-1 text-sm text-white outline-none"
            >
              {Object.keys(UNITS).map((u) => (
                <option key={u} value={u}>
                  {u[0]!.toUpperCase() + u.slice(1)}
                  {parseFloat(every) === 1 ? "" : "s"}
                </option>
              ))}
            </select>
          </div>
        </FieldBox>
        {numInput(orders, (v) => setOrders(v.replace(".", "")), "Over", "titan-dca-orders", "orders")}
      </div>

      <div className="flex gap-2">
        {numInput(minOut, setMinOut, "Min output per cycle (optional)", "titan-dca-min-out", outputToken.symbol)}
        {numInput(maxOut, setMaxOut, "Max output per cycle (optional)", "titan-dca-max-out", outputToken.symbol)}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <p className="text-base font-medium text-white">Start</p>
        <Segmented
          value={start}
          onChange={setStart}
          options={[
            { value: "now", label: "Now" },
            { value: "1h", label: "In 1H" },
            { value: "1d", label: "In 1D" },
          ]}
        />
      </div>
      <div className="flex items-center justify-between">
        <p className="text-base font-medium text-white">Expiry</p>
        <Segmented
          value={expiry}
          onChange={setExpiry}
          options={[
            { value: "30d", label: "30D" },
            { value: "90d", label: "90D" },
            { value: "never", label: "Never" },
          ]}
        />
      </div>

      <div className="mt-2 space-y-1.5 rounded-2xl border border-[#33312e] px-4 py-3.5">
        <SummaryRow label="Sell per order">
          {perCycle > 0 ? `${formatAmount(perCycle)} ${inputToken.symbol} (${formatUsd(perCycleUsd)})` : "-"}
        </SummaryRow>
        <SummaryRow label="Est. receive per order">
          {perCycle > 0 ? `~${formatAmount(estOutPerCycle)} ${outputToken.symbol}` : "-"}
        </SummaryRow>
        <SummaryRow label="Runs for">{ordersNum >= 2 && freqS > 0 ? `~${durationLabel}` : "-"}</SummaryRow>
        <SummaryRow label="Minimum per order">$10.00</SummaryRow>
      </div>

      {error && (touched || totalNum > 0) && <InlineError data-companion="titan-dca-error">{error}</InlineError>}

      <PrimaryButton data-companion="titan-dca-submit" className="mt-2" onClick={submit} disabled={touched && !!error}>
        Place DCA order
      </PrimaryButton>
      <p className="text-center text-xs text-[#78766d]">Simulated: funds move to the embedded wallet in this demo only.</p>

      <OpenOrders kind="dca" title="Active DCA orders" />
    </div>
  );
}

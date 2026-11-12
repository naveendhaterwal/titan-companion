"use client";

import { useState } from "react";
import { useTitan } from "@/lib/products/titan/state";
import { formatUsd } from "@/lib/products/titan/tokens";
import { generateTitanQuote } from "@/lib/products/titan/mock-quotes";
import { PairFields } from "./PairFields";
import { InlineError, PrimaryButton, SummaryRow } from "./ui";
import { formatAmount } from "./token-meta";
import { OpenOrders } from "./OpenOrders";

/*
 * Slice Orders, per docs special-order-types/order-types/slice:
 *  - one deposit of `amount`, split into `executions` (2–15) near-equal, not identical slices
 *  - minGapSeconds 0–30 (a floor between sends, not a schedule)
 *  - the $10 floor applies per slice
 *  - at most 1 active/executing Slice Order per user (409 ACTIVE_BURST_EXISTS)
 *  - no cancel, pause, modify or retry once confirmed
 */

const MIN_EXEC = 2;
const MAX_EXEC = 15;
const MAX_GAP = 30;

/** Deterministic near-equal split whose slices deliberately differ a little. */
export function splitSlices(total: number, n: number): number[] {
  const weights = Array.from({ length: n }, (_, i) => 1 + (((i * 7919) % 11) - 5) / 200);
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => (total * w) / sum);
}

export function SliceForm({ onPick }: { onPick: (side: "in" | "out") => void }) {
  const { inputToken, outputToken, getUserBalance, addOrder, updateOrder, adjustBalance, orders, showToast, dart, prime } = useTitan();
  const [amount, setAmount] = useState("");
  const [executions, setExecutions] = useState(5);
  const [gap, setGap] = useState(0);
  const [touched, setTouched] = useState(false);

  const amountNum = parseFloat(amount) || 0;
  const perSlice = amountNum / executions;
  const perSliceUsd = perSlice * inputToken.usdPrice;
  const active = orders.some((o) => o.kind === "slice" && o.status !== "Completed");

  let error: string | null = null;
  if (inputToken.mint === outputToken.mint) error = "Sell and buy tokens must be different";
  else if (amountNum <= 0) error = "Enter an amount";
  else if (perSliceUsd < 10) error = `Each slice must be worth at least $10 (now ${formatUsd(perSliceUsd)} per slice)`;
  else if (amountNum > getUserBalance(inputToken.symbol)) error = `Insufficient ${inputToken.symbol} balance`;
  else if (active) error = "You already have an active Slice Order (limit 1 at a time)";

  const submit = () => {
    setTouched(true);
    if (error) return;
    const inTok = inputToken;
    const outTok = outputToken;
    const n = executions;
    const slices = splitSlices(amountNum, n);
    const id = addOrder({
      kind: "slice",
      type: "SLICE",
      side: "sell",
      pair: `${inTok.symbol}/${outTok.symbol}`,
      price: "market",
      amount,
      status: `Executing 0/${n}`,
      detail: `${amount} ${inTok.symbol} in ${n} slices · min gap ${gap}s`,
      deposit: { symbol: inTok.symbol, amount: amountNum },
      cancellable: false,
    });
    showToast(`Slice Order confirmed: ${n} slices (simulated)`, "success");
    setAmount("");
    setTouched(false);

    // Simulated run: one slice per max(gap, 1)s, each quoted on its own size.
    let received = 0;
    const run = (i: number) => {
      if (i >= n) {
        updateOrder(id, { status: "Completed", detail: `Received ~${formatAmount(received)} ${outTok.symbol} from ${n} slices` });
        showToast(`Slice Order completed: ~${formatAmount(received)} ${outTok.symbol} received (simulated)`, "success");
        return;
      }
      const q = generateTitanQuote(inTok, outTok, String(slices[i]), 50, dart, prime);
      const out = parseFloat(q?.outAmount ?? "0");
      received += out;
      adjustBalance(outTok.symbol, out);
      updateOrder(id, { status: `Executing ${i + 1}/${n}` });
      setTimeout(() => run(i + 1), Math.max(gap, 1) * 1000);
    };
    setTimeout(() => run(0), 800);
  };

  return (
    <div className="flex flex-col gap-2" data-companion="titan-slice-form">
      <PairFields label="Total amount" amount={amount} onAmount={setAmount} onPick={onPick} idPrefix="titan-slice" />

      <div className="mt-2 rounded-2xl border border-[#33312e] bg-[#151513] px-5 py-4">
        <div className="flex items-center justify-between text-sm">
          <label htmlFor="titan-slice-executions" className="text-[#a8a69f]">
            Executions
          </label>
          <span className="font-medium text-white">{executions} slices</span>
        </div>
        <input
          id="titan-slice-executions"
          data-companion="titan-slice-executions"
          type="range"
          min={MIN_EXEC}
          max={MAX_EXEC}
          value={executions}
          onChange={(e) => setExecutions(Number(e.target.value))}
          className="mt-2 w-full accent-[#f2d363]"
        />
        <div className="flex justify-between text-xs text-[#78766d]">
          <span>{MIN_EXEC}</span>
          <span>{MAX_EXEC}</span>
        </div>

        <div className="mt-4 flex items-center justify-between text-sm">
          <label htmlFor="titan-slice-gap" className="text-[#a8a69f]">
            Minimum gap between slices
          </label>
          <span className="font-medium text-white">{gap}s</span>
        </div>
        <input
          id="titan-slice-gap"
          data-companion="titan-slice-gap"
          type="range"
          min={0}
          max={MAX_GAP}
          value={gap}
          onChange={(e) => setGap(Number(e.target.value))}
          className="mt-2 w-full accent-[#f2d363]"
        />
        <div className="flex justify-between text-xs text-[#78766d]">
          <span>0s</span>
          <span>{MAX_GAP}s</span>
        </div>
      </div>

      <div className="mt-2 space-y-1.5 rounded-2xl border border-[#33312e] px-4 py-3.5">
        <SummaryRow label="Per slice">
          {amountNum > 0 ? `~${formatAmount(perSlice)} ${inputToken.symbol} (${formatUsd(perSliceUsd)})` : "-"}
        </SummaryRow>
        <SummaryRow label="Minimum per slice">$10.00</SummaryRow>
        <SummaryRow label="After confirm">No cancel, pause or modify</SummaryRow>
      </div>

      {error && (touched || amountNum > 0) && <InlineError data-companion="titan-slice-error">{error}</InlineError>}

      <PrimaryButton data-companion="titan-slice-submit" className="mt-2" onClick={submit} disabled={touched && !!error}>
        Place Slice order
      </PrimaryButton>
      <p className="text-center text-xs text-[#78766d]">Simulated: slices fill against the hardcoded quote engine.</p>

      <OpenOrders kind="slice" title="Slice orders" />
    </div>
  );
}

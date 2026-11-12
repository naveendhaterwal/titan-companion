"use client";

import { ArrowDown } from "lucide-react";
import type { Token } from "@/lib/products/titan/types";
import { useTitan } from "@/lib/products/titan/state";
import { formatUsd } from "@/lib/products/titan/tokens";
import { FieldBox, TokenButton, cleanNumber } from "./ui";
import { formatAmount } from "./token-meta";

/**
 * Sell amount + Buy token block shared by the DCA, Conditional and Slice forms.
 * The pair is the spot page's pair, so switching tabs keeps the tokens.
 */
export function PairFields({
  label,
  amount,
  onAmount,
  onPick,
  idPrefix,
  buyNote,
}: {
  label: string;
  amount: string;
  onAmount: (v: string) => void;
  onPick: (side: "in" | "out") => void;
  idPrefix: string;
  buyNote?: string;
}) {
  const { inputToken, outputToken, walletConnected, getUserBalance, setInputToken, setOutputToken } = useTitan();
  const balance = getUserBalance(inputToken.symbol);
  const usd = (parseFloat(amount) || 0) * inputToken.usdPrice;

  return (
    <div className="relative flex flex-col gap-2">
      <FieldBox tone="mid" className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-sm text-[#a8a69f]">
          <label htmlFor={`${idPrefix}-amount`}>{label}</label>
          {walletConnected && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f2d363]">
              <button type="button" onClick={() => onAmount(formatAmount(balance / 2, 6))} className="hover:underline">
                50%
              </button>
              <button type="button" onClick={() => onAmount(formatAmount(balance, 6))} className="hover:underline">
                Max
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-3">
          <input
            id={`${idPrefix}-amount`}
            data-companion={`${idPrefix}-amount`}
            inputMode="decimal"
            value={amount}
            onChange={(e) => onAmount(cleanNumber(e.target.value))}
            placeholder="0"
            className="h-10 min-w-0 flex-1 bg-transparent text-[32px] font-medium text-white placeholder-[#a8a69f] caret-[#f2d363] outline-none"
          />
          <TokenButton token={inputToken} tone="mid" onClick={() => onPick("in")} data-companion={`${idPrefix}-sell-token`} />
        </div>
        <div className="flex items-center justify-between text-sm text-[#a8a69f]">
          <p>≈ {formatUsd(usd)}</p>
          <span>Balance: {walletConnected ? `${formatAmount(balance)} ${inputToken.symbol}` : "-"}</span>
        </div>
      </FieldBox>
      <button
        type="button"
        aria-label="Switch tokens"
        onClick={() => {
          const a = inputToken;
          setInputToken(outputToken);
          setOutputToken(a);
        }}
        className="absolute left-1/2 top-[124px] z-10 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-white/[0.07] bg-[#20201d] text-white hover:border-[#f2d363]/60"
      >
        <ArrowDown className="h-4 w-4" />
      </button>
      <FieldBox className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-[#a8a69f]">Buy</p>
          {buyNote && <p className="mt-1 text-sm text-white">{buyNote}</p>}
        </div>
        <TokenButton token={outputToken} onClick={() => onPick("out")} data-companion={`${idPrefix}-buy-token`} />
      </FieldBox>
    </div>
  );
}

export function tokenUsd(t: Token, amount: number) {
  return amount * t.usdPrice;
}

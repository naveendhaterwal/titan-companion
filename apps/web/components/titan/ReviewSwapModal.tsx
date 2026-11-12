"use client";

import { useEffect, useState, type ReactNode } from "react";
import { X, ArrowDown, ShieldAlert, CheckCircle2, Loader2 } from "lucide-react";
import { useTitan } from "@/lib/products/titan/state";
import { formatUsd } from "@/lib/products/titan/tokens";
import { TokenIcon } from "./spot/TokenIcon";
import { formatAmount } from "./spot/token-meta";

/**
 * Review → "Approve in wallet (simulated)" → success. Nothing is signed: approval only
 * records a simulated transaction in history and moves the simulated balances.
 */
export function ReviewSwapModal() {
  const {
    reviewModalOpen,
    setReviewModalOpen,
    inputToken,
    outputToken,
    amount,
    quote,
    prime,
    dart,
    activeSlippageBps,
    slippageIsAuto,
    slippageSettings,
    addTradeToHistory,
    adjustBalance,
    setAmount,
  } = useTitan();

  const [stage, setStage] = useState<"review" | "approving" | "done">("review");
  const [txSignature, setTxSignature] = useState("");
  const [done, setDone] = useState<{ inAmt: string; outAmt: string; inSym: string; outSym: string } | null>(null);

  useEffect(() => {
    if (!reviewModalOpen) return;
    setStage("review");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setReviewModalOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reviewModalOpen, setReviewModalOpen]);

  if (!reviewModalOpen) return null;

  const close = () => {
    setReviewModalOpen(false);
    if (stage === "done") setAmount("");
    setStage("review");
  };

  const inUsd = (parseFloat(amount) || 0) * inputToken.usdPrice;
  const outUsd = parseFloat(quote?.outAmount || "0") * outputToken.usdPrice;
  const feeUsd = quote ? quote.fees.titanFeeUsd + quote.fees.dartFeeUsd + quote.fees.networkFeeUsd + quote.fees.mevTipUsd : 0;

  const handleApprove = () => {
    if (!quote) return;
    setStage("approving");
    const inAmt = amount;
    const outAmt = quote.outAmount;
    const inSym = inputToken.symbol;
    const outSym = outputToken.symbol;
    // A short pause stands in for the wallet popup. No key, no signature, no RPC.
    setTimeout(() => {
      const chars = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
      setTxSignature(Array.from({ length: 64 }, () => chars[Math.floor(Math.random() * chars.length)]).join(""));
      adjustBalance(inSym, -(parseFloat(inAmt) || 0));
      adjustBalance(outSym, parseFloat(outAmt) || 0);
      addTradeToHistory({ inToken: inSym, outToken: outSym, inAmount: inAmt, outAmount: outAmt });
      setDone({ inAmt, outAmt, inSym, outSym });
      setStage("done");
    }, 700);
  };

  const row = (label: string, value: ReactNode, companion?: string) => (
    <div className="flex items-start justify-between gap-4" data-companion={companion}>
      <span className="text-[#a8a69f]">{label}</span>
      <span className="text-right font-medium text-white">{value}</span>
    </div>
  );

  return (
    <div
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
    >
      <div role="dialog" aria-label="Review Swap" className="w-full max-w-[480px] rounded-2xl border border-[#33312e] bg-[#151513] p-5 text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-medium text-white">{stage === "done" ? "Swap submitted" : "Review Swap"}</h3>
            <span className="rounded-full border border-[#f2d363]/30 bg-[#f2d363]/10 px-2 py-0.5 text-xs font-medium text-[#f2d363]">Simulated</span>
          </div>
          <button type="button" aria-label="Close" onClick={close} className="rounded-full p-1.5 text-[#a8a69f] hover:bg-white/5 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {stage === "done" && done ? (
          <div className="pt-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#00d692]/30 bg-[#00d692]/10 text-[#00d692]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h4 className="mt-4 text-base font-medium">Simulated Swap Approved!</h4>
            <p className="mx-auto mt-1 max-w-sm text-sm text-[#a8a69f]">
              {done.inAmt} {done.inSym} → {done.outAmt} {done.outSym}. In a real app your wallet would sign this transaction; here
              nothing was signed or sent, and only the simulated balances changed.
            </p>
            <div className="mt-4 space-y-2 rounded-xl border border-[#33312e] bg-[#20201d] p-3 text-left text-sm">
              {row("Simulated tx", <span className="font-mono text-[#f2d363]">{txSignature.slice(0, 8)}…{txSignature.slice(-8)}</span>)}
              {row("Protocol fee", prime ? "0% (Prime)" : "0.05%")}
              {row("Added to", "Trade history")}
            </div>
            <button type="button" onClick={close} className="mt-5 h-12 w-full rounded-full bg-[#f2d363] text-base font-medium text-[#0d0d0c] hover:bg-[#ffe175]">
              Done
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-[#33312e] bg-[#20201d] p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#a8a69f]">You pay</span>
                <span className="text-xs text-[#a8a69f]">{formatUsd(inUsd)}</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-2xl font-medium">
                <TokenIcon token={inputToken} size={24} />
                {amount} {inputToken.symbol}
              </div>
              <div className="my-2 flex justify-center">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#33312e] bg-[#151513]">
                  <ArrowDown className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#a8a69f]">You receive (est.)</span>
                <span className="text-xs text-[#a8a69f]">{formatUsd(outUsd)}</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-2xl font-medium">
                <TokenIcon token={outputToken} size={24} />
                {quote?.outAmount} {outputToken.symbol}
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-[#33312e] p-4 text-sm">
              {row("Rate", `1 ${inputToken.symbol} ≈ ${formatAmount(quote?.rate ?? 0, 6)} ${outputToken.symbol}`)}
              {row(
                "Max slippage",
                `${(activeSlippageBps / 100).toFixed(2)}% ${slippageIsAuto ? "(Prime auto)" : "(Manual)"}`,
                "titan-review-slippage",
              )}
              {row("Minimum received", `${quote?.minReceived} ${outputToken.symbol}`, "titan-review-min-received")}
              {row("Price impact", `${quote?.priceImpactPct}%`, "titan-price-impact")}
              {row(
                "Route",
                <span className="text-xs">
                  {quote?.routeHops.map((h) => `${h.venue} ${h.percentage}%`).join(" + ")}
                  <br />
                  <span className="text-[#a8a69f]">{quote?.routeSummary}</span>
                </span>,
                "titan-route-summary",
              )}
              {row("DART", dart === "off" ? "Off" : dart === "only" ? "Only" : "Auto")}
              {row(
                "Fees",
                <span className="text-xs">
                  Titan {prime ? "0% (Prime)" : "0.05%"} · DART {quote?.fees.dartFeePct ?? 0}% ·{" "}
                  {slippageIsAuto || slippageSettings.feeMethod === "mev" ? `MEV tip ${quote?.fees.mevTipSol ?? 0} SOL` : `priority ${((quote?.fees.networkFeeSol ?? 0) - 0.000005).toFixed(6)} SOL`}
                  <br />
                  <span className="text-[#a8a69f]">≈ {formatUsd(feeUsd)} total</span>
                </span>,
                "titan-fees-breakdown",
              )}
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[#f2d363]/25 bg-[#262113] p-3 text-xs text-[#f2d363]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Non-custodial: the companion never touches keys. This demo never signs; approving only simulates the result.</span>
            </div>

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={close} className="h-12 flex-1 rounded-full border border-[#33312e] bg-[#20201d] text-sm font-medium text-white hover:bg-[#2b2927]">
                Cancel
              </button>
              <button
                type="button"
                data-companion="titan-swap-sign"
                disabled={stage === "approving" || !quote}
                onClick={handleApprove}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#f2d363] text-sm font-medium text-[#0d0d0c] hover:bg-[#ffe175] disabled:opacity-70"
              >
                {stage === "approving" && <Loader2 className="h-4 w-4 animate-spin" />}
                Approve in wallet (simulated)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { X, AlertTriangle, Sparkles, Check } from "lucide-react";
import { useTitan, AUTO_MEV_TIP_SOL, AUTO_PRIORITY_FEE_SOL } from "@/lib/products/titan/state";
import { TITAN_AMMS } from "@/lib/products/titan/mock-quotes";
import type { FeeMethod } from "@/lib/products/titan/types";

/*
 * Swap settings, per docs getting-started/quickstart-1:
 *  - Prime vs Manual Mode (Prime tunes slippage + landing automatically, 0 fees, sandwich protection)
 *  - Manual: Max Slippage for Base Tokens and for Stable/LST pairs
 *  - Transaction Fee Method: Priority Fees or MEV Protect, each Auto (with a max cap) or Custom (exact fee)
 *  - AMM Exclusion
 * Changes feed the simulated quote (minimum received, fees, route).
 */

const BASE_PRESETS = [10, 50, 100]; // 0.1%, 0.5%, 1%
const STABLE_PRESETS = [1, 5, 10]; // 0.01%, 0.05%, 0.1%

function pctInput(bps: number, set: (bps: number) => void, companion: string, max: number) {
  return (
    <div className="relative w-24">
      <input
        type="number"
        data-companion={companion}
        aria-label="Custom slippage percent"
        value={bps / 100}
        step="0.01"
        min="0"
        max={max}
        onChange={(e) => {
          const val = parseFloat(e.target.value);
          if (!isNaN(val) && val >= 0) set(Math.min(Math.round(val * 100), max * 100));
        }}
        className="h-9 w-full rounded-full border border-[#33312e] bg-[#151513] pl-3 pr-7 text-right text-sm text-white outline-none focus:border-[#f2d363]"
      />
      <span className="pointer-events-none absolute right-3 top-2 text-sm text-[#a8a69f]">%</span>
    </div>
  );
}

export function SettingsDrawer() {
  const {
    settingsOpen,
    setSettingsOpen,
    prime,
    setPrime,
    slippageSettings,
    setBaseSlippageBps,
    setStableSlippageBps,
    setFeeMethod,
    txFees,
    setTxFee,
    excludedAmms,
    toggleExcludedAmm,
    activeSlippageBps,
    quote,
    outputToken,
  } = useTitan();

  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSettingsOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen, setSettingsOpen]);

  if (!settingsOpen) return null;

  const method = slippageSettings.feeMethod;
  const fee = txFees[method];
  const autoFee = method === "mev" ? AUTO_MEV_TIP_SOL : AUTO_PRIORITY_FEE_SOL;

  const chip = (active: boolean, label: string, onClick: () => void, key?: string) => (
    <button
      key={key ?? label}
      type="button"
      onClick={onClick}
      className={`h-9 flex-1 rounded-full border text-sm font-medium transition-colors ${
        active ? "border-[#f2d363] bg-[#262113] text-[#f2d363]" : "border-[#33312e] bg-[#151513] text-[#c2c1bc] hover:text-white"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div
      onMouseDown={(e) => e.target === e.currentTarget && setSettingsOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
    >
      <div role="dialog" aria-label="Swap settings" className="w-full max-w-[480px] rounded-2xl border border-[#33312e] bg-[#151513] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium text-white">Settings</h3>
          <button
            type="button"
            aria-label="Close"
            data-companion="titan-settings-close"
            onClick={() => setSettingsOpen(false)}
            className="rounded-full p-1.5 text-[#a8a69f] hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Prime / Manual */}
        <div data-companion="titan-prime-toggle" className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-[#33312e] bg-[#20201d] p-1">
          <button
            type="button"
            onClick={() => setPrime(true)}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium ${
              prime ? "bg-[#262113] text-[#f2d363]" : "text-[#c2c1bc] hover:text-white"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Prime
          </button>
          <button
            type="button"
            onClick={() => setPrime(false)}
            className={`h-9 rounded-full text-sm font-medium ${!prime ? "bg-[#2b2927] text-white" : "text-[#c2c1bc] hover:text-white"}`}
          >
            Manual
          </button>
        </div>

        <div className="mt-4 max-h-[65vh] space-y-5 overflow-y-auto pr-1">
          {prime ? (
            <div className="space-y-3 rounded-2xl border border-[#33312e] bg-[#20201d] p-4 text-sm">
              <p className="text-[#c2c1bc]">
                Prime tunes slippage and transaction landing automatically for the best execution, with automatic sandwich
                protection and zero Titan fees.
              </p>
              <ul className="space-y-1.5">
                {[
                  `Slippage: auto (now ${(activeSlippageBps / 100).toFixed(2)}%)`,
                  "Fee method: MEV Protect, auto tip",
                  "Titan fee: 0%",
                ].map((t) => (
                  <li key={t} className="flex items-center gap-2 text-white">
                    <Check className="h-3.5 w-3.5 text-[#f2d363]" /> {t}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              {/* Max slippage */}
              <section className="space-y-3">
                <h4 className="text-sm font-medium text-white">Max Slippage</h4>
                <div>
                  <p className="mb-1.5 text-xs text-[#a8a69f]">Base Tokens: any pair that isn't stable/stable or SOL/LST</p>
                  <div className="flex items-center gap-2">
                    {BASE_PRESETS.map((b) => chip(slippageSettings.baseBps === b, `${b / 100}%`, () => setBaseSlippageBps(b), `base-${b}`))}
                    {pctInput(slippageSettings.baseBps, setBaseSlippageBps, "titan-slippage-base-input", 50)}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs text-[#a8a69f]">Stable/LST: stablecoin pairs and SOL/LST pairs</p>
                  <div className="flex items-center gap-2">
                    {STABLE_PRESETS.map((b) => chip(slippageSettings.stableBps === b, `${b / 100}%`, () => setStableSlippageBps(b), `stable-${b}`))}
                    {pctInput(slippageSettings.stableBps, setStableSlippageBps, "titan-slippage-stable-input", 50)}
                  </div>
                </div>
                {(slippageSettings.baseBps > 200 || slippageSettings.stableBps > 100) && (
                  <p className="flex items-center gap-1.5 text-xs text-[#f2d363]">
                    <AlertTriangle className="h-3.5 w-3.5" /> High slippage can give a much worse fill. If it's exceeded the trade reverts but the
                    network fee is still paid.
                  </p>
                )}
              </section>

              {/* Fee method */}
              <section className="space-y-3">
                <h4 className="text-sm font-medium text-white">Transaction Fee Method</h4>
                <div data-companion="titan-priority-fee-toggle" className="flex gap-2">
                  {(["priority", "mev"] as FeeMethod[]).map((m) =>
                    chip(method === m, m === "priority" ? "Priority Fees" : "MEV Protect", () => setFeeMethod(m), m),
                  )}
                </div>
                <div className="flex gap-2">
                  {chip(fee.mode === "auto", "Auto", () => setTxFee(method, { mode: "auto" }), "auto")}
                  {chip(fee.mode === "custom", "Custom", () => setTxFee(method, { mode: "custom" }), "custom")}
                </div>
                {fee.mode === "auto" ? (
                  <label className="flex items-center justify-between gap-3 text-sm text-[#a8a69f]">
                    <span>
                      Max cap <span className="text-xs">(auto suggests ~{autoFee} SOL)</span>
                    </span>
                    <span className="relative w-32">
                      <input
                        type="number"
                        data-companion="titan-fee-max-cap"
                        step="0.0001"
                        min="0"
                        value={fee.maxCapSol}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!isNaN(v) && v >= 0) setTxFee(method, { maxCapSol: v });
                        }}
                        className="h-9 w-full rounded-full border border-[#33312e] bg-[#151513] pl-3 pr-10 text-right text-sm text-white outline-none focus:border-[#f2d363]"
                      />
                      <span className="pointer-events-none absolute right-3 top-2 text-sm">SOL</span>
                    </span>
                  </label>
                ) : (
                  <label className="flex items-center justify-between gap-3 text-sm text-[#a8a69f]">
                    <span>Exact {method === "mev" ? "tip" : "priority fee"}</span>
                    <span className="relative w-32">
                      <input
                        type="number"
                        data-companion="titan-fee-custom"
                        step="0.0001"
                        min="0"
                        value={fee.customSol}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!isNaN(v) && v >= 0) setTxFee(method, { customSol: v });
                        }}
                        className="h-9 w-full rounded-full border border-[#33312e] bg-[#151513] pl-3 pr-10 text-right text-sm text-white outline-none focus:border-[#f2d363]"
                      />
                      <span className="pointer-events-none absolute right-3 top-2 text-sm">SOL</span>
                    </span>
                  </label>
                )}
                <p className="text-xs text-[#78766d]">Some wallets may enforce a minimum priority fee per transaction.</p>
              </section>

              {/* AMM exclusion */}
              <section className="space-y-2">
                <h4 className="text-sm font-medium text-white">AMM Exclusion</h4>
                <div className="flex flex-wrap gap-2">
                  {TITAN_AMMS.map((a) => {
                    const off = excludedAmms.includes(a);
                    return (
                      <button
                        key={a}
                        type="button"
                        aria-pressed={off}
                        onClick={() => toggleExcludedAmm(a)}
                        className={`rounded-full border px-3 py-1 text-xs ${
                          off ? "border-[#f34f6a]/40 bg-[#f34f6a]/10 text-[#f34f6a] line-through" : "border-[#33312e] text-[#c2c1bc] hover:text-white"
                        }`}
                      >
                        {a}
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {quote && (
            <p data-companion="titan-settings-min-received" className="rounded-xl bg-[#20201d] px-3 py-2 text-xs text-[#a8a69f]">
              With these settings: min received <span className="text-white">{quote.minReceived} {outputToken.symbol}</span> at{" "}
              {(activeSlippageBps / 100).toFixed(2)}% slippage.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen(false)}
          className="mt-5 h-11 w-full rounded-full bg-[#f2d363] text-sm font-medium text-[#0d0d0c] hover:bg-[#ffe175]"
        >
          Save
        </button>
      </div>
    </div>
  );
}

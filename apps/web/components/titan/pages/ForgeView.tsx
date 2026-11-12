"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Flame, Loader2, Sparkles, X } from "lucide-react";
import { useTitan } from "@/lib/products/titan/state";
import { TITAN_TOKENS } from "@/lib/products/titan/tokens";
import {
  FORGE_HISTORY,
  POINTS_PER_ACCOUNT,
  cleanupAccounts,
  reclaimableSol,
  type CleanupAccount,
  type CleanupKind,
} from "@/lib/products/titan/fixtures/forge";
import { ConnectWalletGate, LetterAvatar, PageColumn, SimulatedPill, serif, usd } from "./shared";

/**
 * Forge: live only shows "Connect your wallet" when logged out. The connected screen is our
 * simulated version of its menu description, "Manage your token cleanup and track your rewards":
 * close dust/spam/empty token accounts to reclaim their rent deposit. Nothing is signed or sent.
 */
export function ForgeView() {
  const { walletConnected } = useTitan();
  if (!walletConnected) {
    return (
      <PageColumn companion="titan-forge">
        <ConnectWalletGate companion="titan-forge-connect" />
      </PageColumn>
    );
  }
  return <ForgeConnected />;
}

const KIND_LABEL: Record<CleanupKind, string> = { dust: "Dust", spam: "Spam", empty: "Empty" };
const KIND_STYLE: Record<CleanupKind, string> = {
  dust: "bg-[#20201d] text-[#c2c1bc]",
  spam: "bg-[#3a1820] text-[#f34f6a]",
  empty: "bg-[#14261f] text-[#3fd39b]",
};
type Filter = "all" | CleanupKind;
type Phase = "idle" | "confirm" | "working" | "done";

function ForgeConnected() {
  const { showToast } = useTitan();
  const prices = useMemo(() => Object.fromEntries(Object.values(TITAN_TOKENS).map((t) => [t.symbol, t])), []);
  const solPrice = TITAN_TOKENS.SOL?.usdPrice ?? 0;
  const [accounts, setAccounts] = useState<CleanupAccount[]>(() => cleanupAccounts(prices));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [phase, setPhase] = useState<Phase>("idle");
  const [history, setHistory] = useState(FORGE_HISTORY);
  const [lastRun, setLastRun] = useState<{ accounts: number; sol: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const visible = filter === "all" ? accounts : accounts.filter((a) => a.kind === filter);
  const chosen = accounts.filter((a) => selected.has(a.id));
  const allVisibleSelected = visible.length > 0 && visible.every((a) => selected.has(a.id));
  const reclaim = reclaimableSol(chosen);
  const burnValue = chosen.reduce((s, a) => s + a.valueUsd, 0);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const a of visible) {
        if (allVisibleSelected) next.delete(a.id);
        else next.add(a.id);
      }
      return next;
    });

  const confirm = () => {
    setPhase("working");
    const run = { accounts: chosen.length, sol: reclaim };
    timer.current = setTimeout(() => {
      setAccounts((prev) => prev.filter((a) => !selected.has(a.id)));
      setSelected(new Set());
      setHistory((h) => [{ id: `f-${Date.now()}`, when: "Just now", ...run }, ...h]);
      setLastRun(run);
      setPhase("done");
      showToast(`Simulated cleanup: ${run.accounts} accounts closed, ${run.sol.toFixed(5)} SOL reclaimed`, "success");
    }, 1200);
  };

  const reset = () => {
    setAccounts(cleanupAccounts(prices));
    setSelected(new Set());
    setFilter("all");
  };

  const totalSol = history.reduce((s, h) => s + h.sol, 0);
  const totalAccounts = history.reduce((s, h) => s + h.accounts, 0);

  return (
    <PageColumn companion="titan-forge" className="pt-[30px]">
      <header data-companion="titan-forge-header">
        <div className="flex items-center gap-3">
          <h1 className={`${serif} text-[32px] leading-[40px] text-white`}>Forge</h1>
          <SimulatedPill />
        </div>
        <p className="mt-1.5 text-base leading-6 text-[#a8a69f]">Manage your token cleanup and track your rewards.</p>
      </header>

      <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_360px]">
        <section data-companion="titan-forge-cleanup" className="rounded-2xl border border-[#33312e]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#33312e] p-5">
            <div>
              <h2 className="text-base font-medium text-white">Token accounts to clean up</h2>
              <p className="text-sm text-[#a8a69f]">Each closed account returns its rent deposit to your wallet. Dust balances are burned.</p>
            </div>
            <div className="flex gap-1" role="tablist" aria-label="Filter accounts" data-companion="titan-forge-filter">
              {(["all", "dust", "spam", "empty"] as Filter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={filter === f}
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-3 py-1 text-sm transition active:scale-95 ${filter === f ? "bg-[#20201d] text-white" : "text-[#a8a69f] hover:text-white"}`}
                >
                  {f === "all" ? "All" : KIND_LABEL[f]}
                </button>
              ))}
            </div>
          </div>

          {accounts.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-5 py-16 text-center" data-companion="titan-forge-clean">
              <CheckCircle2 className="h-8 w-8 text-[#3fd39b]" />
              <p className="text-base font-medium text-white">Your wallet is clean</p>
              <p className="text-sm text-[#a8a69f]">No dust, spam or empty token accounts left.</p>
              <button type="button" onClick={reset} className="mt-2 rounded-full border border-[#33312e] px-4 py-2 text-sm text-white transition hover:bg-white/5 active:scale-95">
                Reset demo
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-sm text-white" data-companion="titan-forge-accounts">
              <thead>
                <tr className="text-[#a8a69f]">
                  <th className="w-12 py-3 pl-5">
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={allVisibleSelected}
                      onChange={toggleAll}
                      data-companion="titan-forge-select-all"
                      className="h-4 w-4 cursor-pointer accent-[#f2d363]"
                    />
                  </th>
                  <th className="py-3 font-medium">Token</th>
                  <th className="py-3 font-medium">Type</th>
                  <th className="py-3 text-right font-medium">Balance</th>
                  <th className="py-3 text-right font-medium">Value</th>
                  <th className="py-3 pr-5 text-right font-medium">Rent</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((a) => (
                  <tr key={a.id} onClick={() => toggle(a.id)} className={`cursor-pointer border-t border-[#33312e] transition hover:bg-white/[0.02] ${selected.has(a.id) ? "bg-[#f2d363]/[0.05]" : ""}`}>
                    <td className="py-3 pl-5" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" aria-label={`Select ${a.symbol}`} checked={selected.has(a.id)} onChange={() => toggle(a.id)} className="h-4 w-4 cursor-pointer accent-[#f2d363]" />
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2.5">
                        <LetterAvatar text={a.symbol} size={28} />
                        <div>
                          <div className="font-medium">{a.symbol}</div>
                          <div className="text-xs text-[#a8a69f]">{a.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${KIND_STYLE[a.kind]}`}>{KIND_LABEL[a.kind]}</span>
                    </td>
                    <td className="py-3 text-right tabular-nums">{a.balance.toLocaleString("en-US", { maximumFractionDigits: 5 })}</td>
                    <td className="py-3 text-right tabular-nums text-[#a8a69f]">{a.valueUsd > 0 ? usd(a.valueUsd) : "—"}</td>
                    <td className="py-3 pr-5 text-right tabular-nums">{a.rentSol.toFixed(5)} SOL</td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr className="border-t border-[#33312e]">
                    <td colSpan={6} className="py-8 text-center text-[#a8a69f]">
                      Nothing in this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#33312e] p-5" data-companion="titan-forge-summary">
            <div className="text-sm">
              <span className="text-white">{chosen.length} selected</span>
              <span className="text-[#a8a69f]"> · Est. reclaimable </span>
              <span className="font-medium text-[#f2d363] tabular-nums">{reclaim.toFixed(5)} SOL</span>
              <span className="text-[#a8a69f] tabular-nums"> ({usd(reclaim * solPrice)})</span>
            </div>
            <button
              type="button"
              disabled={chosen.length === 0}
              onClick={() => setPhase("confirm")}
              data-companion="titan-forge-cleanup-button"
              className="flex h-10 items-center gap-2 rounded-full bg-[#f2d363] px-5 text-sm font-medium text-[#0d0d0c] transition enabled:hover:brightness-105 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Flame className="h-4 w-4" /> Clean up
            </button>
          </div>
        </section>

        <aside data-companion="titan-forge-rewards" className="h-fit rounded-2xl border border-[#33312e] p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-medium text-white">
              <Sparkles className="h-4 w-4 text-[#f2d363]" /> Rewards tracker
            </h2>
            <SimulatedPill />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <Stat label="SOL reclaimed" value={`${totalSol.toFixed(4)} SOL`} sub={usd(totalSol * solPrice)} />
            <Stat label="Accounts closed" value={String(totalAccounts)} />
            <Stat label="Forge points" value={(totalAccounts * POINTS_PER_ACCOUNT).toLocaleString("en-US")} sub={`${POINTS_PER_ACCOUNT} per account`} wide />
          </dl>
          <h3 className="mt-5 text-sm font-medium text-[#a8a69f]">History</h3>
          <ul className="mt-2 divide-y divide-[#33312e]" data-companion="titan-forge-history">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-white">
                  {h.accounts} accounts <span className="text-[#a8a69f]">· {h.when}</span>
                </span>
                <span className="tabular-nums text-[#3fd39b]">+{h.sol.toFixed(5)} SOL</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {phase !== "idle" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Confirm cleanup" data-companion="titan-forge-dialog">
          <div className="w-full max-w-[420px] rounded-2xl border border-[#33312e] bg-[#151513] p-6 text-white">
            {phase === "done" && lastRun ? (
              <div className="flex flex-col items-center text-center">
                <CheckCircle2 className="h-10 w-10 text-[#3fd39b]" />
                <h2 className={`${serif} mt-3 text-2xl`}>Cleanup complete</h2>
                <p className="mt-2 text-sm text-[#a8a69f]">
                  Closed {lastRun.accounts} accounts and reclaimed <span className="text-white">{lastRun.sol.toFixed(5)} SOL</span> (simulated).
                </p>
                <button type="button" onClick={() => setPhase("idle")} className="mt-6 h-11 w-full rounded-full bg-[#f2d363] text-sm font-medium text-[#0d0d0c] transition hover:brightness-105 active:scale-95">
                  Done
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h2 className={`${serif} text-2xl`}>Confirm cleanup</h2>
                  <button type="button" aria-label="Close" disabled={phase === "working"} onClick={() => setPhase("idle")} className="rounded-full p-1 text-[#a8a69f] hover:text-white disabled:opacity-30">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  <Line k="Accounts to close" v={String(chosen.length)} />
                  <Line k="Tokens burned (value)" v={burnValue > 0 ? usd(burnValue) : "$0.00"} />
                  <Line k="SOL reclaimed" v={`${reclaim.toFixed(5)} SOL`} gold />
                  <Line k="Forge points" v={`+${(chosen.length * POINTS_PER_ACCOUNT).toLocaleString("en-US")}`} />
                </dl>
                <p className="mt-4 rounded-lg bg-[#20201d] p-3 text-xs text-[#a8a69f]">Simulated: no transaction is built, signed or sent. This demo only updates the page.</p>
                <button
                  type="button"
                  disabled={phase === "working"}
                  onClick={confirm}
                  data-companion="titan-forge-confirm"
                  className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f2d363] text-sm font-medium text-[#0d0d0c] transition enabled:hover:brightness-105 enabled:active:scale-95 disabled:opacity-70"
                >
                  {phase === "working" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Cleaning up…
                    </>
                  ) : (
                    "Confirm cleanup"
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </PageColumn>
  );
}

function Stat({ label, value, sub, wide }: { label: string; value: string; sub?: string; wide?: boolean }) {
  return (
    <div className={`rounded-xl bg-[#151513] p-3 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-xs text-[#a8a69f]">{label}</dt>
      <dd className="mt-1 text-lg font-medium tabular-nums text-white">{value}</dd>
      {sub && <dd className="text-xs text-[#a8a69f]">{sub}</dd>}
    </div>
  );
}

function Line({ k, v, gold }: { k: string; v: string; gold?: boolean }) {
  return (
    <div className="flex justify-between">
      <dt className="text-[#a8a69f]">{k}</dt>
      <dd className={`tabular-nums ${gold ? "text-[#f2d363]" : "text-white"}`}>{v}</dd>
    </div>
  );
}

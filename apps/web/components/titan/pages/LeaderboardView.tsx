"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTitan } from "@/lib/products/titan/state";
import {
  LEADERBOARD_METRICS,
  LEADERBOARD_PER_PAGE,
  formatLeaderboardValue,
  leaderboardPage,
  rankOf,
  sameWallet,
  shortAddress,
  type LeaderboardMetric,
  type LeaderboardRow,
} from "@/lib/products/titan/fixtures/leaderboard";
import { PageColumn, serif } from "./shared";

/**
 * titan.exchange/leaderboard at 1440px: serif title at y=165, metric tabs, a 1120px table with a
 * #151513 rounded header row, 65px rows split by #33312e lines, and a "1-10 of 100" pager. Data is
 * the simulated fixture (made-up traders).
 */
export function LeaderboardView() {
  const { walletConnected, walletAddress } = useTitan();
  const [metric, setMetric] = useState<LeaderboardMetric>("spot");
  const [page, setPage] = useState(0);
  const def = LEADERBOARD_METRICS.find((m) => m.id === metric)!;
  const view = leaderboardPage(metric, page);
  const myRank = walletConnected ? rankOf(metric, walletAddress) : null;

  const pick = (m: LeaderboardMetric) => {
    setMetric(m);
    setPage(0);
  };

  return (
    <PageColumn companion="titan-leaderboard" width="max-w-[1120px]" className="pt-[30px]">
      <header data-companion="titan-leaderboard-header">
        <h1 className={`${serif} text-[32px] leading-[40px] text-white`}>Leaderboard</h1>
        <p className="mt-1.5 text-base leading-6 text-[#a8a69f]/90">Discover the top traders on Titan. Leaderboard updates every 8 hours.</p>
      </header>

      <div className="mt-[81px] flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Leaderboard metric" data-companion="titan-leaderboard-tabs" className="flex flex-wrap items-center gap-6 pl-1">
          {LEADERBOARD_METRICS.map((m) => {
            const active = m.id === metric;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-pressed={active}
                onClick={() => pick(m.id)}
                data-companion={`titan-leaderboard-tab-${m.id}`}
                style={{ minWidth: TAB_WIDTH[m.id] }}
                className={`h-10 rounded-full px-1 py-2 text-left text-sm font-medium transition active:scale-[0.98] ${active ? "text-white" : "text-[#c2c1bc] hover:text-white"}`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
        {myRank && (
          <button
            type="button"
            data-companion="titan-leaderboard-your-rank"
            onClick={() => setPage(Math.floor((myRank - 1) / LEADERBOARD_PER_PAGE))}
            className="rounded-full border border-[#f2d363]/30 bg-[#262113] px-3 py-1.5 text-sm text-[#f2d363] transition hover:bg-[#2f2916] active:scale-95"
          >
            You are #{myRank} · Show
          </button>
        )}
      </div>

      <div className="mt-5 overflow-x-auto" data-companion="titan-leaderboard-table">
        <table className="w-full min-w-[640px] table-fixed border-collapse text-left text-sm text-white">
          <thead>
            <tr className="bg-[#151513] text-[#c2c1bc]">
              <th className="w-[66px] rounded-l-lg px-4 py-2.5 font-medium">Rank</th>
              <th className="px-4 py-2.5 font-medium">Trader</th>
              {def.columns.map((c, i) => (
                <th key={c.key} className={`px-4 py-2.5 font-medium ${i === def.columns.length - 1 ? "rounded-r-lg" : ""}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <Row key={row.rank} row={row} columns={def.columns} you={walletConnected && sameWallet(row.address, walletAddress)} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-5 flex items-center justify-end gap-1 text-white" data-companion="titan-leaderboard-pager">
        <span className="mr-2 text-base font-medium">
          {view.from}-{view.to} <span className="font-normal text-[#a8a69f]">of</span> {view.total}
        </span>
        <PagerButton label="Previous page" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </PagerButton>
        <PagerButton label="Next page" disabled={page >= view.pages - 1} onClick={() => setPage((p) => p + 1)}>
          <ChevronRight className="h-4 w-4" />
        </PagerButton>
      </div>
    </PageColumn>
  );
}

function Row({ row, columns, you }: { row: LeaderboardRow; columns: (typeof LEADERBOARD_METRICS)[number]["columns"]; you: boolean }) {
  return (
    <tr
      data-companion={you ? "titan-leaderboard-you" : undefined}
      className={`h-[65px] border-b border-[#33312e] ${you ? "bg-[#f2d363]/[0.07]" : ""}`}
    >
      <td className="py-3 text-center">{row.rank <= 3 ? <Medal rank={row.rank} /> : row.rank}</td>
      <td className="py-3 pl-4">
        <div className="flex items-center gap-x-2">
          <span className="font-medium" title={row.address}>
            {row.username ?? shortAddress(row.address)}
          </span>
          {row.vip && <VipBadge />}
          {you && <span className="rounded-full bg-[#f2d363] px-2 py-0.5 text-xs font-medium leading-4 text-[#0d0d0c]">You</span>}
        </div>
      </td>
      {columns.map((c) => (
        <td key={c.key} className="py-3 pl-4 tabular-nums">
          {formatLeaderboardValue(row.values[c.key] ?? 0, c.format)}
        </td>
      ))}
    </tr>
  );
}

/** Gold pill like live's VIP tag (live draws its own icon; a small star stands in). */
function VipBadge() {
  return (
    <span className="flex h-5 items-center gap-1 rounded-full border border-[#f2d363]/10 bg-[#262113] pl-1.5 pr-1.5 text-xs text-[#f2d363]">
      <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden>
        <path d="M6 1l1.4 3.1 3.3.3-2.5 2.2.8 3.3L6 8.2 3 9.9l.8-3.3L1.3 4.4l3.3-.3z" fill="currentColor" opacity=".55" />
      </svg>
      VIP
    </span>
  );
}

/** Live tab widths at 1440px (its Geist build renders a little wider than ours), so tab positions line up. */
const TAB_WIDTH: Record<LeaderboardMetric, number> = { spot: 102, limit: 147, edge: 46, dca: 100, conditional: 152 };

const MEDAL = {
  1: ["#f6dc7a", "#c99a2e"],
  2: ["#e4e4e0", "#9a9a94"],
  3: ["#e6a56c", "#9a5a2a"],
} as const;

/** Top-3 rank medal (live uses its own helmet artwork; a plain medal stands in). */
function Medal({ rank }: { rank: number }) {
  const [hi, lo] = MEDAL[rank as 1 | 2 | 3];
  return (
    <svg viewBox="0 0 32 32" className="mx-auto h-8 w-8" role="img" aria-label={`Rank ${rank}`}>
      <defs>
        <linearGradient id={`medal-${rank}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={hi} />
          <stop offset="1" stopColor={lo} />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="13" fill={`url(#medal-${rank})`} />
      <circle cx="16" cy="16" r="10" fill="none" stroke="#0d0d0c" strokeOpacity=".25" />
      <text x="16" y="20.5" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0d0d0c">
        {rank}
      </text>
    </svg>
  );
}

function PagerButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-6 w-[26px] place-items-center rounded-full text-white transition enabled:hover:bg-white/10 enabled:active:scale-95 disabled:text-[#a8a69f] disabled:opacity-60"
    >
      {children}
    </button>
  );
}

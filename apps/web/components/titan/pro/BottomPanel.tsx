"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { PlacedOrder, TradeHistoryItem } from "@/lib/products/titan/state";
import { formatUsd } from "@/lib/products/titan/tokens";
import { formatAmount, formatPct, formatProPrice } from "./data";
import { PANEL, TokenLogo } from "./ui";

export type BottomTab = "holdings" | "orders" | "history";

export interface HoldingRow {
  symbol: string;
  icon?: string;
  balance: number;
  price: number;
  change24h: number;
  tradable: boolean;
}

export function BottomPanel({
  tab,
  setTab,
  walletConnected,
  onConnect,
  holdings,
  orders,
  onCancel,
  history,
  onTrade,
  totalUsd,
}: {
  tab: BottomTab;
  setTab: (t: BottomTab) => void;
  walletConnected: boolean;
  onConnect: () => void;
  holdings: HoldingRow[];
  orders: PlacedOrder[];
  onCancel: (id: string) => void;
  history: TradeHistoryItem[];
  onTrade: (symbol: string) => void;
  totalUsd: number;
}) {
  const tabBtn = (id: BottomTab, label: string, companion: string, count?: number) => (
    <button
      type="button"
      data-companion={companion}
      data-tour={`bottom-${id}`}
      aria-pressed={tab === id}
      onClick={() => setTab(id)}
      className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-xs transition-colors cursor-pointer ${
        tab === id && walletConnected ? "bg-[#2b2927] text-white" : "text-[#c2c1bc] hover:text-white"
      }`}
    >
      {label}
      {count !== undefined && count > 0 && walletConnected && (
        <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#f2d363] px-1 text-[10px] font-semibold text-[#0d0d0c]">
          {count}
        </span>
      )}
    </button>
  );

  return (
    <section
      data-tour="bottom"
      className={`${PANEL} shrink-0 ${walletConnected ? "flex h-[236px] flex-col p-3" : "flex h-[60px] items-center border-dashed px-3"}`}
    >
      <div className={`flex items-center justify-between ${walletConnected ? "" : "w-full"}`}>
        <div className="flex items-center gap-1">
          {tabBtn("holdings", "Holdings", "titan-holdings-tab")}
          {tabBtn("orders", "Open orders", "titan-open-orders-tab", orders.length)}
          {tabBtn("history", "Order history", "titan-order-history-tab")}
        </div>
        {walletConnected ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full border border-white/[0.1] px-2.5 py-1 text-[#c2c1bc]">
              Balance: <span className="tabular-nums text-white">{formatUsd(totalUsd)}</span>
            </span>
            <Link href="/titan/profile" className="flex items-center gap-1 rounded-full border border-white/[0.1] px-2.5 py-1 text-[#c2c1bc] hover:text-white">
              Profile <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        ) : (
          <p className="text-[13px] text-[#c2c1bc]">
            <button type="button" onClick={onConnect} className="font-medium text-[#f2d363] hover:underline cursor-pointer">
              Connect wallet
            </button>{" "}
            to view holdings, open orders &amp; order history.
          </p>
        )}
      </div>

      {walletConnected && (
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto no-scrollbar">
          {tab === "holdings" && (
            <Table
              head={["Asset", "Balance", "Price", "Value", "24h", ""]}
              empty="No tokens in this wallet yet."
              rows={holdings.map((h) => [
                <span key="a" className="flex items-center gap-2 font-medium text-white">
                  <TokenLogo src={h.icon} symbol={h.symbol} size={20} />
                  {h.symbol}
                </span>,
                <span key="b" className="tabular-nums text-white">{formatAmount(h.balance)}</span>,
                <span key="p" className="tabular-nums text-[#c2c1bc]">{formatProPrice(h.price)}</span>,
                <span key="v" className="tabular-nums text-white">{formatUsd(h.balance * h.price)}</span>,
                <span key="c" className={`tabular-nums ${h.change24h >= 0 ? "text-[#00d692]" : "text-[#f34f6a]"}`}>{formatPct(h.change24h)}</span>,
                h.tradable ? (
                  <button key="t" type="button" onClick={() => onTrade(h.symbol)} className="rounded-full bg-[#2b2927] px-2.5 py-0.5 text-[11px] text-white hover:bg-[#3a3835] cursor-pointer">
                    Trade
                  </button>
                ) : (
                  <span key="t" className="text-[11px] text-[#78766d]">Quote</span>
                ),
              ])}
            />
          )}
          {tab === "orders" && (
            <Table
              head={["Pair", "Side", "Type", "Price", "Size", "Placed", ""]}
              empty="No open orders. Limit, DCA, Slice and Conditional orders wait here until they fill."
              rows={orders.map((o) => [
                <span key="p" className="font-medium text-white">{o.pair}</span>,
                <span key="s" className={`text-[11px] font-semibold uppercase ${o.side === "buy" ? "text-[#00d692]" : "text-[#f34f6a]"}`}>{o.side}</span>,
                <span key="t" className="text-[11px] text-[#f2d363]">{o.type}</span>,
                <span key="pr" className="tabular-nums text-white">${o.price}</span>,
                <span key="a" className="tabular-nums text-white">{o.amount}</span>,
                <span key="ti" className="text-[#78766d]">{o.time}</span>,
                <button key="c" type="button" onClick={() => onCancel(o.id)} className="rounded-full border border-[#f34f6a]/40 px-2.5 py-0.5 text-[11px] text-[#f34f6a] hover:bg-[#f34f6a]/10 cursor-pointer">
                  Cancel
                </button>,
              ])}
            />
          )}
          {tab === "history" && (
            <Table
              head={["Time", "Trade", "Paid", "Received", "Tx"]}
              empty="No filled or cancelled orders yet."
              rows={history.map((h) => [
                <span key="t" className="text-[#78766d]">{h.time}</span>,
                <span key="tr" className="font-medium text-white">{h.inToken} → {h.outToken}</span>,
                <span key="i" className="tabular-nums text-white">{h.inAmount} {h.inToken}</span>,
                <span key="o" className="tabular-nums text-[#00d692]">{h.outAmount} {h.outToken}</span>,
                <span key="x" className="font-mono text-[11px] text-[#a8a69f]" title="Simulated transaction, not on-chain">
                  {h.txHash} <span className="ml-1 rounded bg-[#2b2927] px-1 py-px font-sans text-[10px] text-[#c2c1bc]">Simulated</span>
                </span>,
              ])}
            />
          )}
        </div>
      )}
    </section>
  );
}

function Table({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) {
  if (rows.length === 0) return <div className="py-8 text-center text-xs text-[#78766d]">{empty}</div>;
  return (
    <table className="w-full text-left text-xs">
      <thead>
        <tr className="text-[#78766d]">
          {head.map((h, i) => (
            <th key={i} className={`pb-1.5 font-normal ${i === head.length - 1 ? "text-right" : ""}`}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-t border-white/[0.05]">
            {r.map((c, j) => (
              <td key={j} className={`py-1.5 ${j === r.length - 1 ? "text-right" : ""}`}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

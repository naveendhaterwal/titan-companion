"use client";

import { X } from "lucide-react";
import { useTitan, type SpotOrderKind } from "@/lib/products/titan/state";

/** Simulated open orders for one spot order type, with cancel (where the docs allow it). */
export function OpenOrders({ kind, title = "Open orders" }: { kind: SpotOrderKind; title?: string }) {
  const { orders, cancelOrder, walletConnected } = useTitan();
  if (!walletConnected) return null;
  const mine = orders.filter((o) => o.kind === kind || (!o.kind && kind === "limit" && o.type === "LIMIT"));

  return (
    <section data-companion={`titan-${kind}-open-orders`} className="mt-8">
      <div className="flex items-center justify-between">
        <h4 className="text-base font-medium text-white">
          {title} <span className="text-[#a8a69f]">({mine.length})</span>
        </h4>
        <span className="text-xs text-[#78766d]">Simulated orders</span>
      </div>
      {mine.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-[#33312e] px-4 py-6 text-center text-sm text-[#a8a69f]">No open orders</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#2b2927] rounded-2xl border border-[#33312e]">
          {mine.map((o) => (
            <li key={o.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  o.side === "buy" ? "bg-[#00d692]/10 text-[#00d692]" : "bg-[#f34f6a]/10 text-[#f34f6a]"
                }`}
              >
                {o.side === "buy" ? "Buy" : "Sell"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-white">
                  {o.type} · {o.pair}
                </div>
                <div className="truncate text-xs text-[#a8a69f]">
                  {o.detail ?? `${o.amount} @ ${o.price}`} · {o.time}
                </div>
              </div>
              <span className="shrink-0 text-xs text-[#c2c1bc]">{o.status ?? "Open"}</span>
              {o.cancellable === false ? (
                <span className="shrink-0 text-xs text-[#78766d]" title="Slice Orders can't be cancelled once confirmed">
                  No cancel
                </span>
              ) : (
                <button
                  type="button"
                  aria-label={`Cancel order ${o.id}`}
                  data-companion="titan-order-cancel"
                  onClick={() => cancelOrder(o.id)}
                  className="shrink-0 rounded-full p-1 text-[#a8a69f] hover:bg-white/5 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

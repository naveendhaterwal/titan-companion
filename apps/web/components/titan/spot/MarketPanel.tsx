"use client";

import { useMemo, useState } from "react";
import { ArrowLeftRight, TrendingDown, TrendingUp } from "lucide-react";
import type { Token } from "@/lib/products/titan/types";
import { useTitan } from "@/lib/products/titan/state";
import { formatLimitPrice } from "@/lib/products/titan/state";
import { PairIcons } from "./TokenIcon";
import { formatCompactUsd, marketStats, shortAddress } from "./token-meta";

const RANGES = ["1H", "4H", "1D", "1W"] as const;

/** Deterministic pseudo-random walk so the chart is stable across renders (hardcoded, not fetched). */
function candles(seedStr: string, last: number, changePct: number, count: number) {
  let seed = seedStr.split("").reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const start = last / (1 + changePct / 100);
  const out: { o: number; h: number; l: number; c: number }[] = [];
  let prev = start;
  for (let i = 0; i < count; i++) {
    const drift = (last - start) / count;
    const target = i === count - 1 ? last : prev + drift + (rand() - 0.5) * last * 0.012;
    const o = prev;
    const c = target;
    const h = Math.max(o, c) * (1 + rand() * 0.004);
    const l = Math.min(o, c) * (1 - rand() * 0.004);
    out.push({ o, h, l, c });
    prev = c;
  }
  return out;
}

function Chart({ base, quote, price }: { base: Token; quote: Token; price: number }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>("1D");
  const change = base.change24h ?? 0;
  const data = useMemo(
    () => candles(`${base.symbol}/${quote.symbol}/${range}`, price, range === "1H" ? change / 12 : range === "4H" ? change / 4 : range === "1W" ? change * 2.2 : change, 48),
    [base.symbol, quote.symbol, range, price, change],
  );
  const W = 320;
  const H = 300;
  const hi = Math.max(...data.map((d) => d.h));
  const lo = Math.min(...data.map((d) => d.l));
  const y = (v: number) => 8 + ((hi - v) / (hi - lo || 1)) * (H - 16);
  const step = W / data.length;
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 pt-3">
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${r === range ? "bg-[#2b2927] text-white" : "text-[#a8a69f] hover:text-white"}`}
            >
              {r}
            </button>
          ))}
        </div>
        <span className="rounded-full border border-[#33312e] px-2 py-0.5 text-[10px] text-[#a8a69f]">Simulated data</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full flex-1" preserveAspectRatio="none" aria-label={`${base.symbol}/${quote.symbol} price chart (simulated)`}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="#2b2927" strokeDasharray="2 4" />
        ))}
        {data.map((d, i) => {
          const up = d.c >= d.o;
          const color = up ? "#00d692" : "#f34f6a";
          const x = i * step + step / 2;
          return (
            <g key={i}>
              <line x1={x} x2={x} y1={y(d.h)} y2={y(d.l)} stroke={color} strokeWidth={1} />
              <rect x={x - step * 0.3} width={step * 0.6} y={y(Math.max(d.o, d.c))} height={Math.max(1, Math.abs(y(d.o) - y(d.c)))} fill={color} />
            </g>
          );
        })}
        <line x1={0} x2={W} y1={y(price)} y2={y(price)} stroke="#f2d363" strokeDasharray="3 3" strokeWidth={0.8} />
      </svg>
    </div>
  );
}

/** Right-hand market panel (Limit / DCA / Conditional / Slice, or Instant with the chart toggle on). */
export function MarketPanel({
  base,
  quote,
  showChart,
  onFlip,
}: {
  base: Token;
  quote: Token;
  showChart: boolean;
  onFlip: () => void;
}) {
  const { showToast } = useTitan();
  const price = base.usdPrice / (quote.usdPrice || 1);
  const stats = marketStats(base);
  const change = stats.change24h;
  const down = change < 0;

  return (
    <aside data-companion="titan-market-panel" className="w-full">
      <div className="flex items-center gap-3">
        <PairIcons base={base} quote={quote} size={32} />
        <p className="text-xl font-medium text-white">
          {base.symbol} / {quote.symbol}
        </p>
        <button type="button" aria-label="Flip pair" onClick={onFlip} className="rounded-full p-1 text-white hover:bg-white/5">
          <ArrowLeftRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Copy mint address"
          onClick={() => {
            navigator.clipboard?.writeText(base.mint).catch(() => {});
            showToast(`Copied ${base.symbol} mint address`, "success");
          }}
          className="ml-4 text-sm font-medium text-[#c2c1bc] hover:text-white"
        >
          {shortAddress(base.mint)}
        </button>
      </div>

      <div className="mt-4 flex items-start gap-4">
        <div className="min-w-[72px]">
          <p className="text-xs text-[#a8a69f]">Price in {quote.symbol}</p>
          <p className="text-[32px] leading-10 text-white">{formatLimitPrice(price, 4)}</p>
          <div className={`mt-1 flex items-center gap-1.5 text-sm font-medium ${down ? "text-[#f34f6a]" : "text-[#00d692]"}`}>
            <span className={`flex h-5 w-3 items-center justify-center rounded-md ${down ? "bg-[#f34f6a]/10" : "bg-[#00d692]/10"}`}>
              {down ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
            </span>
            {change > 0 ? "+" : ""}
            {change.toFixed(2)}% <span className="text-[#a8a69f]">in 24h</span>
          </div>
        </div>
        {[
          ["Market cap", stats.marketCap],
          ["FDV", stats.fdv],
          ["Volume", stats.volume],
        ].map(([label, v]) => (
          <div key={label as string} className="pt-6">
            <p className="text-base font-medium text-white">{formatCompactUsd(v as number)}</p>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-[#c2c1bc]">
              <span className="h-4 w-4 rounded-full bg-[#2b2927]" aria-hidden />
              {label}
            </p>
          </div>
        ))}
      </div>

      {showChart && (
        <div className="mt-6 h-[382px] overflow-hidden rounded-2xl border border-[#33312e] bg-[#1a1a18]">
          <Chart base={base} quote={quote} price={price} />
        </div>
      )}
    </aside>
  );
}

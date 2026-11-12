"use client";

import type { Token } from "@/lib/products/titan/types";

/*
 * Letter avatar for a token. We deliberately don't load the token's remote logo URL:
 * the clone makes no network calls, so icons are drawn locally from the symbol.
 */

const PALETTE: Record<string, string> = {
  SOL: "linear-gradient(135deg,#9945ff,#14f195)",
  USDC: "#2775ca",
  USDT: "#26a17b",
  WBTC: "#f7931a",
  cbBTC: "#0052ff",
  ETH: "#627eea",
  JUP: "#1f9e74",
  BONK: "#f59e0b",
  HYPE: "#57d9b5",
  PUMP: "#55d292",
  ZEC: "#f4b728",
  TRUMP: "#c9a227",
  NVDAx: "#76b900",
  NVDA: "#76b900",
  JitoSOL: "#6fd3a5",
};

function colorFor(symbol: string): string {
  if (PALETTE[symbol]) return PALETTE[symbol]!;
  const hue = symbol.split("").reduce((s, c) => s + c.charCodeAt(0) * 7, 0) % 360;
  return `hsl(${hue} 45% 42%)`;
}

export function TokenIcon({
  token,
  size = 24,
  className = "",
  verifiedBadge = false,
}: {
  token: Pick<Token, "symbol">;
  size?: number;
  className?: string;
  verifiedBadge?: boolean;
}) {
  const label = token.symbol.replace(/[^A-Za-z0-9$]/g, "").slice(0, token.symbol.length > 4 ? 2 : 1);
  return (
    <span className={`relative inline-flex shrink-0 ${className}`} style={{ width: size, height: size }}>
      <span
        aria-hidden
        className="inline-flex h-full w-full items-center justify-center rounded-full font-semibold text-white ring-1 ring-black/40"
        style={{ background: colorFor(token.symbol), fontSize: Math.max(8, Math.round(size * 0.38)) }}
      >
        {label}
      </span>
      {verifiedBadge && (
        <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-[#00d692] ring-2 ring-[#151513]">
          <svg viewBox="0 0 12 12" className="h-2 w-2" aria-hidden>
            <path d="M3 6.2l2 2 4-4.4" fill="none" stroke="#0d0d0c" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </span>
      )}
    </span>
  );
}

/** Two overlapping icons for a pair (base in front, quote behind), like the live pair selector. */
export function PairIcons({ base, quote, size = 24 }: { base: Pick<Token, "symbol">; quote: Pick<Token, "symbol">; size?: number }) {
  return (
    <span className="inline-flex items-center">
      <TokenIcon token={base} size={size} className="z-10" />
      <TokenIcon token={quote} size={size} className="-ml-2" />
    </span>
  );
}

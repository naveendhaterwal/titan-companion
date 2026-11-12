"use client";

import React, { useState } from "react";
import { ChevronDown, Copy, Info, MoreHorizontal, PlayCircle, Search, Star } from "lucide-react";
import {
  changeAbs,
  formatCompactNumber,
  formatCompactUsd,
  formatPct,
  formatProPrice,
  matchesSearch,
  shortMint,
  type ProMarket,
} from "./data";
import { DartMark, MENU, MarketBadges, PANEL, TokenLogo, usePopover } from "./ui";

function XGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden fill="currentColor">
      <path d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.3l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" />
    </svg>
  );
}

export function TokenHeader({
  market,
  markets,
  onSelect,
  starred,
  onToggleStar,
  onCopyMint,
  onShowInfo,
  onReplayTour,
}: {
  market: ProMarket;
  markets: ProMarket[];
  onSelect: (m: ProMarket) => void;
  starred: boolean;
  onToggleStar: () => void;
  onCopyMint: () => void;
  onShowInfo: () => void;
  onReplayTour: () => void;
}) {
  const picker = usePopover();
  const more = usePopover();
  const [q, setQ] = useState("");
  const up = market.change24h >= 0;
  const tone = up ? "text-[#00d692]" : "text-[#f34f6a]";
  const abs = changeAbs(market.price, market.change24h);

  const stats: { label: string; value: string; cls?: string; info?: boolean }[] = [
    { label: "24H Change", value: formatPct(market.change24h), cls: tone },
    { label: "24H Volume", value: formatCompactUsd(market.volume24h) },
    { label: "Market cap", value: formatCompactUsd(market.marketCap), info: true },
    { label: "FDV", value: formatCompactUsd(market.fdv) },
    { label: "Liquidity", value: formatCompactUsd(market.liquidity) },
    { label: "Holders", value: formatCompactNumber(market.holders) },
  ];

  return (
    <div data-tour="token-header" className={`${PANEL} flex h-20 shrink-0 items-center gap-3 px-3`}>
      {/* Market picker */}
      <div ref={picker.ref} className="relative shrink-0">
        <button
          type="button"
          onClick={() => picker.setOpen(!picker.open)}
          aria-haspopup="listbox"
          aria-expanded={picker.open}
          className="flex h-[46px] items-center gap-2 rounded-full border border-white/[0.07] bg-[#20201d] pl-1.5 pr-3 hover:bg-[#2b2927] cursor-pointer"
        >
          <TokenLogo src={market.token.icon} symbol={market.symbol} size={32} verified={market.token.verified} />
          <span className="text-base font-medium text-white">{market.symbol}</span>
          {market.dart && <DartMark />}
          <ChevronDown className="h-4 w-4 text-[#a8a69f]" />
        </button>
        {picker.open && (
          <div className={`${MENU} left-0 top-[52px] w-72`}>
            <div className="mb-1 flex items-center gap-2 rounded-lg border border-white/[0.07] px-2 py-1.5">
              <Search className="h-3.5 w-3.5 text-[#78766d]" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search market..."
                className="w-full bg-transparent text-xs text-white placeholder-[#78766d] focus:outline-none"
              />
            </div>
            <div role="listbox" className="max-h-72 overflow-y-auto no-scrollbar">
              {markets
                .filter((m) => matchesSearch(m, q))
                .map((m) => (
                  <button
                    key={m.symbol}
                    type="button"
                    role="option"
                    aria-selected={m.symbol === market.symbol}
                    onClick={() => {
                      onSelect(m);
                      picker.setOpen(false);
                      setQ("");
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-white/[0.05] cursor-pointer ${
                      m.symbol === market.symbol ? "bg-white/[0.04]" : ""
                    }`}
                  >
                    <TokenLogo src={m.token.icon} symbol={m.symbol} size={22} />
                    <span className="text-[13px] font-medium text-white">{m.symbol}</span>
                    <span className="flex items-center gap-1">
                      <MarketBadges market={m} />
                    </span>
                    <span className="ml-auto text-xs tabular-nums text-[#c2c1bc]">{formatProPrice(m.price)}</span>
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Links + short mint */}
      <div className="shrink-0 text-[#c2c1bc]">
        <div className="flex items-center gap-1.5">
          <button type="button" title="Token info" aria-label="Token info" onClick={onShowInfo} className="hover:text-white cursor-pointer">
            <Info className="h-[13px] w-[13px]" />
          </button>
          <span title={`${market.symbol} on X (link disabled in this demo)`} className="text-[#e8e7e3]">
            <XGlyph />
          </span>
        </div>
        <button
          type="button"
          onClick={onCopyMint}
          title="Copy mint address"
          className="group mt-0.5 flex items-center gap-1 text-xs text-[#a8a69f] hover:text-white cursor-pointer"
        >
          {shortMint(market.token.mint)}
          <Copy className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
        </button>
      </div>

      {/* Price */}
      <div className="w-[118px] shrink-0 tabular-nums">
        <div className="text-lg font-medium leading-6 text-white">{formatProPrice(market.price)}</div>
        <div className={`text-xs ${tone}`}>
          {formatPct(market.change24h)} ({abs >= 0 ? "+" : "-"}
          {formatProPrice(Math.abs(abs))})
        </div>
      </div>

      <span className="h-1 w-1 shrink-0 rounded-full bg-[#4a4843]" />

      {/* Stats (scroll on narrow widths, fade at the edge like live) */}
      <div
        className="flex min-w-0 flex-1 items-center gap-8 overflow-x-auto no-scrollbar pl-1"
        style={{ maskImage: "linear-gradient(to right, black 85%, transparent)", WebkitMaskImage: "linear-gradient(to right, black 85%, transparent)" }}
      >
        {stats.map((s) => (
          <div key={s.label} className="shrink-0">
            <div className="flex items-center gap-1 text-xs text-[#a8a69f]">
              {s.label}
              {s.info && <Info className="h-3 w-3" aria-label="Market cap is circulating supply times price" />}
            </div>
            <div className={`text-xs tabular-nums ${s.cls ?? "text-white"}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <button
        type="button"
        data-companion="titan-pro-star"
        onClick={onToggleStar}
        aria-pressed={starred}
        aria-label={starred ? "Remove from watchlist" : "Add to watchlist"}
        title={starred ? "Remove from watchlist" : "Add to watchlist"}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md cursor-pointer"
      >
        <Star className={`h-4 w-4 ${starred ? "fill-[#f2d363] text-[#f2d363]" : "text-[#e8e7e3] hover:text-[#f2d363]"}`} />
      </button>
      <div ref={more.ref} className="relative shrink-0" data-tour="tour-replay">
        <button
          type="button"
          aria-label="More"
          onClick={() => more.setOpen(!more.open)}
          className="flex h-7 w-7 items-center justify-center rounded-md text-[#e8e7e3] hover:text-white cursor-pointer"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
        {more.open && (
          <div className={`${MENU} right-0 top-8 w-52 text-[13px]`} role="menu">
            {[
              { label: "Copy mint address", icon: <Copy className="h-3.5 w-3.5" />, run: onCopyMint },
              { label: "Token info", icon: <Info className="h-3.5 w-3.5" />, run: onShowInfo },
              { label: "Replay guided tour", icon: <PlayCircle className="h-3.5 w-3.5" />, run: onReplayTour },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  more.setOpen(false);
                  item.run();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[#e8e7e3] hover:bg-white/[0.05] cursor-pointer"
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

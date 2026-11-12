"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChartNoAxesColumnIncreasing, Eye, EyeOff, Star } from "lucide-react";
import { useTitan } from "@/lib/products/titan/state";
import {
  TITAN_TICKER_SYMBOLS,
  findToken,
  formatChangePct,
  formatTickerPrice,
} from "@/lib/products/titan/tokens";
import type { Token } from "@/lib/products/titan/types";

/*
 * Second header row: popular / watchlist / hide toggle + a scrolling marquee of token chips.
 * Every price is a hardcoded snapshot from tokens.ts (no network).
 *
 * Watchlist: the source of truth is the shared `watchlist` in Titan state (the token list's
 * star toggles it). This bar mirrors it into localStorage and restores it on first mount.
 */

const STORAGE = {
  watchlist: "titan.watchlist.v1",
  hidden: "titan.ticker.hidden.v1",
  mode: "titan.ticker.mode.v1",
} as const;

type Mode = "popular" | "watchlist";

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // private mode / blocked storage: fall back to defaults
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: preference just won't persist */
  }
}

const POPULAR: Token[] = TITAN_TICKER_SYMBOLS.map((s) => findToken(s)).filter((t): t is Token => !!t);

function TokenLogo({ token }: { token: Token }) {
  const [failed, setFailed] = useState(false);
  if (failed || !token.icon) {
    return (
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2b2927] text-[9px] font-bold text-white">
        {token.symbol.slice(0, 2)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={token.icon}
      alt=""
      width={24}
      height={24}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-6 w-6 shrink-0 rounded-full bg-neutral-800 object-contain"
    />
  );
}

function TickerChip({ token, onSelect }: { token: Token; onSelect: (symbol: string) => void }) {
  const change = token.change24h ?? 0;
  const tone = change >= 0 ? "text-[#00d692]" : "text-[#f34f6a]";
  return (
    <button
      type="button"
      onClick={() => onSelect(token.symbol)}
      title={`Buy ${token.symbol}`}
      className="flex shrink-0 cursor-pointer items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-[#20201d]"
    >
      <TokenLogo token={token} />
      <span className="flex items-center gap-1">
        <span className="text-sm font-medium leading-5 text-white">{token.symbol}</span>
        <span className={`text-xs font-medium tabular-nums leading-4 ${tone}`}>{formatTickerPrice(token.usdPrice)}</span>
        <span className={`text-xs font-medium tabular-nums leading-4 ${tone}`}>{formatChangePct(change)}</span>
      </span>
    </button>
  );
}

function ToggleButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full p-1 transition-colors ${
        active ? "bg-[#0d0d0c] text-[#f2d363]" : "text-[#3b3935] hover:text-[#c2c1bc]"
      }`}
    >
      {children}
    </button>
  );
}

export function TitanTickerBar() {
  const { selectTokenBySymbol, watchlist, toggleWatchlist } = useTitan();
  const [mode, setMode] = useState<Mode>("popular");
  const [hidden, setHidden] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const restoredRef = useRef(false);

  // Restore preferences once (the ref also guards React StrictMode's double effect run,
  // which would otherwise toggle every restored symbol twice and undo it).
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    if (readStorage(STORAGE.hidden) === "1") setHidden(true);
    if (readStorage(STORAGE.mode) === "watchlist") setMode("watchlist");
    const raw = readStorage(STORAGE.watchlist);
    if (raw) {
      try {
        const stored: unknown = JSON.parse(raw);
        if (Array.isArray(stored) && stored.every((s) => typeof s === "string")) {
          const want = new Set(stored as string[]);
          const have = new Set(watchlist);
          for (const s of want) if (!have.has(s)) toggleWatchlist(s);
          for (const s of have) if (!want.has(s)) toggleWatchlist(s);
        }
      } catch {
        /* corrupt value: keep the in-memory default and overwrite it below */
      }
    }
    setHydrated(true);
    // Mount-only by design; later changes flow the other way (state -> storage).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (hydrated) writeStorage(STORAGE.watchlist, JSON.stringify(watchlist));
  }, [watchlist, hydrated]);

  const changeMode = (next: Mode) => {
    setMode(next);
    writeStorage(STORAGE.mode, next);
  };
  const changeHidden = (next: boolean) => {
    setHidden(next);
    writeStorage(STORAGE.hidden, next ? "1" : "0");
  };

  if (hidden) {
    return (
      <div className="flex h-7 w-full items-center px-4 md:px-8 lg:px-10">
        <button
          type="button"
          onClick={() => changeHidden(false)}
          className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[#33312e] bg-[#151513] px-2 py-0.5 text-xs text-[#c2c1bc] transition-colors hover:text-white"
        >
          <Eye className="h-3.5 w-3.5" />
          Show ticker
        </button>
      </div>
    );
  }

  const watched = POPULAR.filter((t) => watchlist.includes(t.symbol)).concat(
    watchlist
      .filter((s) => !TITAN_TICKER_SYMBOLS.includes(s))
      .map((s) => findToken(s))
      .filter((t): t is Token => !!t),
  );
  const tokens = mode === "watchlist" ? watched : POPULAR;
  // A short list does not fill the row; scrolling it would just show the same few chips twice.
  const animate = tokens.length >= 8;

  return (
    <div className="relative flex h-[35px] w-full items-center px-4 md:px-8 lg:px-10 select-none">
      <div className="flex shrink-0 items-center gap-x-2 pr-3">
        <div className="flex w-fit items-center rounded-2xl bg-[#151513] p-1">
          <ToggleButton label="Show popular tokens" active={mode === "popular"} onClick={() => changeMode("popular")}>
            <ChartNoAxesColumnIncreasing className="h-4 w-4" strokeWidth={2.5} />
          </ToggleButton>
          <ToggleButton label="Show watchlist" active={mode === "watchlist"} onClick={() => changeMode("watchlist")}>
            <Star className="h-4 w-4" fill="currentColor" />
          </ToggleButton>
          <ToggleButton label="Hide ticker" active={false} onClick={() => changeHidden(true)}>
            <EyeOff className="h-4 w-4" />
          </ToggleButton>
        </div>
      </div>

      <div className="relative flex h-full min-w-0 flex-1 items-center overflow-hidden">
        <div className="pointer-events-none absolute -left-1 top-0 z-10 h-8 w-[60px] bg-[linear-gradient(270deg,rgba(13,13,12,0)_0%,#0d0d0c_100%)]" />
        <div className="pointer-events-none absolute right-0 top-0 z-10 h-8 w-[60px] bg-[linear-gradient(90deg,rgba(13,13,12,0)_0%,#0d0d0c_100%)]" />

        {tokens.length === 0 ? (
          <p className="pl-4 text-xs text-[#78766d]">
            No starred tokens yet. Star a token in the token list to add it here.
          </p>
        ) : (
          <div
            className="flex w-max items-center hover:[animation-play-state:paused]"
            style={animate ? { animation: `marquee ${tokens.length * 3.5}s linear infinite` } : undefined}
          >
            {(animate ? [0, 1] : [0]).map((copy) => (
              <div key={copy} className="mr-4 flex items-center gap-x-4" aria-hidden={copy === 1 || undefined}>
                {tokens.map((t) => (
                  <TickerChip key={`${copy}-${t.symbol}`} token={t} onSelect={selectTokenBySymbol} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

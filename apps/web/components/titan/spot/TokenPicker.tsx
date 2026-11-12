"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import type { Token } from "@/lib/products/titan/types";
import { useTitan } from "@/lib/products/titan/state";
import { TokenIcon } from "./TokenIcon";
import {
  allTokens,
  formatAmount,
  isDart,
  isVerified,
  MORE_CATEGORIES,
  shortAddress,
  tokenCategories,
  type TokenCategory,
} from "./token-meta";

type Tab = "Watchlist" | TokenCategory;

const POPULAR = ["SOL", "USDC", "USDT"];

/** Small gold "verified/DART" glyph next to a token name. */
function DartMark() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-[#f2d363]" aria-label="DART">
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 4.5v3.5l2.5 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function TokenPicker({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (t: Token) => void;
}) {
  const { watchlist, walletConnected, getUserBalance } = useTitan();
  const [query, setQuery] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [tab, setTab] = useState<Tab>("Trending");
  const [moreOpen, setMoreOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setMoreOpen(false);
    const t = setTimeout(() => inputRef.current?.focus(), 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTokens().filter((t) => {
      if (verifiedOnly && !isVerified(t)) return false;
      if (q) {
        // Search covers every list, like the live picker.
        return t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q) || t.mint.toLowerCase() === q;
      }
      if (tab === "Watchlist") return watchlist.includes(t.symbol);
      return tokenCategories(t).includes(tab);
    });
  }, [query, verifiedOnly, tab, watchlist]);

  if (!open) return null;

  const popular = POPULAR.map((s) => allTokens().find((t) => t.symbol === s)).filter(Boolean) as Token[];
  const tabBtn = (name: Tab, label: ReactNode = name) => (
    <button
      key={name}
      type="button"
      onClick={() => {
        setTab(name);
        setMoreOpen(false);
      }}
      className={`inline-flex h-[30px] items-center gap-1 rounded-full px-1.5 text-sm font-medium transition-colors ${
        tab === name ? "text-white" : "text-[#c2c1bc] hover:text-white"
      }`}
    >
      {label}
    </button>
  );
  const moreActive = MORE_CATEGORIES.includes(tab as TokenCategory);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[144px] backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Select token"
        className="flex max-h-[525px] w-full max-w-[532px] flex-col overflow-hidden rounded-2xl border border-[#33312e] bg-[#151513] shadow-2xl"
      >
        {/* Search row */}
        <div className="flex h-[62px] shrink-0 items-center gap-3 border-b border-[#33312e] pl-5 pr-4">
          <Search className="h-4 w-4 shrink-0 text-[#c2c1bc]" />
          <div className="relative min-w-0 flex-1">
            {!query && (
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center text-base text-[#c2c1bc]">
                Search for&nbsp;<span className="text-[#f2d363]">token</span>
              </span>
            )}
            <input
              ref={inputRef}
              data-companion="titan-token-search"
              aria-label="Search for token"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-base text-white outline-none"
            />
          </div>
          <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm text-white">
            Verified only
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="h-[15px] w-[15px] cursor-pointer appearance-none rounded border border-[#3b3935] bg-transparent checked:border-[#f2d363] checked:bg-[#f2d363]"
            />
          </label>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-white hover:bg-white/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="shrink-0 px-4 pt-[15px]">
          <h3 className="text-base text-[#a8a69f]">Popular</h3>
          <div className="mt-[7px] flex gap-2">
            {popular.map((t) => (
              <button
                key={t.symbol}
                type="button"
                title={t.symbol}
                onClick={() => onSelect(t)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#33312e] bg-[#20201d] hover:border-[#f2d363]/60"
              >
                <TokenIcon token={t} size={23} />
              </button>
            ))}
          </div>

          <div className="relative mt-4 flex items-center gap-[14px]">
            {tabBtn("Watchlist")}
            {tabBtn(
              "DART",
              <>
                <DartMark />
                DART
              </>,
            )}
            {tabBtn("Trending")}
            {tabBtn(
              "Backpack",
              <>
                <span className="inline-block h-3 w-2.5 rounded-[3px] bg-[#e33e3f]" aria-hidden />
                Backpack
              </>,
            )}
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={`inline-flex h-[30px] items-center gap-1 px-1.5 text-sm font-medium ${
                moreActive ? "text-white" : "text-[#c2c1bc] hover:text-white"
              }`}
            >
              {moreActive ? tab : "More"}
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {moreOpen && (
              <div className="absolute left-[300px] top-9 z-10 w-40 rounded-xl border border-[#33312e] bg-[#20201d] p-1 shadow-xl">
                {MORE_CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setTab(c);
                      setMoreOpen(false);
                    }}
                    className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm ${
                      tab === c ? "text-white bg-white/5" : "text-[#c2c1bc] hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto pb-2">
          {rows.length === 0 && (
            <p className="px-5 py-10 text-center text-sm text-[#a8a69f]">
              {tab === "Watchlist" && !query ? "Your watchlist is empty." : "No tokens found."}
            </p>
          )}
          {rows.map((t) => (
            <button
              key={t.mint}
              type="button"
              data-companion={`titan-token-option-${t.symbol}`}
              onClick={() => onSelect(t)}
              className="flex h-[72px] w-full items-center gap-3 px-4 text-left transition-colors hover:bg-white/[0.03]"
            >
              <TokenIcon token={t} size={32} verifiedBadge={isVerified(t)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-base font-medium text-white">
                  <span className="truncate">{t.name}</span>
                  {isDart(t) && <DartMark />}
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-sm text-[#c2c1bc]">
                  <span>{t.symbol}</span>
                  <span className="h-1 w-1 rounded-full bg-[#3b3935]" />
                  <span className="text-[#a8a69f]">{shortAddress(t.mint)}</span>
                </div>
              </div>
              <span className="shrink-0 text-sm text-[#a8a69f]">
                Balance: <span className="text-white">{walletConnected ? formatAmount(getUserBalance(t.symbol)) : "-"}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

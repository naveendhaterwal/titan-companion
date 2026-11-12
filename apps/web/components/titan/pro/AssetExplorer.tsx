"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowRightLeft, MoreHorizontal, Search, Star } from "lucide-react";
import {
  PRO_CATEGORIES,
  formatCompactUsd,
  formatPct,
  formatProPrice,
  matchesSearch,
  sortMarkets,
  type MemeSubFilter,
  type ProCategory,
  type ProMarket,
  type SortKey,
} from "./data";
import { CheckBox, DartMark, MENU, MarketBadges, PANEL, Switch, TokenLogo, usePopover } from "./ui";

export type ExplorerScope = "all" | "tokens" | "watchlist";

const SCOPES: { id: ExplorerScope; label: string }[] = [
  { id: "all", label: "All" },
  { id: "tokens", label: "Your tokens" },
  { id: "watchlist", label: "Watchlist" },
];

const SORTS: { id: SortKey; label: string }[] = [
  { id: "volume", label: "24h volume" },
  { id: "marketCap", label: "Market cap" },
  { id: "change", label: "24h change" },
];

const DEFAULT_SCOPE_KEY = "titan-pro-default-scope";

function readStoredScope(): ExplorerScope | null {
  try {
    const v = window.localStorage.getItem(DEFAULT_SCOPE_KEY);
    return v === "all" || v === "tokens" || v === "watchlist" ? v : null;
  } catch {
    return null;
  }
}

export function AssetExplorer({
  markets,
  selectedSymbol,
  onSelect,
  category,
  setCategory,
  walletConnected,
  balanceOf,
  isWatchlisted,
  toggleWatchlist,
}: {
  markets: ProMarket[];
  selectedSymbol: string;
  onSelect: (m: ProMarket) => void;
  category: ProCategory;
  setCategory: (c: ProCategory) => void;
  walletConnected: boolean;
  balanceOf: (symbol: string) => number;
  isWatchlisted: (symbol: string) => boolean;
  toggleWatchlist: (symbol: string) => void;
}) {
  const [scope, setScope] = useState<ExplorerScope>("all");
  const [defaultScope, setDefaultScope] = useState<ExplorerScope>("all");
  const [query, setQuery] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey | "default">("default");
  const [dartOnly, setDartOnly] = useState(false);
  const [visibleCats, setVisibleCats] = useState<ProCategory[]>(PRO_CATEGORIES);
  const [memeSub, setMemeSub] = useState<MemeSubFilter | null>(null);
  const settings = usePopover();
  const panelOpts = usePopover();

  // The stored default scope is read after mount so SSR and first client render agree.
  useEffect(() => {
    const s = readStoredScope();
    if (s) {
      setDefaultScope(s);
      setScope(s);
    }
  }, []);

  const chooseDefaultScope = (s: ExplorerScope) => {
    setDefaultScope(s);
    setScope(s);
    try {
      window.localStorage.setItem(DEFAULT_SCOPE_KEY, s);
    } catch {
      /* storage blocked: the choice still applies for this visit */
    }
  };

  const rows = useMemo(() => {
    const list = markets.filter((m) => {
      if (!matchesSearch(m, query)) return false;
      if (verifiedOnly && !m.token.verified) return false;
      if (dartOnly && !m.dart) return false;
      if (scope === "watchlist") return isWatchlisted(m.symbol);
      if (scope === "tokens") return walletConnected && balanceOf(m.symbol) > 0;
      // A search looks across every market; categories only narrow the browse view.
      if (query.trim()) return true;
      if (!m.categories.includes(category)) return false;
      if (category === "Memes" && memeSub) return m.memeSub === memeSub;
      return true;
    });
    return sortMarkets(list, sortKey);
  }, [markets, query, verifiedOnly, dartOnly, scope, category, memeSub, sortKey, isWatchlisted, walletConnected, balanceOf]);

  const emptyText =
    scope === "tokens" && !walletConnected
      ? "Connect a wallet to see the tokens you hold."
      : scope === "watchlist"
        ? "Star a token to add it to your watchlist."
        : "No assets match these filters.";

  return (
    <aside data-tour="explorer" className={`${PANEL} flex h-full min-h-0 flex-col overflow-hidden p-3`}>
      {/* Scope tabs + list settings */}
      <div className="flex items-center justify-between">
        <div data-tour="explorer-scopes" className="flex items-center gap-1">
          {SCOPES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScope(s.id)}
              className={`rounded-full px-1.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                scope === s.id ? "bg-[#2b2927] text-white" : "text-white/90 hover:text-white"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div ref={settings.ref} className="relative" data-tour="explorer-settings">
          <button
            type="button"
            aria-label="Token list settings"
            title="Token list settings"
            onClick={() => settings.setOpen(!settings.open)}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[#c2c1bc] hover:text-white cursor-pointer"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
          </button>
          {settings.open && (
            <div className={`${MENU} right-0 top-7 w-52 text-[13px]`} role="menu">
              <div className="px-2 pb-1 pt-1 text-[11px] uppercase tracking-wide text-[#78766d]">Default</div>
              {SCOPES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={defaultScope === s.id}
                  onClick={() => chooseDefaultScope(s.id)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[#e8e7e3] hover:bg-white/[0.05] cursor-pointer"
                >
                  {s.label}
                  {defaultScope === s.id && <span className="h-1.5 w-1.5 rounded-full bg-[#f2d363]" />}
                </button>
              ))}
              <div className="my-1 h-px bg-white/[0.07]" />
              <div className="px-2 pb-1 pt-1 text-[11px] uppercase tracking-wide text-[#78766d]">Sort by</div>
              {SORTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={sortKey === s.id}
                  onClick={() => setSortKey(sortKey === s.id ? "default" : s.id)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[#e8e7e3] hover:bg-white/[0.05] cursor-pointer"
                >
                  {s.label}
                  {sortKey === s.id && <span className="text-[11px] text-[#f2d363]">↓</span>}
                </button>
              ))}
              <div className="my-1 h-px bg-white/[0.07]" />
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={dartOnly}
                onClick={() => setDartOnly(!dartOnly)}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[#e8e7e3] hover:bg-white/[0.05] cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <DartMark size={13} /> DART only
                </span>
                <CheckBox checked={dartOnly} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Search + verified-only switch */}
      <div
        data-tour="explorer-search"
        className="mt-[13px] flex h-10 items-center gap-2 rounded-full border border-white/[0.12] py-2 pl-3 pr-2 focus-within:border-white/25"
      >
        <Search className="h-4 w-4 shrink-0 text-[#c2c1bc]" />
        <input
          type="text"
          data-companion="titan-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for asset..."
          aria-label="Search for asset"
          className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-[#a8a69f] focus:outline-none"
        />
        <Switch on={verifiedOnly} onToggle={() => setVerifiedOnly(!verifiedOnly)} label="Verified tokens only" />
      </div>

      {/* Category pills + panel options */}
      <div className="mt-2 flex items-center justify-between">
        <div data-tour="explorer-categories" className="flex min-w-0 items-center gap-1 overflow-x-auto no-scrollbar">
          {PRO_CATEGORIES.filter((c) => visibleCats.includes(c)).map((cat) => (
            <button
              key={cat}
              type="button"
              data-companion="titan-pro-category"
              onClick={() => {
                setCategory(cat);
                if (cat !== "Memes") setMemeSub(null);
              }}
              className={`flex items-center gap-1 rounded-full px-2 py-1 text-xs transition-colors cursor-pointer ${
                category === cat && !query.trim() ? "bg-[#2b2927] text-white" : "text-[#c2c1bc] hover:text-white"
              }`}
            >
              {cat === "DART" && <DartMark size={12} />}
              {cat}
            </button>
          ))}
        </div>
        <div ref={panelOpts.ref} className="relative">
          <button
            type="button"
            aria-label="Panel options"
            title="Panel options"
            onClick={() => panelOpts.setOpen(!panelOpts.open)}
            className="flex h-6 w-6 items-center justify-center rounded-md text-[#c2c1bc] hover:text-white cursor-pointer"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
          {panelOpts.open && (
            <div className={`${MENU} right-0 top-7 w-56 text-sm`} role="menu">
              {PRO_CATEGORIES.map((c) => {
                const on = visibleCats.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    onClick={() => {
                      // Keep at least one category so the list never disappears entirely.
                      if (on && visibleCats.length === 1) return;
                      const next = on ? visibleCats.filter((x) => x !== c) : PRO_CATEGORIES.filter((x) => x === c || visibleCats.includes(x));
                      setVisibleCats(next);
                      if (on && category === c) setCategory(next[0]!);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-[#e8e7e3] hover:bg-white/[0.05] cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      {c === "DART" && <DartMark size={13} />}
                      {c}
                    </span>
                    <CheckBox checked={on} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Meme sub-filters */}
      {category === "Memes" && !query.trim() && scope === "all" && (
        <div data-tour="explorer-subfilters" className="mt-2 flex items-center gap-1">
          {(["Stonk", "Pump"] as MemeSubFilter[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setMemeSub(memeSub === s ? null : s)}
              className={`flex items-center gap-1 rounded-full px-2 py-1 text-xs cursor-pointer ${
                memeSub === s ? "bg-[#2b2927] text-white" : "text-[#e8e7e3] hover:text-white"
              }`}
            >
              <span className={s === "Stonk" ? "text-[#7aa2ff]" : "text-[#4ade80]"}>{s === "Stonk" ? "⟋" : "●"}</span>
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Rows */}
      <div className="-mx-1 mt-2 min-h-0 flex-1 overflow-y-auto px-1 no-scrollbar">
        {rows.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#78766d]">{emptyText}</div>
        ) : (
          rows.map((m) => {
            const selected = m.symbol === selectedSymbol;
            const starred = isWatchlisted(m.symbol);
            return (
              <div
                key={m.symbol}
                role="button"
                tabIndex={0}
                data-companion="titan-pro-token"
                data-token={m.symbol}
                aria-current={selected ? "true" : undefined}
                onClick={() => onSelect(m)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(m);
                  }
                }}
                className={`group flex h-14 items-center gap-3 rounded-xl px-2 transition-colors cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#f2d363]/50 ${
                  selected ? "bg-white/[0.04]" : "hover:bg-white/[0.03]"
                }`}
              >
                <TokenLogo src={m.token.icon} symbol={m.symbol} size={32} verified={m.token.verified} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-white">{m.symbol}</span>
                    <MarketBadges market={m} />
                  </div>
                  <div className="text-xs text-[#a8a69f]">MC:{formatCompactUsd(m.marketCap)}</div>
                </div>
                <button
                  type="button"
                  aria-label={starred ? `Remove ${m.symbol} from watchlist` : `Add ${m.symbol} to watchlist`}
                  aria-pressed={starred}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleWatchlist(m.symbol);
                  }}
                  className={`flex h-6 w-6 items-center justify-center rounded-md transition-opacity cursor-pointer ${
                    starred ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${starred ? "fill-[#f2d363] text-[#f2d363]" : "text-[#78766d] hover:text-[#f2d363]"}`} />
                </button>
                <div className="text-right tabular-nums">
                  <div className="text-sm font-medium text-white">{formatProPrice(m.price)}</div>
                  <div className={`text-xs ${m.change24h >= 0 ? "text-[#00d692]" : "text-[#f34f6a]"}`}>{formatPct(m.change24h)}</div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

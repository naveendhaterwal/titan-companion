"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeInfo,
  BookOpen,
  ChevronDown,
  Copy,
  ExternalLink,
  Flame,
  LogOut,
  Timer,
  Trophy,
  User,
} from "lucide-react";
import { useTitan } from "@/lib/products/titan/state";
import { TOKEN_SOL, formatChangePct, formatTickerPrice } from "@/lib/products/titan/tokens";

/** Live header measurements at 1440px: 88px tall, 40px side padding, 40px logo→nav gap, 16px nav text. */

const NAV_ITEMS = [
  { href: "/titan/swap", label: "Swap", companion: "titan-nav-swap", alwaysShown: true },
  { href: "/titan/pro", label: "Pro", companion: "titan-nav-pro", alwaysShown: true },
  { href: "/titan/profile", label: "Profile", companion: undefined, alwaysShown: false },
  { href: "/titan/rewards", label: "Rewards", companion: undefined, alwaysShown: false },
];

type MoreItem = {
  label: string;
  description: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  external?: boolean;
  companion?: string;
};

const MORE_ITEMS: MoreItem[] = [
  { label: "Leaderboard", description: "Discover the top traders on Titan.", href: "/titan/leaderboard", icon: Trophy },
  { label: "Forge", description: "Manage your token cleanup and track your rewards.", href: "/titan/forge", icon: Flame },
  { label: "About", description: "How Titan Exchange works.", href: "https://about.titan.exchange/", icon: BadgeInfo, external: true },
  // Not in the live menu: kept because this clone has them (and the companion pet points at titan-nav-limit).
  { label: "Limit Orders", description: "Buy or sell at a price you set.", href: "/titan/limit", icon: Timer, companion: "titan-nav-limit" },
  { label: "Docs", description: "Guides and API notes (independent demo summary).", href: "/titan/docs", icon: BookOpen, companion: "titan-nav-docs" },
];

/** "So11111111111111111111111111111111111111112" -> "So11...1112"; already-short addresses pass through. */
function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 4)}...${address.slice(-4)}` : address;
}

/** Closes a popover on outside pointer-down or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

/** Neutral clone mark (not Titan's artwork): a ring with a peak. */
function CloneMark() {
  return (
    <svg viewBox="0 0 28 28" fill="none" className="h-7 w-7" aria-hidden>
      <circle cx="14" cy="14" r="12" stroke="currentColor" strokeWidth="2" />
      <path d="M8 18.5 12.5 10l3 5 1.8-2.6L20 18.5H8Z" fill="currentColor" />
    </svg>
  );
}

/** Generic three-bar glyph used for the SOL price chip. */
function SolGlyph() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden>
      <path d="M4 3h10l-2 2H2l2-2Z" />
      <path d="M2 7h10l2 2H4L2 7Z" />
      <path d="M4 11h10l-2 2H2l2-2Z" />
    </svg>
  );
}

export function TitanHeader() {
  const pathname = usePathname() ?? "";
  const { walletConnected, walletAddress, setWalletModalOpen, disconnectWallet, showToast } = useTitan();
  const [moreOpen, setMoreOpen] = useState(false);
  const [walletMenuOpen, setWalletMenuOpen] = useState(false);
  const moreRef = useDismiss(moreOpen, () => setMoreOpen(false));
  const walletRef = useDismiss(walletMenuOpen, () => setWalletMenuOpen(false));

  // Close menus when navigating.
  useEffect(() => {
    setMoreOpen(false);
    setWalletMenuOpen(false);
  }, [pathname]);

  // A disconnect from elsewhere must not leave the wallet menu floating.
  useEffect(() => {
    if (!walletConnected) setWalletMenuOpen(false);
  }, [walletConnected]);

  const isActive = (href: string) =>
    href === "/titan/swap"
      ? pathname === "/titan/swap" || pathname === "/titan" || pathname === "/"
      : pathname.startsWith(href);
  const moreActive = MORE_ITEMS.some((i) => !i.external && pathname.startsWith(i.href));

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(walletAddress);
      showToast("Demo wallet address copied", "success");
    } catch {
      showToast(`Copy failed. Address: ${walletAddress}`, "error");
    }
    setWalletMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0d0d0c] select-none">
      <div className="flex h-[88px] w-full items-center justify-between px-4 md:px-8 lg:px-10">
        {/* Left: clone mark + wordmark, then nav */}
        <nav className="flex items-center gap-6 lg:gap-10">
          <Link href="/titan/swap" className="group flex h-7 w-32 shrink-0 items-center gap-2 text-[#fffdf7]" aria-label="Titan clone home">
            <span className="transition-colors group-hover:text-[#f2d363]">
              <CloneMark />
            </span>
            <span className="text-[25px] font-bold leading-none tracking-[0.1em]">TITAN</span>
          </Link>

          <div className="flex items-center gap-1 lg:gap-2">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                data-companion={item.companion}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`${item.alwaysShown ? "inline-block" : "hidden md:inline-block"} px-3 text-base font-medium leading-6 transition-colors lg:px-4 ${
                  isActive(item.href) ? "text-white" : "text-[#c2c1bc] hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            ))}

            {/* More dropdown */}
            <div ref={moreRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((o) => !o)}
                className={`inline-flex cursor-pointer items-center gap-2 px-3 text-base font-medium leading-6 transition-colors lg:px-4 ${
                  moreOpen || moreActive ? "text-white" : "text-[#c2c1bc] hover:text-white"
                }`}
              >
                <span>More</span>
                <ChevronDown className={`h-4 w-4 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
              </button>

              {moreOpen && (
                <div
                  role="menu"
                  className="absolute left-1/2 top-[calc(100%+8px)] z-50 w-[min(560px,calc(100vw-32px))] -translate-x-1/2 rounded-xl border border-[#33312e] bg-[#151513] p-1.5 shadow-2xl"
                >
                  {MORE_ITEMS.map(({ label, description, href, icon: Icon, external, companion }) => {
                    const body = (
                      <>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2d363]/10">
                          <Icon className="h-6 w-6 text-[#f2d363]" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="text-base font-medium leading-6 text-white">{label}</span>
                          <span className="truncate text-xs leading-4 text-[#c2c1bc]">{description}</span>
                        </span>
                        {external && <ExternalLink className="h-4 w-4 shrink-0 text-[#c2c1bc]" />}
                      </>
                    );
                    const cls =
                      "flex items-center gap-2 rounded-md p-2 transition-colors hover:bg-[#20201d] focus-visible:bg-[#20201d] outline-none";
                    return external ? (
                      <a key={href} role="menuitem" href={href} target="_blank" rel="noreferrer" onClick={() => setMoreOpen(false)} className={cls}>
                        {body}
                      </a>
                    ) : (
                      <Link
                        key={href}
                        role="menuitem"
                        href={href}
                        data-companion={companion}
                        onClick={() => setMoreOpen(false)}
                        className={cls}
                      >
                        {body}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </nav>

        {/* Right: SOL price chip, then wallet */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() =>
              showToast(
                `SOL ${formatTickerPrice(TOKEN_SOL.usdPrice)} (${formatChangePct(TOKEN_SOL.change24h ?? 0)} 24h) - hardcoded snapshot, independent demo`,
                "info",
              )
            }
            title="SOL price (snapshot)"
            className="hidden cursor-pointer items-center gap-1.5 text-sm leading-5 text-white transition-opacity hover:opacity-80 sm:flex"
          >
            <SolGlyph />
            <span className="tabular-nums">{formatTickerPrice(TOKEN_SOL.usdPrice)}</span>
          </button>

          {walletConnected ? (
            <div ref={walletRef} className="relative">
              <button
                type="button"
                data-companion="titan-connect-wallet"
                aria-haspopup="menu"
                aria-expanded={walletMenuOpen}
                onClick={() => setWalletMenuOpen((o) => !o)}
                className="flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#33312e] bg-[#151513] px-4 text-base font-medium text-white transition-colors hover:bg-[#20201d]"
              >
                <span className="h-2 w-2 rounded-full bg-[#00d692]" />
                <span className="tabular-nums">{shortAddress(walletAddress)}</span>
                <ChevronDown className={`h-4 w-4 text-[#c2c1bc] transition-transform ${walletMenuOpen ? "rotate-180" : ""}`} />
              </button>

              {walletMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 rounded-xl border border-[#33312e] bg-[#151513] p-1.5 shadow-2xl"
                >
                  <p className="px-2 pb-1.5 pt-1 text-xs text-[#78766d]">Simulated demo wallet (no keys)</p>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={copyAddress}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-medium text-white hover:bg-[#20201d]"
                  >
                    <Copy className="h-4 w-4 text-[#c2c1bc]" />
                    Copy address
                  </button>
                  <Link
                    href="/titan/profile"
                    role="menuitem"
                    onClick={() => setWalletMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-white hover:bg-[#20201d]"
                  >
                    <User className="h-4 w-4 text-[#c2c1bc]" />
                    Profile
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setWalletMenuOpen(false);
                      disconnectWallet();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-medium text-[#f34f6a] hover:bg-[#20201d]"
                  >
                    <LogOut className="h-4 w-4" />
                    Disconnect
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              data-companion="titan-connect-wallet"
              onClick={() => setWalletModalOpen(true)}
              className="h-10 cursor-pointer rounded-full bg-[#f2d363] px-4 text-base font-medium text-[#0d0d0c] transition-colors hover:bg-[#ffe175] active:scale-[0.98]"
            >
              Connect Wallet
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

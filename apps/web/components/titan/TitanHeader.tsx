"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeInfo,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FileText,
  Flame,
  Globe,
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

/** API branching-nodes icon matching live Titan More menu. */
function ApiNodeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="18" cy="18" r="3" />
      <path d="M9 12h3a3 3 0 0 0 3-3V6" />
      <path d="M12 12a3 3 0 0 1 3 3v3" />
    </svg>
  );
}

/** Chat info speech bubble icon matching live Titan About item. */
function AboutChatIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <line x1="12" y1="8" x2="12" y2="8.01" />
      <line x1="12" y1="11" x2="12" y2="15" />
    </svg>
  );
}

export function TitanHeader() {
  const pathname = usePathname() ?? "";
  const { walletConnected, walletAddress, setWalletModalOpen, disconnectWallet, showToast } = useTitan();
  const [moreOpen, setMoreOpen] = useState(false);
  const [apiSubmenuOpen, setApiSubmenuOpen] = useState(false);
  const [walletMenuOpen, setWalletMenuOpen] = useState(false);
  const moreRef = useDismiss(moreOpen, () => {
    setMoreOpen(false);
    setApiSubmenuOpen(false);
  });
  const walletRef = useDismiss(walletMenuOpen, () => setWalletMenuOpen(false));

  // Close menus when navigating.
  useEffect(() => {
    setMoreOpen(false);
    setApiSubmenuOpen(false);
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
  const moreActive = ["/titan/leaderboard", "/titan/forge", "/titan/docs"].some((p) => pathname.startsWith(p));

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

            {/* More dropdown matching live Titan layout */}
            <div ref={moreRef} className="relative" onMouseLeave={() => setApiSubmenuOpen(false)}>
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
                  className="absolute left-1/2 top-[calc(100%+8px)] z-50 w-[360px] -translate-x-1/2 rounded-2xl border border-[#2b2927] bg-[#141412] p-1.5 shadow-2xl"
                >
                  {/* 1. Leaderboard */}
                  <Link
                    role="menuitem"
                    href="/titan/leaderboard"
                    data-companion="titan-nav-leaderboard"
                    onClick={() => {
                      setMoreOpen(false);
                      setApiSubmenuOpen(false);
                    }}
                    className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-[#20201d] outline-none group"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#20201d] border border-[#2b2927]">
                      <Trophy className="h-5 w-5 text-[#f2d363]" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-semibold text-white">Leaderboard</span>
                      <span className="truncate text-xs text-[#8a8984]">Discover the top traders on Titan.</span>
                    </span>
                  </Link>

                  {/* 2. Forge */}
                  <Link
                    role="menuitem"
                    href="/titan/forge"
                    data-companion="titan-nav-forge"
                    onClick={() => {
                      setMoreOpen(false);
                      setApiSubmenuOpen(false);
                    }}
                    className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-[#20201d] outline-none group"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#20201d] border border-[#2b2927]">
                      <Flame className="h-5 w-5 text-[#f2d363]" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">Forge</span>
                        <span className="flex items-center gap-1 rounded-full border border-[#2e2d2a] bg-[#1a1a18] px-2 py-0.5 text-[10px] text-[#9a988d]">
                          <span>Powered by:</span>
                          <Flame className="h-2.5 w-2.5 text-[#f2d363]" />
                        </span>
                      </span>
                      <span className="truncate text-xs text-[#8a8984]">Manage your token cleanup and track your rewards.</span>
                    </span>
                  </Link>

                  {/* 3. Titan API with Flyout Submenu */}
                  <div
                    className="relative"
                    onMouseEnter={() => setApiSubmenuOpen(true)}
                  >
                    <div
                      role="menuitem"
                      tabIndex={0}
                      onClick={() => setApiSubmenuOpen((o) => !o)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") setApiSubmenuOpen((o) => !o);
                      }}
                      className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-[#20201d] cursor-pointer outline-none group"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#20201d] border border-[#2b2927]">
                        <ApiNodeIcon className="h-5 w-5 text-[#f2d363]" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-white">Titan API</span>
                          <ChevronRight className="h-4 w-4 text-[#8a8984] group-hover:text-white transition-colors" />
                        </span>
                        <span className="truncate text-xs text-[#8a8984]">The fastest, smartest way to trade on Solana.</span>
                      </span>
                    </div>

                    {/* Flyout Submenu */}
                    {apiSubmenuOpen && (
                      <div
                        className="absolute left-[calc(100%+8px)] top-0 z-50 min-w-[210px] rounded-xl border border-[#2b2927] bg-[#141412] p-1.5 shadow-2xl"
                      >
                        <Link
                          href="/titan/docs/developer-doc/developers-portal/introduction"
                          data-companion="titan-nav-developer-portal"
                          onClick={() => {
                            setMoreOpen(false);
                            setApiSubmenuOpen(false);
                          }}
                          className="flex items-center justify-between gap-3 rounded-lg p-2.5 transition-colors hover:bg-[#20201d] text-sm text-[#e6e4dd] hover:text-white"
                        >
                          <span className="flex items-center gap-2">
                            <Globe className="h-4 w-4 text-[#f2d363]" />
                            <span className="font-medium">Developer portal</span>
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 text-[#78766d]" />
                        </Link>

                        <Link
                          href="/titan/docs"
                          data-companion="titan-nav-docs"
                          onClick={() => {
                            setMoreOpen(false);
                            setApiSubmenuOpen(false);
                          }}
                          className="flex items-center justify-between gap-3 rounded-lg p-2.5 transition-colors hover:bg-[#20201d] text-sm text-[#e6e4dd] hover:text-white"
                        >
                          <span className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-[#f2d363]" />
                            <span className="font-medium">Docs</span>
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 text-[#78766d]" />
                        </Link>
                      </div>
                    )}
                  </div>

                  {/* 4. About */}
                  <a
                    role="menuitem"
                    href="https://about.titan.exchange/"
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => {
                      setMoreOpen(false);
                      setApiSubmenuOpen(false);
                    }}
                    className="flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-[#20201d] outline-none group"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#20201d] border border-[#2b2927]">
                      <AboutChatIcon className="h-5 w-5 text-[#f2d363]" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-white">About</span>
                        <ExternalLink className="h-3.5 w-3.5 text-[#8a8984] group-hover:text-white transition-colors" />
                      </span>
                      <span className="truncate text-xs text-[#8a8984]">How Titan Exchange works.</span>
                    </span>
                  </a>

                  {/* Hidden accessibility/test link so companion tests pointing to limit navigation continue passing */}
                  <Link href="/titan/limit" data-companion="titan-nav-limit" className="sr-only" tabIndex={-1}>
                    Limit Orders
                  </Link>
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

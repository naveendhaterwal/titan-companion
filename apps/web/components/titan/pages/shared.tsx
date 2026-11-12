"use client";

import { displaySerif } from "@/lib/fonts";
import { useTitan } from "@/lib/products/titan/state";

/** Serif heading style shared with the rewards page (live uses a licensed serif; Fraunces stands in). */
export const serif = "font-[family-name:var(--font-display)] font-normal tracking-[-0.01em]";

/** 1280px column used by titan.exchange's content pages at 1440px. */
export function PageColumn({ children, className = "", width = "max-w-[1280px]", companion }: { children: React.ReactNode; className?: string; width?: string; companion: string }) {
  return (
    <div data-companion={companion} className={`${displaySerif.variable} mx-auto w-full ${width} pb-20 ${className}`}>
      {children}
    </div>
  );
}

/** Live's logged-out view for /profile and /forge: serif title, one line, gold pill. */
export function ConnectWalletGate({ companion }: { companion: string }) {
  const { setWalletModalOpen } = useTitan();
  return (
    <section data-companion={companion} className="flex flex-col items-center pt-[120px] text-center">
      <h1 className={`${serif} text-[32px] leading-[40px] text-white`}>Connect your wallet</h1>
      <p className="mt-2 text-base leading-6 text-[#e3e3e3]">Please connect your wallet to continue.</p>
      <button
        type="button"
        onClick={() => setWalletModalOpen(true)}
        className="mt-6 h-12 rounded-full bg-[#f2d363] px-6 text-base font-medium text-[#0d0d0c] transition hover:brightness-105 active:scale-95"
      >
        Connect Wallet
      </button>
    </section>
  );
}

export function SimulatedPill() {
  return <span className="rounded-full border border-[#33312e] px-2 py-0.5 text-xs leading-4 text-[#a8a69f]">Simulated</span>;
}

/** Letter avatar instead of remote token logos (the clone makes no network calls for these pages). */
export function LetterAvatar({ text, size = 32, gold = false }: { text: string; size?: number; gold?: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${gold ? "bg-[#f2d363] text-[#0d0d0c]" : "bg-[#20201d] text-white"}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {text.replace(/^0x/i, "").slice(0, 2).toUpperCase()}
    </span>
  );
}

export const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;

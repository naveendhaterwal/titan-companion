"use client";

/*
 * Small presentational pieces shared by the Pro panels: token logo with verified mark,
 * list badges, a click-outside popover hook and a toggle switch. Badges are simple
 * generic glyphs drawn here, not Titan artwork.
 */
import React, { useEffect, useRef, useState } from "react";
import type { ProMarket, TokenBadge } from "./data";

export const PANEL = "rounded-3xl border border-white/[0.07] bg-[#151513]";

export function TokenLogo({
  src,
  symbol,
  size = 32,
  verified = false,
}: {
  src?: string;
  symbol: string;
  size?: number;
  verified?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const dot = Math.max(10, Math.round(size * 0.4));
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          onError={() => setFailed(true)}
          className="rounded-full object-cover bg-[#20201d]"
          style={{ width: size, height: size }}
          draggable={false}
        />
      ) : (
        <span
          className="flex items-center justify-center rounded-full bg-[#2b2927] font-semibold text-[#c2c1bc]"
          style={{ width: size, height: size, fontSize: size * 0.38 }}
        >
          {symbol.slice(0, 1)}
        </span>
      )}
      {verified && (
        <span
          className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full bg-[#00d692] ring-2 ring-[#151513]"
          style={{ width: dot, height: dot }}
          aria-label="Verified"
        >
          <svg viewBox="0 0 10 10" width={dot * 0.7} height={dot * 0.7} aria-hidden>
            <path d="M2.2 5.2 4.1 7l3.7-4" fill="none" stroke="#0d0d0c" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
    </span>
  );
}

/** Gold coin glyph marking DART-enabled tokens. */
export function DartMark({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-label="DART enabled" role="img" className="shrink-0">
      <circle cx="8" cy="8" r="6.6" fill="none" stroke="#f2d363" strokeWidth="1.6" />
      <path d="M5.2 8.4 7.3 10.4 10.9 5.8" fill="none" stroke="#f2d363" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BadgeGlyph({ badge }: { badge: TokenBadge }) {
  if (badge === "xstock")
    return (
      <svg viewBox="0 0 14 14" width="14" height="14" aria-label="Tokenized stock" role="img">
        <path d="M3 3l8 8M11 3l-8 8" stroke="#2dd4bf" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  if (badge === "securities")
    return (
      <svg viewBox="0 0 14 14" width="13" height="13" aria-label="Securities token" role="img">
        <rect x="3" y="6" width="8" height="6" rx="1.2" fill="#f34f6a" />
        <path d="M4.8 6V4.6a2.2 2.2 0 0 1 4.4 0V6" fill="none" stroke="#f34f6a" strokeWidth="1.4" />
      </svg>
    );
  if (badge === "pump")
    return (
      <svg viewBox="0 0 14 14" width="13" height="13" aria-label="Launchpad token" role="img">
        <rect x="1.5" y="4.5" width="11" height="5" rx="2.5" transform="rotate(-40 7 7)" fill="#e7f6ec" />
        <path d="M7 7 10.2 4.3a2.5 2.5 0 0 1 1.7 3.4L9 10" transform="rotate(0)" fill="#4ade80" />
      </svg>
    );
  return (
    <svg viewBox="0 0 14 14" width="13" height="13" aria-label="Stonk token" role="img">
      <path d="M2 10 6 6l2 2 4-4" fill="none" stroke="#7aa2ff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MarketBadges({ market }: { market: ProMarket }) {
  return (
    <>
      {market.tag && (
        <span className="rounded-full border border-white/[0.12] px-1.5 text-[10px] leading-4 text-[#c2c1bc]">{market.tag}</span>
      )}
      {market.dart && <DartMark />}
      {market.badges.map((b) => (
        <BadgeGlyph key={b} badge={b} />
      ))}
    </>
  );
}

/** Open/close state that closes on outside pointerdown and on Escape. */
export function usePopover<T extends HTMLElement = HTMLDivElement>() {
  const [open, setOpen] = useState(false);
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

export const MENU = "absolute z-40 rounded-xl border border-white/[0.07] bg-[#20201d] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.5)]";

export function CheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      className={`flex h-4 w-4 items-center justify-center rounded-[4px] border ${
        checked ? "border-[#f2d363] bg-[#f2d363]" : "border-white/20 bg-transparent"
      }`}
    >
      {checked && (
        <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden>
          <path d="M2 5.2 4 7l4-4.2" fill="none" stroke="#0d0d0c" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

export function Switch({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={`flex h-[22px] w-10 shrink-0 items-center rounded-full p-[3px] transition-colors cursor-pointer ${
        on ? "bg-[#00d692]/25" : "bg-[#2b2927]"
      }`}
    >
      <span
        className={`flex h-4 w-4 items-center justify-center rounded-full transition-transform ${
          on ? "translate-x-[18px] bg-[#00d692]" : "translate-x-0 bg-[#4a4843]"
        }`}
      >
        <svg viewBox="0 0 10 10" width="8" height="8" aria-hidden>
          <path d="M2 5.2 4 7l4-4.2" fill="none" stroke={on ? "#0d0d0c" : "#78766d"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  );
}

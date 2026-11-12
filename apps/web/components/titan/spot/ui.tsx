"use client";

import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { Token } from "@/lib/products/titan/types";
import { TokenIcon } from "./TokenIcon";

/* Small building blocks shared by the spot order forms (measured from the live page). */

export const GOLD = "#f2d363";

/** The rounded field box used by Sell/Buy/Limit price/Quantity (520 wide, 16px radius, 1px #33312e). */
export function FieldBox({
  children,
  className = "",
  tone = "low",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  tone?: "low" | "mid";
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={`rounded-2xl border border-[#33312e] px-5 py-4 transition-colors focus-within:border-[#f2d363] ${
        tone === "mid" ? "bg-[#20201d]" : "bg-[#151513]"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function TokenButton({
  token,
  onClick,
  tone = "low",
  ...rest
}: {
  token: Token;
  onClick: () => void;
  tone?: "low" | "mid";
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  return (
    <button
      type="button"
      {...rest}
      onClick={onClick}
      className={`flex h-[38px] shrink-0 items-center gap-0.5 rounded-full border pl-[7px] pr-2.5 text-base font-medium text-white transition-colors ${
        tone === "mid" ? "border-[#3b3935] bg-[#33312e] hover:bg-[#3b3935]" : "border-[#33312e] bg-[#20201d] hover:bg-[#2b2927]"
      }`}
    >
      <TokenIcon token={token} size={24} />
      <span className="ml-1">{token.symbol}</span>
      <ChevronDown className="ml-1 h-4 w-4 text-[#c2c1bc]" />
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = "md",
  ...rest
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  size?: "sm" | "md";
} & Omit<HTMLAttributes<HTMLDivElement>, "onChange">) {
  return (
    <div {...rest} className={`flex flex-wrap items-center gap-1 ${rest.className ?? ""}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-full font-medium transition-colors ${size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-sm"} ${
            value === o.value ? "bg-[#2b2927] text-white" : "text-[#c2c1bc] hover:text-white"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PrimaryButton({ children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled}
      className={`h-12 w-full rounded-full text-base font-medium transition-all ${
        disabled
          ? "cursor-not-allowed bg-[#2b2927] text-[#78766d]"
          : "bg-[#f2d363] text-[#0d0d0c] hover:bg-[#ffe175] active:scale-[0.99]"
      } ${rest.className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function SummaryRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-[#a8a69f]">{label}</span>
      <span className="text-right font-medium text-white">{children}</span>
    </div>
  );
}

export function InlineError({ children, ...rest }: { children: ReactNode } & HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p {...rest} role="alert" className="rounded-xl border border-[#f34f6a]/30 bg-[#f34f6a]/10 px-3 py-2 text-sm text-[#f34f6a]">
      {children}
    </p>
  );
}

/** Numeric text input that only accepts digits and one dot. */
export function cleanNumber(v: string): string {
  const s = v.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  const i = s.indexOf(".");
  return i === -1 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, "");
}

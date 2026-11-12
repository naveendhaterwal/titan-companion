"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { Token } from "@/lib/products/titan/types";
import { findTokenByMint, shortAddress } from "./token-meta";
import { TokenIcon } from "./TokenIcon";

/**
 * Paste a mint address. Only hardcoded tokens can be found: there is no on-chain lookup,
 * so any other address shows "Token not found" instead of inventing a token.
 */
export function PasteCaModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (t: Token) => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValue("");
    setError(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const match = findTokenByMint(value);

  const submit = (raw = value) => {
    const t = findTokenByMint(raw);
    if (!raw.trim()) {
      setError("Paste a token mint address");
      return;
    }
    if (!t) {
      setError("Token not found");
      return;
    }
    onSelect(t);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[180px] backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-label="Paste CA" className="w-full max-w-[480px] rounded-2xl border border-[#33312e] bg-[#151513] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-medium text-white">Paste contract address</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-full p-1.5 text-white hover:bg-white/5">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-sm text-[#a8a69f]">Paste a token mint to use it as the Buy token.</p>
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            autoFocus
            data-companion="titan-paste-ca-input"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (text) {
                e.preventDefault();
                setValue(text.trim());
                setError(findTokenByMint(text) ? null : "Token not found");
              }
            }}
            placeholder="Token mint address"
            className="w-full rounded-xl border border-[#33312e] bg-[#20201d] px-4 py-3 font-mono text-sm text-white placeholder-[#78766d] outline-none focus:border-[#f2d363]"
          />
          {error && <p className="mt-2 text-sm text-[#f34f6a]">{error}</p>}
          {match && !error && (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#33312e] bg-[#20201d] px-3 py-2.5">
              <TokenIcon token={match} size={28} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-white">{match.name}</div>
                <div className="text-xs text-[#a8a69f]">
                  {match.symbol} • {shortAddress(match.mint)}
                </div>
              </div>
            </div>
          )}
          <button
            type="submit"
            className="mt-4 h-11 w-full rounded-full bg-[#f2d363] text-sm font-medium text-[#0d0d0c] hover:bg-[#ffe175]"
          >
            Select token
          </button>
        </form>
      </div>
    </div>
  );
}

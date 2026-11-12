"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  ClipboardPaste,
  Info,
  PanelRight,
  RotateCw,
  Settings2,
  Sparkles,
} from "lucide-react";
import { useTitan } from "@/lib/products/titan/state";
import { useGuidedField, useCompanionContext } from "@/components/companion/CompanionProvider";
import { TITAN_TOKENS, formatUsd } from "@/lib/products/titan/tokens";
import type { DartMode, Token } from "@/lib/products/titan/types";
import { LimitOrderCard } from "./LimitOrderCard";
import { TokenPicker } from "./spot/TokenPicker";
import { PasteCaModal } from "./spot/PasteCaModal";
import { MarketPanel } from "./spot/MarketPanel";
import { EmbeddedWalletGate } from "./spot/EmbeddedWalletGate";
import { DcaForm } from "./spot/DcaForm";
import { ConditionalForm } from "./spot/ConditionalForm";
import { SliceForm } from "./spot/SliceForm";
import { TokenIcon } from "./spot/TokenIcon";
import { FieldBox, TokenButton } from "./spot/ui";
import { formatAmount, parsePairQuery } from "./spot/token-meta";

/*
 * Titan spot page ("Swap"), laid out like titan.exchange/spot at 1440px:
 * an "Order types" list on the left, the selected form in a 520px column, and (for
 * Limit/DCA/Conditional/Slice, or Instant with the chart on) a market panel on the right.
 * Everything is simulated: quotes come from mock-quotes.ts, nothing is signed or fetched.
 */

export type SpotTab = "instant" | "limit" | "dca" | "conditional" | "slice";

const TABS: { id: SpotTab; label: string; badge?: "Beta" | "New" }[] = [
  { id: "instant", label: "Instant" },
  { id: "limit", label: "Limit", badge: "Beta" },
  { id: "dca", label: "DCA" },
  { id: "conditional", label: "Conditional" },
  { id: "slice", label: "Slice", badge: "New" },
];

const VIEW_NAMES: Record<SpotTab, string> = {
  instant: "Instant Swap",
  limit: "Limit Order",
  dca: "DCA",
  conditional: "Conditional Orders",
  slice: "Slice Order",
};

/** The three quick-pick tokens next to the Sell amount on the live page. */
const QUICK_PICKS = ["SOL", "USDT", "WBTC"];

const DART_OPTIONS: { value: DartMode; label: string; desc: string }[] = [
  { value: "auto", label: "Auto", desc: "Argos solves off-chain; DART re-splits on-chain when it helps." },
  { value: "only", label: "Only", desc: "Only DART-eligible routes." },
  { value: "off", label: "Off", desc: "No on-chain re-split; standard route." },
];

function bySymbol(sym: string): Token | undefined {
  return Object.values(TITAN_TOKENS).find((t) => t.symbol === sym);
}

function OrderTypeList({ tab, onTab }: { tab: SpotTab; onTab: (t: SpotTab) => void }) {
  return (
    <div className="w-full shrink-0 lg:w-[140px]">
      <p className="mb-3 hidden h-8 items-center px-2 text-sm text-[#a8a69f] lg:flex">Order types</p>
      <div role="tablist" aria-label="Order types" className="flex gap-0.5 overflow-x-auto lg:flex-col">
        {TABS.map((t) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-companion={`titan-tab-${t.id}`}
              onClick={() => onTab(t.id)}
              className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-2 text-base font-medium transition-colors ${
                active ? "text-white" : "text-[#c2c1bc] hover:text-white"
              }`}
            >
              <span>{t.label}</span>
              {t.badge === "Beta" && (
                <span className="flex h-5 items-center rounded-full bg-[#f2d363]/10 px-1.5 text-[10px] font-normal leading-4 text-[#f2d363]">Beta</span>
              )}
              {t.badge === "New" && (
                <span className="flex h-[15px] items-center rounded-full bg-[#262113] px-1 text-[10px] font-normal leading-none text-[#f2d363]">New</span>
              )}
              {active && <ArrowRight className="ml-auto hidden h-4 w-4 text-[#f2d363] lg:block" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DartDropdown() {
  const { dart, setDart, showToast } = useTitan();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = DART_OPTIONS.find((o) => o.value === dart)!;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        data-companion="titan-dart-selector"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 items-center gap-1 rounded-full border border-white/[0.07] bg-[#151513] pl-2.5 pr-2 hover:border-white/15"
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-[#f2d363]" aria-hidden>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8 4.5v3.5l2.5 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <span className="text-xs font-medium text-white">DART:</span>
        <span className="rounded-full bg-[#f2d363]/10 px-1.5 text-[10px] font-medium leading-4 text-[#f2d363]">{current.label}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-[#c2c1bc] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" className="absolute right-0 top-10 z-30 w-64 rounded-2xl border border-[#33312e] bg-[#151513] p-1.5 shadow-2xl">
          {DART_OPTIONS.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={dart === o.value}
                onClick={() => {
                  setDart(o.value);
                  setOpen(false);
                  showToast(`DART routing set to ${o.label}`, "info");
                }}
                className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/5"
              >
                <div className="flex-1">
                  <div className="text-sm font-medium text-white">{o.label}</div>
                  <div className="text-xs text-[#a8a69f]">{o.desc}</div>
                </div>
                {dart === o.value && <Check className="mt-0.5 h-4 w-4 text-[#f2d363]" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, children, active, ...rest }: { label: string; onClick: () => void; children: ReactNode; active?: boolean } & Record<string, unknown>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      {...rest}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/5 ${active ? "text-white" : "text-[#78766d] hover:text-white"}`}
    >
      {children}
    </button>
  );
}

export function SwapCard({ initialTab = "instant", syncUrl = false }: { initialTab?: SpotTab; syncUrl?: boolean }) {
  const {
    inputToken,
    outputToken,
    amount,
    quote,
    isLoadingQuote,
    prime,
    dart,
    setInputToken,
    setOutputToken,
    setAmount,
    switchTokens,
    setReviewModalOpen,
    refreshQuote,
    setSettingsOpen,
    chartOpen,
    setChartOpen,
    walletConnected,
    setWalletModalOpen,
    showToast,
    getUserBalance,
    embeddedWallet,
    setMode,
    activeSlippageBps,
  } = useTitan();

  const onAmount = useGuidedField("titan-sell-amount-input", amount, setAmount);
  const router = useRouter();
  const pathname = usePathname();

  const [tab, setTab] = useState<SpotTab>(initialTab);
  const [picker, setPicker] = useState<"in" | "out" | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [rateInverted, setRateInverted] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelChart, setPanelChart] = useState(true);

  // URL <-> pair: /titan/spot?<inputMint>-<outputMint> like the live site.
  const urlReady = useRef(false);
  useEffect(() => {
    if (!syncUrl) return;
    const parsed = parsePairQuery(window.location.search);
    if (parsed) {
      setInputToken(parsed.input);
      setOutputToken(parsed.output);
    }
    urlReady.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncUrl]);
  useEffect(() => {
    if (!syncUrl || !urlReady.current) return;
    const want = `${inputToken.mint}-${outputToken.mint}`;
    if (window.location.search.replace(/^\?/, "") !== want) {
      router.replace(`${pathname}?${want}`, { scroll: false });
    }
  }, [syncUrl, inputToken.mint, outputToken.mint, pathname, router]);

  const changeTab = (t: SpotTab) => {
    setTab(t);
    if (t !== "conditional") setMode(t);
  };

  const selectToken = useCallback(
    (side: "in" | "out", t: Token) => {
      if (side === "in") {
        if (t.mint === outputToken.mint) setOutputToken(inputToken);
        setInputToken(t);
      } else {
        if (t.mint === inputToken.mint) setInputToken(outputToken);
        setOutputToken(t);
      }
      setPicker(null);
      setPasteOpen(false);
    },
    [inputToken, outputToken, setInputToken, setOutputToken],
  );
  const closePicker = useCallback(() => setPicker(null), []);
  const closePaste = useCallback(() => setPasteOpen(false), []);

  const amountNum = parseFloat(amount) || 0;
  const inUsd = amountNum * inputToken.usdPrice;
  const outAmount = quote?.outAmount ?? "";
  const outUsd = (parseFloat(outAmount) || 0) * outputToken.usdPrice;
  const balanceIn = getUserBalance(inputToken.symbol);
  const balanceOut = getUserBalance(outputToken.symbol);
  const insufficient = walletConnected && amountNum > balanceIn + 1e-12;

  // "1 SOL ≈ … USDC": base is the Buy token, priced in the Sell token (live default).
  const rateBase = rateInverted ? inputToken : outputToken;
  const rateQuote = rateInverted ? outputToken : inputToken;
  const rateValue = quote
    ? rateInverted
      ? quote.rate
      : 1 / quote.rate
    : null;

  useCompanionContext({
    product: "Titan Exchange",
    view: VIEW_NAMES[tab],
    sellToken: inputToken.symbol,
    sellTokenPrice: inputToken.usdPrice,
    buyToken: outputToken.symbol,
    buyTokenPrice: outputToken.usdPrice,
    amount: amount || "0",
    estReceive: outAmount || "0",
    rate: `1 ${outputToken.symbol} ≈ ${(outputToken.usdPrice / inputToken.usdPrice).toFixed(4)} ${inputToken.symbol}`,
    prime,
    dart,
    slippageBps: activeSlippageBps,
    walletConnected,
    embeddedWallet: Boolean(embeddedWallet),
    balances: {
      [inputToken.symbol]: balanceIn,
      [outputToken.symbol]: balanceOut,
      SOL: getUserBalance("SOL"),
      USDC: getUserBalance("USDC"),
    },
    availableTokens: Object.values(TITAN_TOKENS).map((t) => ({ symbol: t.symbol, price: `$${t.usdPrice.toFixed(2)}` })),
  });

  const review = () => {
    if (!walletConnected) {
      setWalletModalOpen(true);
      return;
    }
    if (amountNum <= 0 || insufficient || !quote) return;
    setReviewModalOpen(true);
  };

  const reviewLabel = !walletConnected
    ? "Connect Wallet"
    : amountNum <= 0
    ? "Enter an amount"
    : insufficient
    ? `Insufficient ${inputToken.symbol} balance`
    : "Review swap";

  // ---- Instant form ----
  const instant = (
    <div>
      <div className="relative flex flex-col gap-2">
        <FieldBox tone="mid" data-companion="titan-sell-card" className="flex flex-col gap-3">
          <label htmlFor="titan-sell-amount" className="flex h-5 items-center text-sm text-[#a8a69f]">
            Sell
          </label>
          <div className="flex items-center justify-between gap-3">
            <input
              id="titan-sell-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              data-companion="titan-sell-amount-input"
              value={amount}
              onChange={(e) => onAmount(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="0"
              className="h-10 min-w-0 flex-1 bg-transparent text-[32px] font-medium text-white placeholder-[#a8a69f] caret-[#f2d363] outline-none"
            />
            <div className="flex items-center gap-2">
              {QUICK_PICKS.map((s) => bySymbol(s))
                .filter((t): t is Token => Boolean(t))
                .map((t) => (
                  <button key={t.symbol} type="button" title={`Sell ${t.symbol}`} onClick={() => selectToken("in", t)} className="rounded-full hover:opacity-80">
                    <TokenIcon token={t} size={24} />
                  </button>
                ))}
            </div>
            <TokenButton token={inputToken} tone="mid" data-companion="titan-sell-token-select" onClick={() => setPicker("in")} />
          </div>
          <div className="flex h-5 items-center justify-between text-sm text-[#a8a69f]">
            <p>≈ {formatUsd(inUsd)}</p>
            <div className="flex items-center gap-2">
              <span data-companion="titan-sell-balance">Balance: {walletConnected ? formatAmount(balanceIn) : "-"}</span>
              {walletConnected && (
                <>
                  <button type="button" data-companion="titan-sell-half" onClick={() => onAmount(formatAmount(balanceIn / 2, 6))} className="text-xs font-semibold text-[#f2d363] hover:underline">
                    50%
                  </button>
                  <button type="button" data-companion="titan-sell-max" onClick={() => onAmount(formatAmount(balanceIn, 6))} className="text-xs font-semibold text-[#f2d363] hover:underline">
                    Max
                  </button>
                </>
              )}
            </div>
          </div>
        </FieldBox>

        <button
          type="button"
          aria-label="Switch tokens"
          data-companion="titan-switch-tokens"
          onClick={switchTokens}
          className="absolute left-1/2 top-[124px] z-10 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-white/[0.07] bg-[#20201d] text-white transition-all hover:border-[#f2d363]/60 active:scale-95"
        >
          <ArrowDown className="h-4 w-4" />
        </button>

        <FieldBox data-companion="titan-buy-card" className="flex flex-col gap-3">
          <div className="flex h-[22px] items-center justify-between">
            <span className="text-sm text-[#a8a69f]">Buy</span>
            <button
              type="button"
              data-companion="titan-paste-ca"
              onClick={() => setPasteOpen(true)}
              className="flex items-center gap-1 rounded-full px-1 text-xs font-medium text-[#a8a69f] hover:text-white"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste CA
            </button>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span
              data-companion="titan-buy-amount-output"
              aria-label="Buy amount"
              className={`h-10 min-w-0 flex-1 truncate text-[32px] font-medium leading-10 ${outAmount ? "text-white" : "text-[#a8a69f]"} ${isLoadingQuote ? "opacity-60" : ""}`}
            >
              {outAmount || "0"}
            </span>
            <TokenButton token={outputToken} data-companion="titan-buy-token-select" onClick={() => setPicker("out")} />
          </div>
          <div className="flex h-5 items-center justify-between text-sm text-[#a8a69f]">
            <p>≈ {formatUsd(outUsd)}</p>
            <span>Balance: {walletConnected ? formatAmount(balanceOut) : "-"}</span>
          </div>
        </FieldBox>
      </div>

      <div data-companion="titan-rate-display" className="mt-4 flex h-4 items-center gap-1.5 px-2.5 text-xs font-medium text-[#a8a69f]">
        <Info className="h-3.5 w-3.5" />
        <button
          type="button"
          aria-label="Flip exchange rate"
          onClick={() => setRateInverted((v) => !v)}
          className="flex items-center gap-1 hover:text-white"
        >
          <span>
            1 {rateBase.symbol} ≈ {rateValue ? formatAmount(rateValue, 6) : "..."} {rateQuote.symbol}
          </span>
          <ArrowLeftRight className="h-3 w-3" />
        </button>
        {quote && (
          <span className="ml-auto flex items-center gap-3 text-[#78766d]">
            <span data-companion="titan-price-impact">Impact {quote.priceImpactPct}%</span>
            <span data-companion="titan-simulated-badge" className="rounded-full border border-[#33312e] px-1.5 text-[10px]">
              Simulated quote
            </span>
          </span>
        )}
      </div>

      <button
        type="button"
        data-companion="titan-swap-review"
        onClick={review}
        disabled={walletConnected && (amountNum <= 0 || insufficient)}
        className="mt-8 h-12 w-full rounded-full bg-[#f2d363] text-base font-medium text-[#0d0d0c] transition-all hover:bg-[#ffe175] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[#2b2927] disabled:text-[#78766d]"
      >
        {reviewLabel}
      </button>
    </div>
  );

  const gated = (form: ReactNode) => (walletConnected && embeddedWallet ? form : <EmbeddedWalletGate />);
  const form =
    tab === "instant"
      ? instant
      : tab === "limit"
      ? <LimitOrderCard />
      : tab === "dca"
      ? gated(<DcaForm onPick={setPicker} />)
      : tab === "conditional"
      ? gated(<ConditionalForm onPick={setPicker} />)
      : gated(<SliceForm onPick={setPicker} />);

  // Toolbar above the form
  const toolbar =
    tab === "instant" ? (
      <div className="mb-3 flex h-8 items-center justify-between">
        <div data-companion="titan-settings-toggle">
          <button
            type="button"
            data-companion="titan-prime-toggle"
            onClick={() => setSettingsOpen(true)}
            title="Swap settings"
            className={`flex h-8 items-center gap-1 rounded-full border border-transparent px-[11px] text-sm font-medium transition-colors ${
              prime ? "bg-[#262113] text-[#f2d363] hover:border-[#f2d363]/30" : "bg-[#20201d] text-white hover:border-white/10"
            }`}
          >
            {prime ? <Sparkles className="h-3.5 w-3.5" /> : <Settings2 className="h-3.5 w-3.5" />}
            {prime ? "Prime" : "Manual"}
          </button>
        </div>
        <div className="flex items-center gap-1">
          <DartDropdown />
          <IconBtn label="Chart toggle" data-companion="titan-chart-toggle" onClick={() => setChartOpen(!chartOpen)} active>
            <BarChart3 className="h-4 w-4" />
          </IconBtn>
          <IconBtn label="Refresh quote" data-companion="titan-refresh-quote" onClick={refreshQuote}>
            <RotateCw className={`h-4 w-4 ${isLoadingQuote ? "animate-spin text-[#f2d363]" : ""}`} />
          </IconBtn>
        </div>
      </div>
    ) : (
      <div className="mb-3 flex h-8 items-center justify-end gap-1">
        <IconBtn label="Toggle market panel" onClick={() => setPanelOpen((v) => !v)} active>
          <PanelRight className="h-4 w-4" />
        </IconBtn>
        <IconBtn label="Chart toggle" data-companion="titan-chart-toggle" onClick={() => setPanelChart((v) => !v)} active>
          <BarChart3 className="h-4 w-4" />
        </IconBtn>
      </div>
    );

  const limitBase = tab === "limit";
  const showPanel = tab === "instant" ? chartOpen : panelOpen;
  const panel = (
    <MarketPanelForTab
      tab={tab}
      showChart={tab === "instant" ? true : panelChart}
      inputToken={inputToken}
      outputToken={outputToken}
      onFlipPair={() => {
        if (!limitBase) {
          const a = inputToken;
          setInputToken(outputToken);
          setOutputToken(a);
        }
      }}
    />
  );

  return (
    <div className="w-full pb-16 pt-6 lg:pt-[60px]">
      {showPanel ? (
        <div className="mx-auto flex w-full flex-col gap-8 lg:flex-row lg:items-start lg:gap-0 lg:pl-[9.45%] lg:pr-[4.55%]">
          <OrderTypeList tab={tab} onTab={changeTab} />
          <div className="w-full max-w-[520px] shrink-0 lg:w-[520px]">
            {toolbar}
            {form}
          </div>
          <div className="w-full lg:ml-auto lg:w-[342px] lg:pl-6 xl:pl-0">{panel}</div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 lg:grid lg:grid-cols-[1fr_520px_1fr] lg:items-start lg:gap-0">
          <div className="flex w-full justify-end lg:pr-2">
            <OrderTypeList tab={tab} onTab={changeTab} />
          </div>
          <div className="w-full max-w-[520px]">
            {toolbar}
            {form}
          </div>
          <div />
        </div>
      )}

      <TokenPicker open={picker !== null} onClose={closePicker} onSelect={(t) => picker && selectToken(picker, t)} />
      <PasteCaModal open={pasteOpen} onClose={closePaste} onSelect={(t) => selectToken("out", t)} />
    </div>
  );
}

/** Limit uses its own pair (state.limitOrder); the other tabs follow the spot pair. */
function MarketPanelForTab({
  tab,
  showChart,
  inputToken,
  outputToken,
  onFlipPair,
}: {
  tab: SpotTab;
  showChart: boolean;
  inputToken: Token;
  outputToken: Token;
  onFlipPair: () => void;
}) {
  const { limitOrder, setLimitPair, setLimitPrice } = useTitan();
  if (tab === "limit") {
    return (
      <MarketPanel
        base={limitOrder.baseToken}
        quote={limitOrder.quoteToken}
        showChart={showChart}
        onFlip={() => {
          const b = limitOrder.quoteToken;
          const q = limitOrder.baseToken;
          setLimitPair(`${b.symbol}/${q.symbol}`);
          setLimitPrice(String(parseFloat((b.usdPrice / (q.usdPrice || 1)).toPrecision(10))));
        }}
      />
    );
  }
  // Show the non-stable side as the base so the price reads like the live panel (SOL / USDC).
  const outIsBase = outputToken.usdPrice >= inputToken.usdPrice;
  return (
    <MarketPanel
      base={outIsBase ? outputToken : inputToken}
      quote={outIsBase ? inputToken : outputToken}
      showChart={showChart}
      onFlip={onFlipPair}
    />
  );
}

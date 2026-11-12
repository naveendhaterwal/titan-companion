"use client";

/*
 * First-visit welcome dialog + step-by-step spotlight tour for the Pro terminal.
 *
 * Steps point at elements by `data-tour="<id>"` instead of refs, so panels stay decoupled
 * from the tour: a panel only has to carry the attribute. Each step may run `before()` to
 * put the UI in the state the step talks about (e.g. open the Memes category), then the
 * spotlight measures the target on the next frames and follows it on resize/scroll.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { generateCandles, type ProMarket } from "./data";

export interface TourStep {
  target: string;
  title: string;
  body: string;
  section: string;
  before?: () => void;
}

export type TourPhase = "idle" | "welcome" | "steps";

export const TOUR_STORAGE_KEY = "titan-pro-tour-v1";

export function readTourDone(): boolean {
  try {
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === "done";
  } catch {
    return false;
  }
}

export function markTourDone(): void {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, "done");
  } catch {
    /* storage blocked: the dialog will simply show again next visit */
  }
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const POPOVER_W = 280;
const PAD = 6;

export function ProTour({
  phase,
  setPhase,
  steps,
  previewMarket,
}: {
  phase: TourPhase;
  setPhase: (p: TourPhase) => void;
  steps: TourStep[];
  previewMarket: ProMarket;
}) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [popH, setPopH] = useState(180);
  const popRef = React.useRef<HTMLDivElement>(null);

  const finish = useCallback(() => {
    markTourDone();
    setPhase("idle");
    setIndex(0);
  }, [setPhase]);

  const step = steps[index];

  // Section-local counter ("3/5") like the live tour.
  const { pos, total } = useMemo(() => {
    if (!step) return { pos: 0, total: 0 };
    const same = steps.filter((s) => s.section === step.section);
    return { pos: same.indexOf(step) + 1, total: same.length };
  }, [steps, step]);

  const measure = useCallback(() => {
    if (!step) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step]);

  // Enter a step: prepare UI, scroll target into view, then measure over a few frames
  // (React needs a commit for `before()` changes to land in the DOM).
  useEffect(() => {
    if (phase !== "steps" || !step) return;
    step.before?.();
    let raf = 0;
    let n = 0;
    const tick = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
      if (el && n === 1) el.scrollIntoView({ block: "nearest", behavior: "auto" });
      measure();
      if (++n < 4) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, step, measure]);

  useEffect(() => {
    if (phase !== "steps") return;
    const on = () => measure();
    window.addEventListener("resize", on);
    window.addEventListener("scroll", on, true);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("scroll", on, true);
    };
  }, [phase, measure]);

  useLayoutEffect(() => {
    if (popRef.current) setPopH(popRef.current.offsetHeight);
  }, [index, phase, rect]);

  useEffect(() => {
    if (phase === "idle") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (phase !== "steps") return;
      if (e.key === "ArrowRight") setIndex((i) => (i + 1 < steps.length ? i + 1 : i));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, steps.length, finish]);

  if (phase === "idle") return null;

  if (phase === "welcome") {
    return (
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="presentation">
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="pro-tour-title"
          aria-describedby="pro-tour-desc"
          className="w-full max-w-[770px] rounded-2xl border border-white/[0.07] bg-[#151513] p-3 shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
        >
          <div className="relative h-[343px] overflow-hidden rounded-xl bg-[radial-gradient(ellipse_at_top,#2a2414_0%,#151513_60%)]">
            <div className="pt-7 text-center font-serif text-[40px] leading-none text-[#f2d363]">Titan Pro</div>
            <TourPreview market={previewMarket} />
          </div>
          <div className="px-3 pb-2 pt-6">
            <h2 id="pro-tour-title" className="font-serif text-2xl text-white">
              Welcome to Titan Pro Guided tour!
            </h2>
            <p id="pro-tour-desc" className="mt-1.5 text-base leading-6 text-[#c2c1bc]">
              Take a quick walk through the Pro tools: where to find markets, how to read the chart, and how to place
              market, limit and scheduled orders with more control over every trade.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button type="button" onClick={finish} className="rounded-full px-3 py-2 text-base font-medium text-white hover:text-[#f2d363] cursor-pointer">
                Skip
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setIndex(0);
                  setPhase("steps");
                }}
                className="h-10 rounded-full bg-[#f2d363] px-3.5 text-base font-medium text-[#0d0d0c] hover:bg-[#ffe175] cursor-pointer"
              >
                Start now
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!step) return null;
  const vw = typeof window === "undefined" ? 1440 : window.innerWidth;
  const vh = typeof window === "undefined" ? 900 : window.innerHeight;
  const hole = rect
    ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }
    : null;

  // Popover placement: below, above, then beside the target; clamped to the viewport.
  let top = vh / 2 - popH / 2;
  let left = vw / 2 - POPOVER_W / 2;
  if (hole) {
    const below = hole.top + hole.height + 10;
    const above = hole.top - popH - 10;
    if (below + popH <= vh - 8) {
      top = below;
      left = hole.left + hole.width / 2 - POPOVER_W / 2;
    } else if (above >= 8) {
      top = above;
      left = hole.left + hole.width / 2 - POPOVER_W / 2;
    } else {
      top = Math.min(Math.max(8, hole.top), vh - popH - 8);
      left = hole.left + hole.width + 12 + POPOVER_W <= vw ? hole.left + hole.width + 12 : hole.left - POPOVER_W - 12;
    }
  }
  left = Math.min(Math.max(8, left), vw - POPOVER_W - 8);
  top = Math.min(Math.max(8, top), vh - popH - 8);
  const last = index === steps.length - 1;

  return (
    <div className="fixed inset-0 z-[80]" role="presentation">
      {/* Click-catcher so the page underneath is inert during the tour. */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {hole ? (
        <div
          className="pointer-events-none absolute rounded-2xl ring-1 ring-[#f2d363]/60 transition-all duration-200"
          style={{ ...hole, boxShadow: "0 0 0 200vmax rgba(0,0,0,0.6)" }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/60" />
      )}
      <div
        ref={popRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="pro-tour-step-title"
        className="absolute flex w-[280px] flex-col gap-4 rounded-xl bg-[#20201d] p-3 text-white shadow-[0_12px_16px_-4px_rgba(16,24,40,0.3)] ring-1 ring-inset ring-white/[0.08]"
        style={{ top, left }}
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-2">
            <p id="pro-tour-step-title" className="min-w-0 flex-1 font-serif text-base">
              {step.title}
            </p>
            <button type="button" onClick={finish} className="flex shrink-0 items-center gap-1 text-xs text-[#c2c1bc] hover:text-white cursor-pointer">
              Skip <X className="h-3 w-3" />
            </button>
          </div>
          <p className="text-sm leading-5 text-[#e8e7e3]">{step.body}</p>
        </div>
        <div className="h-0.5 w-full rounded-full bg-white/[0.12]">
          <div className="h-full rounded-full bg-[#f2d363] transition-[width] duration-300" style={{ width: `${(pos / total) * 100}%` }} />
        </div>
        <div className="flex items-center justify-between">
          <button
            type="button"
            data-action="back"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
            className="flex h-7 items-center gap-1 rounded-full border border-white/[0.1] px-2.5 text-xs text-white hover:bg-white/[0.05] disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <ArrowLeft className="h-3 w-3" /> Back
          </button>
          <span className="text-xs tabular-nums text-[#c2c1bc]">
            {step.section} · {pos}/{total}
          </span>
          <button
            type="button"
            autoFocus
            onClick={() => (last ? finish() : setIndex(index + 1))}
            className="flex h-7 items-center gap-1 rounded-full bg-[#f2d363] px-2.5 text-xs font-medium text-[#0d0d0c] hover:bg-[#ffe175] cursor-pointer"
          >
            {last ? "Done" : "Next"} {!last && <ArrowRight className="h-3 w-3" />}
          </button>
        </div>
      </div>
    </div>
  );
}

/** A miniature, schematic drawing of this terminal (our own UI), used as the dialog art. */
function TourPreview({ market }: { market: ProMarket }) {
  const candles = useMemo(() => generateCandles(market, "15m", 70), [market]);
  const lo = Math.min(...candles.map((c) => c.low));
  const hi = Math.max(...candles.map((c) => c.high));
  const y = (p: number) => 6 + (1 - (p - lo) / (hi - lo)) * 128;
  const bar = "rounded-full bg-white/[0.12]";
  return (
    <div className="absolute left-1/2 top-[94px] w-[678px] -translate-x-1/2 rounded-t-xl border border-b-0 border-[#f2d363]/50 bg-[#0d0d0c] p-2 shadow-[0_0_40px_rgba(242,211,99,0.12)]" aria-hidden>
      {/* top bar */}
      <div className="flex items-center gap-3 px-1 pb-2">
        <span className="h-2 w-12 rounded-full bg-white/30" />
        {[28, 20, 26, 30].map((w, i) => (
          <span key={i} className={bar} style={{ width: w, height: 5 }} />
        ))}
        <span className="ml-auto h-3 w-16 rounded-full bg-[#f2d363]/70" />
      </div>
      <div className="grid grid-cols-[120px_1fr_120px] gap-1.5">
        {/* list */}
        <div className="rounded-lg bg-[#151513] p-1.5">
          <div className="mb-1.5 h-3 rounded-full border border-white/10" />
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex items-center gap-1.5 py-1">
              <span className="h-3 w-3 rounded-full bg-white/20" />
              <span className={bar} style={{ width: 24, height: 4 }} />
              <span className={`ml-auto rounded-full ${i % 3 === 1 ? "bg-[#00d692]/60" : "bg-[#f34f6a]/60"}`} style={{ width: 18, height: 4 }} />
            </div>
          ))}
        </div>
        {/* chart */}
        <div className="rounded-lg bg-[#151513] p-1.5">
          <div className="mb-1 flex items-center gap-1.5">
            <span className="h-3 w-10 rounded-full bg-white/15" />
            <span className="h-2 w-12 rounded-full bg-white/10" />
            <span className="ml-auto h-2 w-8 rounded-full bg-white/10" />
          </div>
          <svg viewBox="0 0 280 140" className="h-[150px] w-full" preserveAspectRatio="none">
            {candles.map((c, i) => {
              const x = 4 + i * 3.9;
              const col = c.close >= c.open ? "#22ab94" : "#f7525f";
              return (
                <g key={i}>
                  <line x1={x} x2={x} y1={y(c.high)} y2={y(c.low)} stroke={col} strokeWidth="0.6" />
                  <rect x={x - 1.2} width="2.4" y={y(Math.max(c.open, c.close))} height={Math.max(0.8, y(Math.min(c.open, c.close)) - y(Math.max(c.open, c.close)))} fill={col} />
                </g>
              );
            })}
          </svg>
        </div>
        {/* order panel */}
        <div className="space-y-1.5 rounded-lg bg-[#151513] p-1.5">
          <div className="grid grid-cols-2 gap-1">
            <span className="h-3.5 rounded bg-[#163b2e]" />
            <span className="h-3.5 rounded bg-white/[0.06]" />
          </div>
          <div className="h-10 rounded-md border border-white/10 bg-white/[0.03]" />
          <div className="h-10 rounded-md border border-white/10" />
          <div className="h-2 w-16 rounded-full bg-white/10" />
          <div className="h-8 rounded-md border border-white/10" />
          <div className="h-4 rounded-full bg-[#f2d363]/70" />
        </div>
      </div>
    </div>
  );
}

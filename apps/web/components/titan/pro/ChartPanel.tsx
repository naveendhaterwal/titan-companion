"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CandlestickChart,
  ChevronDown,
  EyeOff,
  Eye,
  ExternalLink,
  Globe,
  Maximize2,
  Minimize2,
  Redo2,
  Settings,
  Undo2,
  LineChart,
  AreaChart,
} from "lucide-react";
import {
  INDICATORS,
  MORE_TIMEFRAMES,
  PRIMARY_TIMEFRAMES,
  formatCompactNumber,
  formatCompactUsd,
  generateCandles,
  indicatorSeries,
  shortMint,
  type IndicatorId,
  type ProMarket,
  type Timeframe,
} from "./data";
import { AXIS_W, drawChart, geometry, type ChartStyle, type PositionLine } from "./chartDraw";
import { CheckBox, MENU, PANEL, usePopover } from "./ui";

interface ViewState {
  indicators: IndicatorId[];
  style: ChartStyle;
}

const STYLE_ORDER: ChartStyle[] = ["candles", "line", "area"];
const STYLE_LABEL: Record<ChartStyle, string> = { candles: "Candles", line: "Line", area: "Area" };

function StyleIcon({ style }: { style: ChartStyle }) {
  if (style === "line") return <LineChart className="h-4 w-4" />;
  if (style === "area") return <AreaChart className="h-4 w-4" />;
  return <CandlestickChart className="h-4 w-4" />;
}

export function ChartPanel({
  market,
  view,
  setView,
  timeframe,
  setTimeframe,
  hidePositions,
  setHidePositions,
  positions,
  fullscreen,
  setFullscreen,
  notify,
}: {
  market: ProMarket;
  view: "chart" | "info";
  setView: (v: "chart" | "info") => void;
  timeframe: Timeframe;
  setTimeframe: (t: Timeframe) => void;
  hidePositions: boolean;
  setHidePositions: (v: boolean) => void;
  positions: PositionLine[];
  fullscreen: boolean;
  setFullscreen: (v: boolean) => void;
  notify: (msg: string, type?: "success" | "info" | "error") => void;
}) {
  // View settings with a small undo/redo history (indicator + chart-style changes).
  const [history, setHistory] = useState<ViewState[]>([{ indicators: ["ma"], style: "candles" }]);
  const [cursor, setCursor] = useState(0);
  const vs = history[cursor]!;
  const commit = (next: ViewState) => {
    setHistory((h) => [...h.slice(0, cursor + 1), next]);
    setCursor((c) => c + 1);
  };

  const [grid, setGrid] = useState(true);
  const [volume, setVolume] = useState(true);
  const [priceLine, setPriceLine] = useState(true);
  const [logScale, setLogScale] = useState(false);
  const [percentScale, setPercentScale] = useState(false);
  const [hover, setHover] = useState<{ i: number; y: number } | null>(null);

  const indMenu = usePopover();
  const setMenu = usePopover();
  const tfMenu = usePopover();

  const candles = useMemo(() => generateCandles(market, timeframe), [market, timeframe]);
  const indicatorData = useMemo(
    () => vs.indicators.map((id) => ({ id, values: indicatorSeries(id, candles) })),
    [vs.indicators, candles],
  );

  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [fontFamily, setFontFamily] = useState("system-ui, sans-serif");

  useEffect(() => {
    setFontFamily(getComputedStyle(document.body).fontFamily || "system-ui, sans-serif");
  }, []);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize({ w: Math.floor(width), h: Math.floor(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);

  const visiblePositions = hidePositions ? [] : positions;
  const title = `${market.symbol}/USDC · ${timeframe}`;

  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv || size.w === 0 || size.h === 0) return;
    const dpr = window.devicePixelRatio || 1;
    const pw = Math.round(size.w * dpr);
    const ph = Math.round(size.h * dpr);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    drawChart(ctx, {
      width: size.w,
      height: size.h,
      dpr,
      candles,
      indicators: indicatorData,
      style: vs.style,
      timeframe,
      title,
      hoverIndex: hover?.i ?? null,
      hoverY: hover?.y ?? null,
      logScale,
      percentScale,
      showGrid: grid,
      showVolume: volume,
      showPriceLine: priceLine,
      positions: visiblePositions,
      fontFamily,
    });
  }, [size, candles, indicatorData, vs.style, timeframe, title, hover, logScale, percentScale, grid, volume, priceLine, visiblePositions, fontFamily]);

  useEffect(() => {
    draw();
  }, [draw]);

  // Escape leaves fullscreen.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFullscreen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen, setFullscreen]);

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (x > r.width - AXIS_W) return setHover(null);
    const g = geometry({ width: size.w, height: size.h, candles, indicators: indicatorData, logScale, positions: [] });
    const i = Math.min(candles.length - 1, Math.max(0, Math.floor(x / g.slot)));
    setHover({ i, y });
  };

  const screenshot = () => {
    const cv = canvasRef.current;
    if (!cv) return;
    cv.toBlob((blob) => {
      if (!blob) {
        notify("Could not capture the chart", "error");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${market.symbol}-USDC-${timeframe}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(`Saved ${a.download}`, "success");
    }, "image/png");
  };

  const toggleIndicator = (id: IndicatorId) => {
    const on = vs.indicators.includes(id);
    commit({ ...vs, indicators: on ? vs.indicators.filter((x) => x !== id) : [...vs.indicators, id] });
  };

  const tabCls = (active: boolean) =>
    `rounded-full px-2 py-1 text-xs transition-colors cursor-pointer ${active ? "bg-[#2b2927] text-white" : "text-[#c2c1bc] hover:text-white"}`;
  const iconBtn = "flex h-7 w-7 items-center justify-center rounded-md text-[#c2c1bc] hover:bg-white/[0.05] hover:text-white cursor-pointer disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <section
      data-tour="chart"
      className={`${PANEL} flex min-h-0 flex-col p-3 ${fullscreen ? "fixed inset-3 z-[70] shadow-[0_0_0_100vmax_rgba(0,0,0,0.7)]" : "flex-1"}`}
    >
      {/* Chart / Info + Hide positions + expand */}
      <div className="flex h-8 items-center justify-between">
        <div className="flex items-center gap-1">
          <button type="button" className={tabCls(view === "chart")} onClick={() => setView("chart")}>
            Chart
          </button>
          <button type="button" className={tabCls(view === "info")} onClick={() => setView("info")}>
            Info
          </button>
        </div>
        <div className="flex items-center gap-2">
          {view === "chart" && (
            <button
              type="button"
              onClick={() => setHidePositions(!hidePositions)}
              aria-pressed={hidePositions}
              className="flex items-center gap-1.5 text-xs text-[#c2c1bc] hover:text-white cursor-pointer"
            >
              {hidePositions ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {hidePositions ? "Show Positions" : "Hide Positions"}
            </button>
          )}
          <button
            type="button"
            aria-label={fullscreen ? "Exit full screen" : "Expand panel"}
            title={fullscreen ? "Exit full screen" : "Expand panel"}
            onClick={() => setFullscreen(!fullscreen)}
            className={iconBtn}
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {view === "chart" ? (
        <>
          {/* Toolbar */}
          <div className="mt-2 flex h-9 items-center justify-between">
            <div className="flex items-center">
              {PRIMARY_TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  data-companion="titan-pro-timeframe"
                  aria-pressed={timeframe === tf}
                  onClick={() => setTimeframe(tf)}
                  className={`rounded-md px-1.5 py-1 text-sm transition-colors cursor-pointer ${
                    timeframe === tf ? "text-[#f2d363]" : "text-[#c2c1bc] hover:text-white"
                  }`}
                >
                  {tf}
                </button>
              ))}
              <div ref={tfMenu.ref} className="relative">
                <button
                  type="button"
                  aria-label="More timeframes"
                  onClick={() => tfMenu.setOpen(!tfMenu.open)}
                  className={`flex h-7 items-center rounded-md px-1 text-sm cursor-pointer ${
                    MORE_TIMEFRAMES.includes(timeframe) ? "text-[#f2d363]" : "text-[#c2c1bc] hover:text-white"
                  }`}
                >
                  {MORE_TIMEFRAMES.includes(timeframe) && <span className="mr-0.5">{timeframe}</span>}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {tfMenu.open && (
                  <div className={`${MENU} left-0 top-8 w-28 text-[13px]`} role="menu">
                    {[...PRIMARY_TIMEFRAMES, ...MORE_TIMEFRAMES].map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        role="menuitemradio"
                        aria-checked={timeframe === tf}
                        onClick={() => {
                          setTimeframe(tf);
                          tfMenu.setOpen(false);
                        }}
                        className={`block w-full rounded-lg px-2 py-1.5 text-left hover:bg-white/[0.05] cursor-pointer ${
                          timeframe === tf ? "text-[#f2d363]" : "text-[#e8e7e3]"
                        }`}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span className="mx-2 h-5 w-px bg-white/[0.08]" />
              <button
                type="button"
                title={`Chart type: ${STYLE_LABEL[vs.style]}`}
                aria-label={`Chart type: ${STYLE_LABEL[vs.style]}`}
                onClick={() => commit({ ...vs, style: STYLE_ORDER[(STYLE_ORDER.indexOf(vs.style) + 1) % STYLE_ORDER.length]! })}
                className={iconBtn}
              >
                <StyleIcon style={vs.style} />
              </button>
              <span className="mx-2 h-5 w-px bg-white/[0.08]" />
              <div ref={indMenu.ref} className="relative">
                <button
                  type="button"
                  data-companion="titan-pro-indicators"
                  aria-expanded={indMenu.open}
                  onClick={() => indMenu.setOpen(!indMenu.open)}
                  className="flex h-7 items-center gap-1.5 rounded-md px-1.5 text-sm text-[#c2c1bc] hover:text-white cursor-pointer"
                >
                  <span className="font-serif italic text-[15px] leading-none">
                    f<sub className="text-[9px] not-italic">x</sub>
                  </span>
                  Indicators
                  {vs.indicators.length > 0 && (
                    <span className="rounded-full bg-[#2b2927] px-1.5 text-[10px] text-[#f2d363]">{vs.indicators.length}</span>
                  )}
                </button>
                {indMenu.open && (
                  <div className={`${MENU} left-0 top-8 w-64 text-[13px]`} role="menu">
                    {INDICATORS.map((ind) => {
                      const on = vs.indicators.includes(ind.id);
                      return (
                        <button
                          key={ind.id}
                          type="button"
                          role="menuitemcheckbox"
                          aria-checked={on}
                          onClick={() => toggleIndicator(ind.id)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-white/[0.05] cursor-pointer"
                        >
                          <CheckBox checked={on} />
                          <span className="h-0.5 w-4 rounded" style={{ background: ind.color }} />
                          <span className="flex-1">
                            <span className="block text-[#e8e7e3]">{ind.label}</span>
                            <span className="block text-[11px] text-[#78766d]">{ind.detail}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <span className="mx-2 h-5 w-px bg-white/[0.08]" />
              <button type="button" aria-label="Undo" title="Undo" disabled={cursor === 0} onClick={() => setCursor(cursor - 1)} className={iconBtn}>
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Redo"
                title="Redo"
                disabled={cursor >= history.length - 1}
                onClick={() => setCursor(cursor + 1)}
                className={iconBtn}
              >
                <Redo2 className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-1">
              <span className="mr-1 h-5 w-px bg-white/[0.08]" />
              <div ref={setMenu.ref} className="relative">
                <button type="button" aria-label="Chart settings" title="Chart settings" onClick={() => setMenu.setOpen(!setMenu.open)} className={iconBtn}>
                  <Settings className="h-[18px] w-[18px]" />
                </button>
                {setMenu.open && (
                  <div className={`${MENU} right-0 top-8 w-52 text-[13px]`} role="menu">
                    {[
                      { label: "Grid lines", on: grid, set: () => setGrid(!grid) },
                      { label: "Volume bars", on: volume, set: () => setVolume(!volume) },
                      { label: "Last price line", on: priceLine, set: () => setPriceLine(!priceLine) },
                      { label: "Log scale", on: logScale, set: () => setLogScale(!logScale) },
                      { label: "Percent scale", on: percentScale, set: () => setPercentScale(!percentScale) },
                    ].map((o) => (
                      <button
                        key={o.label}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={o.on}
                        onClick={o.set}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[#e8e7e3] hover:bg-white/[0.05] cursor-pointer"
                      >
                        {o.label}
                        <CheckBox checked={o.on} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button type="button" aria-label="Take a snapshot" title="Download chart as PNG" onClick={screenshot} className={iconBtn}>
                <Camera className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>

          {/* Canvas */}
          <div
            ref={boxRef}
            data-companion="titan-candlestick-chart"
            className="relative mt-1 min-h-[240px] flex-1 overflow-hidden"
          >
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={`${market.symbol}/USDC ${timeframe} price chart (simulated data)`}
              onMouseMove={onMove}
              onMouseLeave={() => setHover(null)}
              className="absolute inset-0 h-full w-full cursor-crosshair"
              style={{ width: size.w || "100%", height: size.h || "100%" }}
            />
          </div>

          {/* Footer: clock + scale toggles */}
          <div className="flex h-7 items-center justify-end gap-3 text-xs text-[#c2c1bc]">
            <span className="tabular-nums">13:20:00 (UTC)</span>
            <span className="h-3 w-px bg-white/[0.12]" />
            <button type="button" onClick={() => setPercentScale(!percentScale)} className={`cursor-pointer ${percentScale ? "text-[#f2d363]" : "hover:text-white"}`}>
              %
            </button>
            <button type="button" onClick={() => setLogScale(!logScale)} className={`cursor-pointer ${logScale ? "text-[#f2d363]" : "hover:text-white"}`}>
              log
            </button>
            <button
              type="button"
              onClick={() => {
                setLogScale(false);
                setPercentScale(false);
              }}
              className={`cursor-pointer ${!logScale && !percentScale ? "text-[#f2d363]" : "hover:text-white"}`}
            >
              auto
            </button>
          </div>
        </>
      ) : (
        <TokenInfo market={market} notify={notify} />
      )}
    </section>
  );
}

function TokenInfo({ market, notify }: { market: ProMarket; notify: (m: string, t?: "success" | "info" | "error") => void }) {
  const links = ["Website", `@${market.symbol}`, "Discord", "Medium", "Solana Explorer", "Orb"];
  const cols: { title: string; rows: [string, string][] }[] = [
    {
      title: "Stats",
      rows: [
        ["Market cap", formatCompactUsd(market.marketCap)],
        ["Fully diluted market cap", formatCompactUsd(market.fdv)],
        ["Volume", formatCompactUsd(market.volume24h)],
        ["Volume/market cap", `${((market.volume24h / market.marketCap) * 100).toFixed(1)}%`],
        ["Holders", market.holders.toLocaleString("en-US")],
      ],
    },
    {
      title: "Tokenomics",
      rows: [
        ["Circulating supply", `${formatCompactNumber(market.circulating)} ${market.symbol}`],
        ["Total supply", `${formatCompactNumber(market.totalSupply)} ${market.symbol}`],
      ],
    },
    {
      title: "Contract",
      rows: [
        ["Mint address", shortMint(market.token.mint)],
        ["Decimals", String(market.token.decimals)],
        ["Chain", "Solana Mainnet"],
        ["Program", market.categories.includes("Stocks") ? "Token-2022" : "SPL Token"],
      ],
    },
  ];
  return (
    <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-4 no-scrollbar">
      <div className="text-[10px] uppercase tracking-wider text-[#78766d]">Links &amp; resources</div>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {links.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => notify(`${l}: external links are disabled in this demo`, "info")}
            className="flex items-center gap-1.5 rounded-full border border-white/[0.1] px-2.5 py-1 text-xs text-white hover:bg-white/[0.04] cursor-pointer"
          >
            {l === "Website" && <Globe className="h-3 w-3" />}
            {l}
            <ExternalLink className="h-3 w-3 text-[#a8a69f]" />
          </button>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
        {cols.map((c) => (
          <div key={c.title}>
            <div className="text-[10px] uppercase tracking-wider text-[#78766d]">{c.title}</div>
            <div className="mt-1">
              {c.rows.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between border-b border-white/[0.06] py-2 text-xs last:border-0">
                  <span className="text-[#c2c1bc]">{k}</span>
                  <span className="tabular-nums text-white">{v}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[11px] text-[#78766d]">Figures are a hardcoded snapshot for this simulated terminal.</p>
    </div>
  );
}

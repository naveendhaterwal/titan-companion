/*
 * Canvas renderer for the Pro chart. Drawing to a <canvas> (instead of SVG/DOM) keeps a
 * 140-candle series cheap to redraw on every hover, and lets the screenshot button export
 * exactly what is on screen via canvas.toBlob, with no extra library.
 */
import { INDICATORS, type Candle, type IndicatorId, type Timeframe } from "./data";

export type ChartStyle = "candles" | "line" | "area";

export interface PositionLine {
  price: number;
  label: string;
  color: string;
}

export interface ChartDrawOptions {
  width: number;
  height: number;
  dpr: number;
  candles: Candle[];
  indicators: { id: IndicatorId; values: (number | null)[] }[];
  style: ChartStyle;
  timeframe: Timeframe;
  title: string;
  hoverIndex: number | null;
  hoverY: number | null;
  logScale: boolean;
  percentScale: boolean;
  showGrid: boolean;
  showVolume: boolean;
  showPriceLine: boolean;
  positions: PositionLine[];
  /** Resolved CSS font-family (canvas cannot read CSS variables). */
  fontFamily: string;
}

export const AXIS_W = 64;
export const TIME_H = 26;
export const LEGEND_H = 44;

const UP = "#22ab94";
const DOWN = "#f7525f";
const GRID = "rgba(255,255,255,0.045)";
const TEXT = "#a8a69f";

function niceStep(range: number, target: number): number {
  const raw = range / Math.max(1, target);
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const nice = n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10;
  return nice * pow;
}

export function priceDecimals(step: number, maxPrice: number): number {
  if (step >= 1) return maxPrice >= 1000 ? 0 : 2;
  return Math.min(10, Math.max(2, Math.ceil(-Math.log10(step)) + 1));
}

function fmt(n: number, d: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}

function timeLabel(ms: number, tf: Timeframe): string {
  const d = new Date(ms);
  if (tf === "1D" || tf === "4h") {
    return `${d.getUTCDate()} ${d.toLocaleString("en-US", { month: "short", timeZone: "UTC" })}`;
  }
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export interface ChartGeometry {
  plotW: number;
  plotH: number;
  slot: number;
  toY: (p: number) => number;
  fromY: (y: number) => number;
  decimals: number;
}

export function geometry(o: Pick<ChartDrawOptions, "width" | "height" | "candles" | "indicators" | "logScale" | "positions">): ChartGeometry {
  const plotW = Math.max(10, o.width - AXIS_W);
  const plotTop = LEGEND_H;
  const plotH = Math.max(10, o.height - TIME_H - plotTop);
  let lo = Infinity;
  let hi = -Infinity;
  for (const c of o.candles) {
    lo = Math.min(lo, c.low);
    hi = Math.max(hi, c.high);
  }
  for (const ind of o.indicators)
    for (const v of ind.values)
      if (v !== null) {
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
  const pad = (hi - lo) * 0.08 || hi * 0.01;
  lo -= pad;
  hi += pad;
  const tf = (p: number) => (o.logScale ? Math.log(p) : p);
  const inv = (v: number) => (o.logScale ? Math.exp(v) : v);
  const a = tf(lo);
  const b = tf(hi);
  const toY = (p: number) => plotTop + (1 - (tf(p) - a) / (b - a)) * plotH;
  const fromY = (y: number) => inv(a + (1 - (y - plotTop) / plotH) * (b - a));
  const step = niceStep(hi - lo, 7);
  return { plotW, plotH, slot: plotW / Math.max(1, o.candles.length + 4), toY, fromY, decimals: priceDecimals(step, hi) };
}

export function drawChart(ctx: CanvasRenderingContext2D, o: ChartDrawOptions): void {
  const { width: W, height: H, candles } = o;
  const FONT = `11px ${o.fontFamily}`;
  ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#151513";
  ctx.fillRect(0, 0, W, H);
  if (candles.length === 0) return;

  const g = geometry(o);
  const { plotW, slot, toY } = g;
  const plotTop = LEGEND_H;
  const plotBottom = plotTop + g.plotH;
  const xOf = (i: number) => slot * (i + 0.5);
  const lo = g.fromY(plotBottom);
  const hi = g.fromY(plotTop);
  const step = niceStep(hi - lo, 7);
  const base = candles[0]!.close;

  // Watermark: pair + timeframe, centered and faint.
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.035)";
  ctx.font = `600 44px ${o.fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(o.title, plotW / 2, plotTop + g.plotH / 2);
  ctx.restore();

  // Horizontal grid + right axis labels.
  ctx.font = FONT;
  ctx.textBaseline = "middle";
  for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) {
    const y = Math.round(toY(p)) + 0.5;
    if (o.showGrid) {
      ctx.strokeStyle = GRID;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
    }
    ctx.fillStyle = TEXT;
    ctx.textAlign = "left";
    const label = o.percentScale ? `${((p / base - 1) * 100).toFixed(2)}%` : fmt(p, g.decimals);
    ctx.fillText(label, plotW + 8, y);
  }

  // Vertical grid + time labels.
  const every = Math.max(1, Math.round(candles.length / 7));
  ctx.textAlign = "center";
  for (let i = every; i < candles.length; i += every) {
    const x = Math.round(xOf(i)) + 0.5;
    if (o.showGrid) {
      ctx.strokeStyle = GRID;
      ctx.beginPath();
      ctx.moveTo(x, plotTop);
      ctx.lineTo(x, plotBottom);
      ctx.stroke();
    }
    ctx.fillStyle = TEXT;
    ctx.fillText(timeLabel(candles[i]!.time, o.timeframe), x, plotBottom + TIME_H / 2);
  }

  // Volume bars in the bottom 16% of the plot.
  if (o.showVolume) {
    const maxV = Math.max(...candles.map((c) => c.volume));
    const vh = g.plotH * 0.16;
    candles.forEach((c, i) => {
      const h = (c.volume / maxV) * vh;
      ctx.fillStyle = c.close >= c.open ? "rgba(34,171,148,0.22)" : "rgba(247,82,95,0.22)";
      ctx.fillRect(xOf(i) - slot * 0.35, plotBottom - h, slot * 0.7, h);
    });
  }

  // Series.
  if (o.style === "candles") {
    const bodyW = Math.max(1, slot * 0.7);
    candles.forEach((c, i) => {
      const color = c.close >= c.open ? UP : DOWN;
      const x = Math.round(xOf(i)) + 0.5;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, toY(c.high));
      ctx.lineTo(x, toY(c.low));
      ctx.stroke();
      const y1 = toY(Math.max(c.open, c.close));
      const y2 = toY(Math.min(c.open, c.close));
      ctx.fillStyle = color;
      ctx.fillRect(x - bodyW / 2, y1, bodyW, Math.max(1, y2 - y1));
    });
  } else {
    const up = candles[candles.length - 1]!.close >= candles[0]!.close;
    const line = up ? UP : DOWN;
    ctx.beginPath();
    candles.forEach((c, i) => (i === 0 ? ctx.moveTo(xOf(i), toY(c.close)) : ctx.lineTo(xOf(i), toY(c.close))));
    if (o.style === "area") {
      const grad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
      grad.addColorStop(0, up ? "rgba(34,171,148,0.28)" : "rgba(247,82,95,0.28)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.lineTo(xOf(candles.length - 1), plotBottom);
      ctx.lineTo(xOf(0), plotBottom);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      candles.forEach((c, i) => (i === 0 ? ctx.moveTo(xOf(i), toY(c.close)) : ctx.lineTo(xOf(i), toY(c.close))));
    }
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  // Indicators.
  for (const ind of o.indicators) {
    const color = INDICATORS.find((x) => x.id === ind.id)?.color ?? "#fff";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    let started = false;
    ind.values.forEach((v, i) => {
      if (v === null) return;
      if (!started) {
        ctx.moveTo(xOf(i), toY(v));
        started = true;
      } else ctx.lineTo(xOf(i), toY(v));
    });
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  // Position / order lines.
  for (const p of o.positions) {
    const y = Math.round(toY(p.price)) + 0.5;
    if (y < plotTop || y > plotBottom) continue;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(plotW, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = FONT;
    const tw = ctx.measureText(p.label).width + 12;
    ctx.fillStyle = p.color;
    ctx.fillRect(8, y - 9, tw, 18);
    ctx.fillStyle = "#0d0d0c";
    ctx.textAlign = "left";
    ctx.fillText(p.label, 14, y);
  }

  // Last price line + axis tag.
  const last = candles[candles.length - 1]!;
  const lastColor = last.close >= last.open ? UP : DOWN;
  const ly = Math.round(toY(last.close)) + 0.5;
  if (o.showPriceLine) {
    ctx.setLineDash([1, 3]);
    ctx.strokeStyle = lastColor;
    ctx.beginPath();
    ctx.moveTo(0, ly);
    ctx.lineTo(plotW, ly);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  axisTag(ctx, FONT, plotW, ly, o.percentScale ? `${((last.close / base - 1) * 100).toFixed(2)}%` : fmt(last.close, g.decimals), lastColor, "#fff");

  // Crosshair.
  if (o.hoverIndex !== null && o.hoverY !== null && o.hoverY >= plotTop && o.hoverY <= plotBottom) {
    const x = Math.round(xOf(o.hoverIndex)) + 0.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.moveTo(x, plotTop);
    ctx.lineTo(x, plotBottom);
    ctx.moveTo(0, o.hoverY + 0.5);
    ctx.lineTo(plotW, o.hoverY + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    const p = g.fromY(o.hoverY);
    axisTag(ctx, FONT, plotW, o.hoverY, o.percentScale ? `${((p / base - 1) * 100).toFixed(2)}%` : fmt(p, g.decimals), "#4a4843", "#fff");
    const t = timeLabel(candles[o.hoverIndex]!.time, o.timeframe);
    ctx.font = FONT;
    const tw = ctx.measureText(t).width + 12;
    ctx.fillStyle = "#4a4843";
    ctx.fillRect(x - tw / 2, plotBottom + 3, tw, 18);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.fillText(t, x, plotBottom + 12);
  }

  // Legend (drawn into the canvas so screenshots include it).
  const idx = o.hoverIndex ?? candles.length - 1;
  const c = candles[idx]!;
  const prev = idx > 0 ? candles[idx - 1]!.close : c.open;
  const diff = c.close - prev;
  const col = c.close >= c.open ? UP : DOWN;
  ctx.font = FONT;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  let x = 8;
  const put = (s: string, color: string) => {
    ctx.fillStyle = color;
    ctx.fillText(s, x, 12);
    x += ctx.measureText(s).width;
  };
  for (const [k, v] of [["O", c.open], ["H", c.high], ["L", c.low], ["C", c.close]] as const) {
    put(k, TEXT);
    put(`${fmt(v, g.decimals)}  `, col);
  }
  put(`${diff >= 0 ? "+" : ""}${fmt(diff, g.decimals + 2)} (${diff >= 0 ? "+" : ""}${((diff / prev) * 100).toFixed(2)}%)`, col);
  x = 8;
  for (const ind of o.indicators) {
    const meta = INDICATORS.find((m) => m.id === ind.id)!;
    const v = ind.values[idx];
    const s = `${meta.label} ${v === null || v === undefined ? "—" : fmt(v, g.decimals)}`;
    ctx.fillStyle = meta.color;
    ctx.fillText(s, x, 30);
    x += ctx.measureText(s).width + 14;
  }
}

function axisTag(ctx: CanvasRenderingContext2D, FONT: string, plotW: number, y: number, text: string, bg: string, fg: string) {
  ctx.font = FONT;
  const w = AXIS_W - 6;
  ctx.fillStyle = bg;
  ctx.fillRect(plotW + 2, y - 9, w, 18);
  ctx.fillStyle = fg;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, plotW + 6, y);
}

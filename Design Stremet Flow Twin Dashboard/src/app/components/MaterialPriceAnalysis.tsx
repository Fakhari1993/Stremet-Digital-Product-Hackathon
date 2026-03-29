/**
 * MaterialPriceAnalysis — real-time simulation edition
 *
 * Architecture:
 *  • 5 handcrafted price snapshots cycle every 1 800 ms (same cadence as SimulationContext)
 *  • BOTH charts are time-series with a sliding window — the data actually changes every tick
 *  • Left chart  → selling-price history (one line)
 *  • Right chart → live P&L per material (4 lines, each moves up/down as price changes)
 *  • useAnimatedNumber: rAF ease-in-out interpolation for the big price number & material rows
 *  • Slider: pauses auto-cycle for 4 s then resumes
 */
import { useState, useEffect, useRef } from 'react';
import {
  LineChart, Line,
  XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { TrendingUp, TrendingDown, Minus, BarChart2, Activity } from 'lucide-react';
import { Card, CardContent } from './ui/card';
import { MaterialReportModal } from './MaterialReportModal';

/* ══════════════════════════════════════════════════════
   Constants
══════════════════════════════════════════════════════ */
const MATERIALS = [
  { id: 'aluminum',  name: 'Aluminum',       cost: 4.00, color: '#3b82f6' },
  { id: 'stainless', name: 'Stainless Steel', cost: 2.80, color: '#8b5cf6' },
  { id: 'zinc',      name: 'Zinc Steel',      cost: 1.10, color: '#f59e0b' },
  { id: 'basic',     name: 'Basic Steel',     cost: 0.95, color: '#10b981' },
] as const;

/**
 * 5 handcrafted selling-price states.
 * P&L at each (price − cost):
 *   2.10 → Al −1.90  St −0.70  Zn +1.00  Bs +1.15
 *   3.20 → Al −0.80  St +0.40  Zn +2.10  Bs +2.25
 *   1.60 → Al −2.40  St −1.20  Zn +0.50  Bs +0.65
 *   2.85 → Al −1.15  St +0.05  Zn +1.75  Bs +1.90
 *   3.70 → Al −0.30  St +0.90  Zn +2.60  Bs +2.75
 */
const PRICE_SNAPSHOTS = [2.10, 3.20, 1.60, 2.85, 3.70] as const;

const TICK_MS   = 1800;
const PAUSE_MS  = 4000;
const WINDOW    = 14; // number of data points shown in the charts

/* ══════════════════════════════════════════════════════
   Types
══════════════════════════════════════════════════════ */
type MaterialId = typeof MATERIALS[number]['id'];

interface PriceTick {
  label:    string;
  price:    number;
}

interface PnLTick {
  label:    string;
  aluminum: number;
  stainless:number;
  zinc:     number;
  basic:    number;
}

/* ══════════════════════════════════════════════════════
   Helpers
══════════════════════════════════════════════════════ */
function hhmm(d = new Date()) {
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
}

function calcPnL(price: number): Record<MaterialId, number> {
  const r: Record<string, number> = {};
  MATERIALS.forEach(m => { r[m.id] = parseFloat((price - m.cost).toFixed(3)); });
  return r as Record<MaterialId, number>;
}

function statusOf(v: number): 'loss' | 'breakeven' | 'profit' {
  if (v < -0.005) return 'loss';
  if (v >  0.005) return 'profit';
  return 'breakeven';
}

function fmtPnl(n: number, decimals = 2) {
  const s = n > 0.005 ? '+' : '';
  return `${s}${n.toFixed(decimals)}€`;
}

/* Build a pre-seeded sliding window so charts aren't empty on first render */
function seedPriceTicks(): PriceTick[] {
  const ticks: PriceTick[] = [];
  const now = Date.now();
  // cycle through all 5 snapshots, repeat to fill WINDOW points
  for (let i = 0; i < WINDOW; i++) {
    const idx   = i % PRICE_SNAPSHOTS.length;
    const price = PRICE_SNAPSHOTS[idx];
    const d     = new Date(now - (WINDOW - 1 - i) * TICK_MS);
    ticks.push({ label: hhmm(d), price });
  }
  return ticks;
}

function seedPnLTicks(): PnLTick[] {
  return seedPriceTicks().map(t => ({ label: t.label, ...calcPnL(t.price) } as PnLTick));
}

/* ══════════════════════════════════════════════════════
   useAnimatedNumber hook  (rAF ease-in-out quad)
══════════════════════════════════════════════════════ */
function useAnimatedNumber(target: number, duration = 480): number {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(target);
  const rafRef  = useRef<number>();

  useEffect(() => {
    const from = fromRef.current;
    if (Math.abs(from - target) < 0.001) {
      fromRef.current = target;
      setDisplay(target);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const e = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; // ease-in-out quad
      setDisplay(from + (target - from) * e);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
      else { fromRef.current = target; setDisplay(target); }
    };
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target, duration]);

  return display;
}

/* ══════════════════════════════════════════════════════
   Sub-components
══════════════════════════════════════════════════════ */

/* ── Status badge ── */
function StatusBadge({ value }: { value: number }) {
  const s = statusOf(value);
  const map = {
    loss:      { label: 'Loss',       cls: 'bg-red-50 text-red-600 border-red-200',             Icon: TrendingDown },
    breakeven: { label: 'Break-even', cls: 'bg-slate-100 text-slate-500 border-slate-200',      Icon: Minus        },
    profit:    { label: 'Profit',     cls: 'bg-emerald-50 text-emerald-600 border-emerald-200', Icon: TrendingUp   },
  };
  const { label, cls, Icon } = map[s];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold transition-all duration-300 ${cls}`}>
      <Icon size={10} />
      {label}
    </span>
  );
}

/* ── Animated P&L cell ── */
function AnimatedPnL({ price, cost }: { price: number; cost: number }) {
  const target   = parseFloat((price - cost).toFixed(3));
  const animated = useAnimatedNumber(target);
  const s        = statusOf(target);
  const cls =
    s === 'profit' ? 'text-emerald-600' :
    s === 'loss'   ? 'text-red-500'     :
                     'text-slate-400';
  return (
    <span className={`tabular-nums font-bold text-sm transition-colors duration-300 ${cls}`}>
      {fmtPnl(animated)}
    </span>
  );
}

/* ── Material row ── */
function MaterialRow({ material, price }: { material: typeof MATERIALS[number]; price: number }) {
  const value  = parseFloat((price - material.cost).toFixed(3));
  const s      = statusOf(value);
  const barPct = Math.min(Math.abs(value) / 4, 1) * 100;
  const barClr = s === 'profit' ? '#10b981' : s === 'loss' ? '#ef4444' : '#94a3b8';

  return (
    <div className="flex items-center gap-4 py-3 px-4 rounded-xl bg-slate-50/80 hover:bg-slate-100/70 transition-colors duration-200">
      <div className="w-3 h-3 rounded-full shrink-0" style={{ background: material.color }} />
      <div className="w-36 shrink-0">
        <p className="text-sm font-semibold text-slate-800 leading-tight">{material.name}</p>
        <p className="text-[11px] text-slate-400">Cost: {material.cost.toFixed(2)}€</p>
      </div>
      <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{ width: `${barPct}%`, background: barClr }}
        />
      </div>
      <div className="w-20 text-right shrink-0">
        <AnimatedPnL price={price} cost={material.cost} />
      </div>
      <div className="w-24 flex justify-end shrink-0">
        <StatusBadge value={value} />
      </div>
    </div>
  );
}

/* ── Price history tooltip ── */
function PriceTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const price = payload[0]?.value ?? 0;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 min-w-[130px]">
      <p className="text-[10px] text-slate-400 mb-1">{label}</p>
      <p className="text-sm font-bold text-slate-800 tabular-nums">{Number(price).toFixed(2)}€</p>
    </div>
  );
}

/* ── P&L per-material tooltip ── */
function PnLTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 min-w-[160px]">
      <p className="text-[10px] text-slate-400 mb-2">{label}</p>
      {payload.map((p: any) => {
        const mat = MATERIALS.find(m => m.id === p.dataKey);
        const s   = statusOf(p.value);
        const c   = s === 'profit' ? '#10b981' : s === 'loss' ? '#ef4444' : '#94a3b8';
        return (
          <div key={p.dataKey} className="flex items-center justify-between gap-3 mb-1">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: mat?.color }} />
              <span className="text-[11px] text-slate-600">{mat?.name}</span>
            </div>
            <span className="text-[11px] font-bold tabular-nums" style={{ color: c }}>
              {fmtPnl(p.value)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ── Summary panel ── */
function SummaryPanel({ price }: { price: number }) {
  const results = MATERIALS.map(m => ({ ...m, value: parseFloat((price - m.cost).toFixed(3)) }));
  const profits = results.filter(r => statusOf(r.value) === 'profit').sort((a, b) => b.value - a.value);
  const losses  = results.filter(r => statusOf(r.value) === 'loss').sort((a, b) => a.value - b.value);
  const best    = profits[0] ?? null;
  const worst   = losses[0]  ?? null;

  return (
    <div className="grid grid-cols-3 gap-4">
      <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">
        <div className="flex items-center gap-1.5 mb-2">
          <TrendingUp size={13} className="text-emerald-600" />
          <p className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide">Highest Profit</p>
        </div>
        {best ? (
          <>
            <p className="text-sm font-semibold text-slate-800">{best.name}</p>
            <p className="text-lg font-bold text-emerald-600 tabular-nums">{fmtPnl(best.value)}</p>
          </>
        ) : (
          <p className="text-sm text-slate-400 italic">No profitable material</p>
        )}
      </div>

      <div className="bg-red-50 border border-red-100 rounded-xl p-4">
        <div className="flex items-center gap-1.5 mb-2">
          <TrendingDown size={13} className="text-red-500" />
          <p className="text-[11px] font-semibold text-red-600 uppercase tracking-wide">Highest Loss</p>
        </div>
        {worst ? (
          <>
            <p className="text-sm font-semibold text-slate-800">{worst.name}</p>
            <p className="text-lg font-bold text-red-500 tabular-nums">{fmtPnl(worst.value)}</p>
          </>
        ) : (
          <p className="text-sm text-slate-400 italic">No material in loss</p>
        )}
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div className="flex items-center gap-1.5 mb-2">
          <Minus size={13} className="text-slate-500" />
          <p className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">Break-even Points</p>
        </div>
        <div className="space-y-1">
          {MATERIALS.map(m => (
            <div key={m.id} className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: m.color }} />
                <span className="text-[11px] text-slate-500">{m.name}</span>
              </div>
              <span className="text-[11px] font-semibold text-slate-700 tabular-nums">{m.cost.toFixed(2)}€</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   Main component
══════════════════════════════════════════════════════ */
export function MaterialPriceAnalysis() {

  /* ── Simulation clock ── */
  const [snapIdx,      setSnapIdx]     = useState(0);
  const [isLive,       setIsLive]      = useState(true);
  const [manualPrice,  setManualPrice] = useState<number | null>(null);
  const pauseTimerRef                  = useRef<ReturnType<typeof setTimeout>>();

  /* ── Sliding-window chart data (both charts update every tick) ── */
  const [priceTicks, setPriceTicks] = useState<PriceTick[]>(seedPriceTicks);
  const [pnlTicks,   setPnLTicks]   = useState<PnLTick[]>(seedPnLTicks);

  /* ── Report modal ── */
  const [reportOpen, setReportOpen] = useState(false);

  /* ── Simulation interval ── */
  useEffect(() => {
    const t = setInterval(() => {
      setSnapIdx(prev => {
        const next  = (prev + 1) % PRICE_SNAPSHOTS.length;
        const price = PRICE_SNAPSHOTS[next];
        const label = hhmm();
        const pnl   = calcPnL(price);

        setPriceTicks(h => [...h, { label, price }].slice(-WINDOW));
        setPnLTicks(h  => [...h, { label, ...pnl } as PnLTick].slice(-WINDOW));

        return next;
      });
    }, TICK_MS);
    return () => clearInterval(t);
  }, []);

  /* ── Clear manual override when simulation advances and is live ── */
  useEffect(() => {
    if (isLive) setManualPrice(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapIdx]);

  const livePrice    = PRICE_SNAPSHOTS[snapIdx];
  const currentPrice = isLive ? livePrice : (manualPrice ?? livePrice);

  const animatedPrice = useAnimatedNumber(currentPrice);

  /* ── Slider handler ── */
  const handleSlider = (e: React.ChangeEvent<HTMLInputElement>) => {
    const p = parseFloat(e.target.value);
    setManualPrice(p);
    setIsLive(false);
    clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = setTimeout(() => {
      setIsLive(true);
      setManualPrice(null);
    }, PAUSE_MS);
  };

  const handlePreset = (p: number) => {
    setManualPrice(p);
    setIsLive(false);
    clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = setTimeout(() => {
      setIsLive(true);
      setManualPrice(null);
    }, PAUSE_MS);
  };

  const profitCount = MATERIALS.filter(m => currentPrice > m.cost + 0.005).length;
  const lossCount   = MATERIALS.length - profitCount;

  /* Y-axis domain for P&L chart — padded to [-3, 3.2] to always show all lines */
  const pnlMin = -3.0;
  const pnlMax =  3.2;

  return (
    <section className="mb-6">

      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Material Price Impact Analysis</h2>
          <p className="text-sm text-slate-500 mt-0.5">Profit / loss simulation across a 0–4€ price range</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Live / Paused indicator */}
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-all duration-300 ${
            isLive
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-amber-50 border-amber-200 text-amber-700'
          }`}>
            <span className={`w-2 h-2 rounded-full ${isLive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`} />
            {isLive ? 'LIVE' : 'PAUSED — resuming in 4s'}
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-100 rounded-full">
            <BarChart2 size={13} className="text-blue-600" />
            <span className="text-[11px] font-semibold text-blue-700">Stremet Products</span>
          </div>

          {/* Export PDF button */}
          <button
            onClick={() => setReportOpen(true)}
            className="flex items-center gap-2 px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-full text-[11px] font-semibold shadow-sm transition-all duration-150 hover:shadow-md active:scale-95"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Export PDF
          </button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-6 space-y-6">

          {/* ── Price display & slider ── */}
          <div className="bg-gradient-to-r from-slate-50 to-blue-50/40 border border-slate-200 rounded-2xl p-5">
            <div className="flex items-start justify-between mb-5">
              <div>
                <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Simulated Selling Price</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isLive
                    ? `Auto-cycling every ${TICK_MS / 1000}s — drag to override`
                    : 'Manual override · simulation resumes automatically'}
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <div className="flex items-center gap-1.5 bg-emerald-100 text-emerald-700 rounded-full px-2.5 py-1 text-[11px] font-semibold">
                    <TrendingUp size={10} />{profitCount} profitable
                  </div>
                  <div className="flex items-center gap-1.5 bg-red-100 text-red-600 rounded-full px-2.5 py-1 text-[11px] font-semibold">
                    <TrendingDown size={10} />{lossCount} in loss
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="flex items-baseline gap-1 justify-end">
                  <span className="text-5xl font-bold text-slate-900 tabular-nums leading-none">
                    {animatedPrice.toFixed(2)}
                  </span>
                  <span className="text-2xl font-semibold text-slate-400">€</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1 text-right">per unit selling price</p>
              </div>
            </div>

            <div className="relative px-0.5">
              <input
                type="range" min={0} max={4} step={0.05}
                value={currentPrice}
                onChange={handleSlider}
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${(currentPrice / 4) * 100}%, #e2e8f0 ${(currentPrice / 4) * 100}%, #e2e8f0 100%)`,
                  accentColor: '#3b82f6',
                }}
              />
              <div className="flex justify-between mt-2 px-0.5">
                {[0, 1, 2, 3, 4].map(t => (
                  <div key={t} className="flex flex-col items-center">
                    <div className="w-px h-1.5 bg-slate-300" />
                    <span className="text-[10px] text-slate-400 mt-0.5">{t}€</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 mt-4 flex-wrap">
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">Quick:</span>
              {[0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0].map(p => (
                <button
                  key={p}
                  onClick={() => handlePreset(p)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all duration-150 ${
                    Math.abs(currentPrice - p) < 0.03
                      ? 'bg-blue-600 text-white shadow-sm scale-105'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600'
                  }`}
                >
                  {p.toFixed(1)}€
                </button>
              ))}
            </div>
          </div>

          {/* ── Material rows ── */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Per-Material Breakdown</p>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live values
              </div>
            </div>
            <div className="space-y-2">
              {MATERIALS.map(m => (
                <MaterialRow key={m.id} material={m} price={currentPrice} />
              ))}
            </div>
          </div>

          {/* ══ CHARTS — both are live time-series ══ */}
          <div className="grid grid-cols-2 gap-6">

            {/* Left: price history */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Selling Price — Live History
                </p>
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live feed
                </div>
              </div>

              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={priceTicks} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 9, fill: '#94a3b8' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e2e8f0' }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      domain={[0, 4.2]}
                      tickFormatter={v => `${Number(v).toFixed(1)}€`}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      tickLine={false}
                      axisLine={false}
                      width={38}
                    />
                    {/* Break-even lines for each material */}
                    {MATERIALS.map(m => (
                      <ReferenceLine
                        key={m.id}
                        y={m.cost}
                        stroke={m.color}
                        strokeDasharray="4 3"
                        strokeWidth={1}
                        opacity={0.55}
                        label={{ value: `${m.name.split(' ')[0]}`, position: 'insideTopRight', fontSize: 8, fill: m.color }}
                      />
                    ))}
                    <Tooltip content={<PriceTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="price"
                      stroke="#3b82f6"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#3b82f6', strokeWidth: 0 }}
                      activeDot={{ r: 5.5, fill: '#3b82f6', strokeWidth: 0 }}
                      isAnimationActive={true}
                      animationDuration={600}
                      animationEasing="ease-in-out"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 items-center">
                <div className="flex items-center gap-1.5">
                  <span className="w-4 h-0.5 bg-blue-500 rounded-full inline-block" />
                  <span className="text-[9px] text-slate-500">Selling price</span>
                </div>
                {MATERIALS.map(m => (
                  <div key={m.id} className="flex items-center gap-1">
                    <span className="w-3 inline-block border-t border-dashed" style={{ borderColor: m.color }} />
                    <span className="text-[9px] text-slate-400">{m.name.split(' ')[0]} BE ({m.cost.toFixed(2)}€)</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: live P&L per material — THIS IS THE CHART THAT MOVES */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Live P&amp;L per Material
                </p>
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-semibold">
                  <Activity size={10} className="text-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Updating every {TICK_MS / 1000}s
                </div>
              </div>

              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={pnlTicks} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      {/* Subtle glow filter per material */}
                      {MATERIALS.map(m => (
                        <filter key={m.id} id={`glow-${m.id}`} x="-20%" y="-20%" width="140%" height="140%">
                          <feGaussianBlur stdDeviation="2" result="blur" />
                          <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                          </feMerge>
                        </filter>
                      ))}
                    </defs>

                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />

                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 9, fill: '#94a3b8' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e2e8f0' }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      domain={[pnlMin, pnlMax]}
                      tickFormatter={v => `${Number(v) > 0 ? '+' : ''}${Number(v).toFixed(1)}€`}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      tickLine={false}
                      axisLine={false}
                      width={48}
                    />

                    {/* Break-even zero line */}
                    <ReferenceLine
                      y={0}
                      stroke="#94a3b8"
                      strokeDasharray="6 3"
                      strokeWidth={1.5}
                      label={{ value: 'Break-even', position: 'insideTopRight', fontSize: 9, fill: '#94a3b8', dy: -4 }}
                    />

                    <Tooltip content={<PnLTooltip />} />

                    {MATERIALS.map(m => (
                      <Line
                        key={m.id}
                        type="monotone"
                        dataKey={m.id}
                        stroke={m.color}
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: m.color, strokeWidth: 0 }}
                        activeDot={{ r: 5, fill: m.color, strokeWidth: 0 }}
                        isAnimationActive={true}
                        animationDuration={700}
                        animationEasing="ease-in-out"
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 items-center">
                {MATERIALS.map(m => (
                  <div key={m.id} className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm" style={{ background: m.color }} />
                    <span className="text-[9px] text-slate-400">{m.name}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* ── Summary panel ── */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Summary at {currentPrice.toFixed(2)}€
              </p>
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Updates live
              </div>
            </div>
            <SummaryPanel price={currentPrice} />
          </div>

        </CardContent>
      </Card>

      {/* Report modal */}
      <MaterialReportModal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        price={currentPrice}
      />
    </section>
  );
}
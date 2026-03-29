/**
 * MetricDetailPanel — live-simulated KPI / storage detail drawer
 *
 * Same simulation engine as DetailPanel:
 *  - Parse each field once
 *  - Independent intervals per field (staggered)
 *  - AnimatedCounter rolls digits clearly from old → new value
 */
import { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import {
  X, TrendingUp, AlertCircle, CheckCircle, Clock, Activity,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { LiveBadge } from './LiveNumber';

/* ══════════════════════════════════════════════════════
   Shared field parsing / formatting
══════════════════════════════════════════════════════ */
interface FieldInfo {
  value: number;
  prefix: string;
  suffix: string;
  decimals: number;
  useCommas: boolean;
}

function parseField(raw: string): FieldInfo | null {
  const m = raw.match(/^([^0-9]*)(\d[\d,]*(?:\.\d+)?)(.*)/);
  if (!m) return null;
  const [, prefix, numStr, suffix] = m;
  if (/\d/.test(suffix)) return null;          // "4 of 5"
  if (/\bago\b/i.test(suffix)) return null;    // "30 sec ago"
  if (/\s[A-Z]/.test(suffix)) return null;     // "% Sharp" (descriptive)
  const cleanNum = numStr.replace(/,/g, '');
  const value = parseFloat(cleanNum);
  if (isNaN(value)) return null;
  const decimals = cleanNum.includes('.') ? cleanNum.split('.')[1].length : 0;
  const useCommas = numStr.includes(',');
  return { value, prefix, suffix, decimals, useCommas };
}

function renderField(n: number, f: FieldInfo): string {
  // Cap percentage values so they never exceed 100
  const displayN = f.suffix === '%' ? Math.min(n, 100) : n;
  let str: string;
  if (f.decimals === 0) {
    const r = Math.round(displayN);
    str = f.useCommas ? r.toLocaleString('en-US') : String(r);
  } else {
    str = displayN.toFixed(f.decimals);
    if (f.useCommas) {
      const [int, dec] = str.split('.');
      str = parseInt(int).toLocaleString('en-US') + '.' + dec;
    }
  }
  return f.prefix + str + f.suffix;
}

/* ══════════════════════════════════════════════════════
   Simulation math
══════════════════════════════════════════════════════ */
function calcVariation(base: number): number {
  const abs = Math.abs(base);
  if (abs === 0)   return 0.05;
  if (abs < 1)     return Math.max(0.02, abs * 0.09);
  if (abs < 10)    return 0.5;
  if (abs < 100)   return abs >= 96 ? 0.8 : 2.5; // tighter band near 100%
  if (abs < 1000)  return 10;
  return Math.max(8, Math.round(abs * 0.005));
}

function nextSimVal(
  current: number,
  base: number,
  v: number,
  decimals: number
): number {
  const delta   = (Math.random() - 0.47) * v * 1.3;
  const pull    = (base - current) * 0.18;
  const raw     = current + delta + pull;
  const clamped = Math.max(base - v * 1.8, Math.min(base + v * 1.8, raw));
  return decimals === 0
    ? Math.round(clamped)
    : parseFloat(clamped.toFixed(decimals));
}

/* ══════════════════════════════════════════════════════
   AnimatedCounter — rolls digits from old value → new
══════════════════════════════════════════════════════ */
function AnimatedCounter({
  target,
  field,
  className = '',
}: {
  target: number;
  field: FieldInfo;
  className?: string;
}) {
  const [displayed, setDisplayed] = useState(target);
  const currentRef = useRef(target);
  const timerRef   = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    const start = currentRef.current;
    const end   = target;
    const diff  = end - start;

    if (Math.abs(diff) < (field.decimals === 0 ? 0.5 : 0.005)) return;

    const STEPS = 20; // 20 × 40ms = 800ms
    let step = 0;

    timerRef.current = setInterval(() => {
      step++;
      const t     = Math.min(step / STEPS, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      const cur   = start + diff * eased;
      const val   = field.decimals === 0
        ? Math.round(cur)
        : parseFloat(cur.toFixed(field.decimals));

      currentRef.current = val;
      setDisplayed(val);
      if (step >= STEPS) clearInterval(timerRef.current!);
    }, 40);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  return <span className={className}>{renderField(displayed, field)}</span>;
}

/* ══════════════════════════════════════════════════════
   Interface
══════════════════════════════════════════════════════ */
interface MetricDetail {
  title: string;
  status: string;
  statusVariant: 'default' | 'secondary' | 'destructive' | 'outline';
  mainValue: string;
  explanation: string;
  metrics: Array<{ label: string; value: string; status?: 'good' | 'warning' | 'error' }>;
  chartData: Array<{ time: string; value: number }>;
  alert?: string;
  recommendation: string;
  lastUpdated: string;
}

interface MetricDetailPanelProps {
  isOpen: boolean;
  onClose: () => void;
  metric: MetricDetail | null;
}

/* ══════════════════════════════════════════════════════
   Staggered intervals per metric row
══════════════════════════════════════════════════════ */
const METRIC_INTERVALS = [2100, 1400, 1800, 2500, 1600, 2300];

/**
 * Optional "warn if value rises above X" thresholds.
 * Used to turn the counter red when a bad metric climbs.
 */
const WARN_HIGH: Record<string, number> = {
  'Error Rate':     0.28,
  'Failed Units':   9,
  'Duplicate Alerts': 4,
};

/* ══════════════════════════════════════════════════════
   StatusIcon helper
══════════════════════════════════════════════════════ */
function StatusIcon({ variant }: { variant: string }) {
  switch (variant) {
    case 'default':     return <CheckCircle className="text-green-600" size={20} />;
    case 'secondary':   return <Activity    className="text-blue-600"  size={20} />;
    case 'destructive': return <AlertCircle className="text-red-600"   size={20} />;
    default:            return <CheckCircle className="text-slate-600" size={20} />;
  }
}

/* ══════════════════════════════════════════════════════
   PanelContent — all simulation lives here.
   Mounted with key={metric.title} so state resets on
   every new metric open.
══════════════════════════════════════════════════════ */
function PanelContent({
  onClose,
  metric,
}: {
  onClose: () => void;
  metric: MetricDetail;
}) {
  /* ── Parse fields once ── */
  const parsed = useMemo(() => ({
    mainValue: parseField(metric.mainValue),
    metrics:   metric.metrics.map(m => parseField(m.value)),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Simulation targets ── */
  const [mainTarget, setMainTarget] = useState(parsed.mainValue?.value ?? 0);
  const [metricTargets, setMetricTargets] = useState(
    parsed.metrics.map(f => f?.value ?? 0)
  );

  /* ── Live wall-clock ── */
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  /* ── Main value simulation (1 600 ms) ── */
  useEffect(() => {
    if (!parsed.mainValue) return;
    const { value: base, decimals } = parsed.mainValue;
    const v = calcVariation(base);
    const t = setInterval(
      () => setMainTarget(prev => nextSimVal(prev, base, v, decimals)),
      1600
    );
    return () => clearInterval(t);
  }, []);

  /* ── Per-metric simulations (staggered) ── */
  useEffect(() => {
    const timers = parsed.metrics.map((f, i) => {
      if (!f) return null;
      const base = f.value;
      const v    = calcVariation(base);
      const ms   = METRIC_INTERVALS[i] ?? 2000;
      return setInterval(
        () =>
          setMetricTargets(prev => {
            const next = [...prev];
            next[i] = nextSimVal(prev[i], base, v, f.decimals);
            return next;
          }),
        ms
      );
    });
    return () => timers.forEach(t => t && clearInterval(t));
  }, []);

  /* ── Color helpers ── */
  function metricColor(status?: string) {
    switch (status) {
      case 'good':    return 'text-green-600 bg-green-50 border-green-200';
      case 'warning': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'error':   return 'text-red-600 bg-red-50 border-red-200';
      default:        return 'text-slate-600 bg-slate-50 border-slate-200';
    }
  }

  /* ── Render ── */
  return (
    <div className="fixed right-0 top-0 h-full w-[480px] bg-white shadow-2xl z-50 overflow-y-auto">

      {/* Header */}
      <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-2xl font-semibold text-slate-900">{metric.title}</h2>
          <Badge variant={metric.statusVariant}>{metric.status}</Badge>
        </div>
        <button
          onClick={onClose}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
          aria-label="Close panel"
        >
          <X className="text-slate-600" size={24} />
        </button>
      </div>

      <div className="p-6 space-y-6">

        {/* ── Main Value Card ── */}
        <Card className="bg-gradient-to-br from-blue-50 to-teal-50 border-blue-200">
          <CardContent className="p-6">
            <div className="text-center">
              {/* Status row */}
              <div className="flex items-center justify-center gap-2 mb-3">
                <StatusIcon variant={metric.statusVariant} />
                <p className="text-sm text-slate-600">Current Status</p>
                <LiveBadge />
              </div>

              {/* Big animated main value */}
              <p className="text-5xl font-bold text-slate-900 mb-3 tabular-nums">
                {parsed.mainValue
                  ? <AnimatedCounter target={mainTarget} field={parsed.mainValue} />
                  : metric.mainValue}
              </p>

              <p className="text-sm text-slate-700">{metric.explanation}</p>
            </div>
          </CardContent>
        </Card>

        {/* ── Detailed Metrics Grid ── */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Detailed Metrics</h3>
          <div className="grid grid-cols-2 gap-3">
            {metric.metrics.map((item, i) => {
              const f = parsed.metrics[i];
              const warnThreshold = WARN_HIGH[item.label];
              const liveVal = metricTargets[i];
              // Check if this live value is in the warning zone
              const isWarn = warnThreshold !== undefined && liveVal > warnThreshold;

              return (
                <div
                  key={i}
                  className={`border rounded-lg p-4 transition-colors duration-500 ${
                    isWarn
                      ? 'text-red-600 bg-red-50 border-red-200'
                      : metricColor(item.status)
                  }`}
                >
                  <p className="text-xs font-medium mb-1">{item.label}</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {f
                      ? <AnimatedCounter target={liveVal} field={f} />
                      : item.value}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Performance Trend Chart ── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp size={16} />
              Performance Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={metric.chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" stroke="#64748b" style={{ fontSize: '11px' }} />
                <YAxis stroke="#64748b" style={{ fontSize: '11px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ fill: '#3b82f6', r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* ── Alert / Warning ── */}
        {metric.alert && (
          <Card className="border-yellow-200 bg-yellow-50">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2 text-yellow-900">
                <AlertCircle size={16} />
                Alert
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-yellow-800">{metric.alert}</p>
            </CardContent>
          </Card>
        )}

        {/* ── Recommended Action ── */}
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="text-sm text-blue-900">Recommended Action</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-blue-800">{metric.recommendation}</p>
          </CardContent>
        </Card>

        {/* ── Live footer ── */}
        <div className="flex items-center gap-2 text-xs text-slate-500 pb-4">
          <Clock size={14} />
          <span>Last updated: {seconds === 0 ? 'just now' : `${seconds}s ago`}</span>
          <LiveBadge className="ml-1" />
        </div>

      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   MetricDetailPanel — public export
   key={metric.title} on PanelContent resets ALL state
   when a different metric card is opened.
══════════════════════════════════════════════════════ */
export function MetricDetailPanel({
  isOpen,
  onClose,
  metric,
}: MetricDetailPanelProps) {
  if (!isOpen || !metric) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 z-40 transition-opacity"
        onClick={onClose}
      />
      <PanelContent key={metric.title} onClose={onClose} metric={metric} />
    </>
  );
}
/**
 * DetailPanel — live-simulated stage detail drawer
 *
 * Architecture:
 *  - Each numeric field is parsed once on mount
 *  - Independent setInterval per field drives a new target every N ms
 *  - AnimatedCounter rolls from old → new value over ~800 ms (clearly visible)
 *  - SVG ring uses CSS transition to follow the completion target
 */
import { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { X, TrendingUp, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { LiveBadge } from './LiveNumber';
import { ReportIssueButton } from './ReportIssue';

/* ══════════════════════════════════════════════════════
   Field parsing
══════════════════════════════════════════════════════ */
interface FieldInfo {
  value: number;
  prefix: string;
  suffix: string;
  decimals: number;
  useCommas: boolean;
}

function parseField(raw: string): FieldInfo | null {
  // Grab the first number (with optional leading commas and decimal)
  const m = raw.match(/^([^0-9]*)(\d[\d,]*(?:\.\d+)?)(.*)/);
  if (!m) return null;
  const [, prefix, numStr, suffix] = m;
  if (/\d/.test(suffix)) return null;   // "4 of 5" — skip
  if (/\bago\b/i.test(suffix)) return null; // "30 sec ago" — skip
  const cleanNum = numStr.replace(/,/g, '');
  const value = parseFloat(cleanNum);
  if (isNaN(value)) return null;
  const decimals = cleanNum.includes('.') ? cleanNum.split('.')[1].length : 0;
  const useCommas = numStr.includes(',');
  return { value, prefix, suffix, decimals, useCommas };
}

function renderField(n: number, f: FieldInfo): string {
  // Cap percentage values to avoid showing > 100 %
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
  // Random walk with gentle mean-reversion toward base
  const delta = (Math.random() - 0.47) * v * 1.3;
  const pull  = (base - current) * 0.18;
  const raw   = current + delta + pull;
  const lo    = base - v * 1.8;
  const hi    = base + v * 1.8;
  const clamped = Math.max(lo, Math.min(hi, raw));
  return decimals === 0
    ? Math.round(clamped)
    : parseFloat(clamped.toFixed(decimals));
}

/* ══════════════════════════════════════════════════════
   AnimatedCounter — smoothly rolls digits old → new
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
  // Track the current mid-animation value so interruptions are clean
  const currentRef = useRef(target);
  const timerRef   = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    const start = currentRef.current;
    const end   = target;
    const diff  = end - start;

    // Skip animation if change is too small to see
    if (Math.abs(diff) < (field.decimals === 0 ? 0.5 : 0.005)) return;

    const STEPS = 20; // 20 × 40ms = 800ms total
    let step = 0;

    timerRef.current = setInterval(() => {
      step++;
      const t      = Math.min(step / STEPS, 1);
      const eased  = 1 - Math.pow(1 - t, 3); // ease-out cubic
      const cur    = start + diff * eased;
      const val    = field.decimals === 0
        ? Math.round(cur)
        : parseFloat(cur.toFixed(field.decimals));

      currentRef.current = val;
      setDisplayed(val);
      if (step >= STEPS) clearInterval(timerRef.current!);
    }, 40);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  return <span className={className}>{renderField(displayed, field)}</span>;
}

/* ══════════════════════════════════════════════════════
   Animated SVG ring — arc follows target via CSS transition
══════════════════════════════════════════════════════ */
function AnimatedRing({ completion }: { completion: number }) {
  const r    = 56;
  const circ = 2 * Math.PI * r;
  const pct  = Math.min(Math.max(completion, 0), 100);
  const offset = circ * (1 - pct / 100);

  // Percentage counter field spec (always integer %)
  const pctField: FieldInfo = {
    value: completion, prefix: '', suffix: '%', decimals: 0, useCommas: false,
  };

  return (
    <div className="relative w-32 h-32 mx-auto mb-4">
      <svg className="w-32 h-32 transform -rotate-90" aria-hidden="true">
        <circle cx="64" cy="64" r={r} stroke="#e2e8f0" strokeWidth="8" fill="none" />
        <circle
          cx="64" cy="64" r={r}
          stroke="#3b82f6" strokeWidth="8" fill="none"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.85s cubic-bezier(0.4,0,0.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <AnimatedCounter
          target={completion}
          field={pctField}
          className="text-3xl font-bold text-slate-900 tabular-nums"
        />
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   Badge helpers (same as before)
══════════════════════════════════════════════════════ */
function statusBadgeVariant(s: string) {
  switch (s) {
    case 'completed':   return 'default' as const;
    case 'in-progress': return 'secondary' as const;
    case 'pending':     return 'outline' as const;
    case 'error':       return 'destructive' as const;
    default:            return 'outline' as const;
  }
}
function statusBadgeText(s: string) {
  switch (s) {
    case 'completed':   return 'Complete';
    case 'in-progress': return 'Active';
    case 'pending':     return 'Pending';
    case 'error':       return 'Error';
    default:            return 'Unknown';
  }
}
function metricColor(status?: string) {
  switch (status) {
    case 'good':    return 'text-green-600 bg-green-50 border-green-200';
    case 'warning': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    case 'error':   return 'text-red-600 bg-red-50 border-red-200';
    default:        return 'text-slate-600 bg-slate-50 border-slate-200';
  }
}

/* ══════════════════════════════════════════════════════
   Unique-metric intervals — staggered so fields update
   at different moments, reinforcing the "live" feel.
══════════════════════════════════════════════════════ */
const UNIQUE_INTERVALS = [1300, 2100, 1700, 2500, 1900, 1500];

/* ══════════════════════════════════════════════════════
   PanelContent — all simulation logic lives here.
   Mounted with key={stage.name} so state resets on
   every new stage open.
══════════════════════════════════════════════════════ */
interface Stage {
  name: string;
  completion: number;
  status: 'completed' | 'in-progress' | 'pending' | 'error';
  throughput: string;
  cycleTime: string;
  machineCondition: string;
  inputCount: string;
  outputCount: string;
  errorLog: string;
  lastSync: string;
  chartData: Array<{ time: string; value: number }>;
  suggestedAction: string;
  uniqueMetrics: Array<{ label: string; value: string; status?: 'good' | 'warning' | 'error' }>;
  lineType?: 'virtual' | 'physical';
}

function PanelContent({
  onClose,
  stage,
  liveCompletion,
}: {
  onClose: () => void;
  stage: Stage;
  liveCompletion?: number;
}) {
  /* ── Parse fields once (memo keyed to stage.name via component key) ── */
  const parsed = useMemo(() => ({
    throughput:  parseField(stage.throughput),
    cycleTime:   parseField(stage.cycleTime),
    inputCount:  parseField(stage.inputCount),
    outputCount: parseField(stage.outputCount),
    uniques:     stage.uniqueMetrics.map(m => parseField(m.value)),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Completion: driven by liveCompletion prop from SimulationContext ── */
  const [completion, setCompletion] = useState(liveCompletion ?? stage.completion);

  // When the context snapshot advances, sync completion atomically — no drift
  useEffect(() => {
    if (liveCompletion !== undefined) {
      setCompletion(liveCompletion);
    }
  }, [liveCompletion]);

  /* ── Other live simulation targets (independent — not tied to completion) ── */
  const [throughput,  setThroughput]  = useState(parsed.throughput?.value  ?? 0);
  const [cycleTime,   setCycleTime]   = useState(parsed.cycleTime?.value   ?? 0);
  const [inputCount,  setInputCount]  = useState(parsed.inputCount?.value  ?? 0);
  const [outputCount, setOutputCount] = useState(parsed.outputCount?.value ?? 0);
  const [uniques, setUniques] = useState(
    parsed.uniques.map(f => f?.value ?? 0)
  );

  /* ── Live wall-clock counter ── */
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  /* ── Throughput: updates every 2 200 ms ── */
  useEffect(() => {
    if (!parsed.throughput) return;
    const { value: base, decimals } = parsed.throughput;
    const v = calcVariation(base);
    const t = setInterval(
      () => setThroughput(prev => nextSimVal(prev, base, v, decimals)),
      2200
    );
    return () => clearInterval(t);
  }, []);

  /* ── Cycle time: updates every 2 700 ms ── */
  useEffect(() => {
    if (!parsed.cycleTime) return;
    const { value: base, decimals } = parsed.cycleTime;
    const v = calcVariation(base);
    const t = setInterval(
      () => setCycleTime(prev => nextSimVal(prev, base, v, decimals)),
      2700
    );
    return () => clearInterval(t);
  }, []);

  /* ── Input count: updates every 1 500 ms ── */
  useEffect(() => {
    if (!parsed.inputCount) return;
    const { value: base, decimals } = parsed.inputCount;
    const v = calcVariation(base);
    const t = setInterval(
      () => setInputCount(prev => nextSimVal(prev, base, v, decimals)),
      1500
    );
    return () => clearInterval(t);
  }, []);

  /* ── Output count: updates every 2 000 ms ── */
  useEffect(() => {
    if (!parsed.outputCount) return;
    const { value: base, decimals } = parsed.outputCount;
    const v = calcVariation(base);
    const t = setInterval(
      () => setOutputCount(prev => nextSimVal(prev, base, v, decimals)),
      2000
    );
    return () => clearInterval(t);
  }, []);

  /* ── Unique metrics: each at its own interval ── */
  useEffect(() => {
    const timers = parsed.uniques.map((f, i) => {
      if (!f) return null;
      const base = f.value;
      const v    = calcVariation(base);
      const ms   = UNIQUE_INTERVALS[i] ?? 2000;
      return setInterval(
        () =>
          setUniques(prev => {
            const next = [...prev];
            next[i] = nextSimVal(prev[i], base, v, f.decimals);
            return next;
          }),
        ms
      );
    });
    return () => timers.forEach(t => t && clearInterval(t));
  }, []);

  /* ── Render ── */
  return (
    <div className="fixed right-0 top-0 h-full w-[480px] bg-white shadow-2xl z-50 overflow-y-auto">

      {/* Header */}
      <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-semibold text-slate-900">{stage.name}</h2>
          <Badge variant={statusBadgeVariant(stage.status)}>
            {statusBadgeText(stage.status)}
          </Badge>
        </div>
        <button
          onClick={onClose}
          className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          aria-label="Close panel"
        >
          <X className="text-slate-600" size={24} />
        </button>
      </div>

      <div className="p-6 space-y-6">

        {/* ── Completion ring ── */}
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <div className="flex items-center justify-center gap-2 mb-3">
                <p className="text-sm text-slate-600">Completion Status</p>
                <LiveBadge />
              </div>
              <AnimatedRing completion={completion} />
            </div>
          </CardContent>
        </Card>

        {/* ── Core Metrics ── */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Core Metrics</h3>
          <div className="grid grid-cols-2 gap-3">

            {/* Throughput */}
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-600 mb-1">Throughput</p>
                <p className="text-xl font-semibold text-slate-900 tabular-nums">
                  {parsed.throughput
                    ? <AnimatedCounter target={throughput} field={parsed.throughput} />
                    : stage.throughput}
                </p>
              </CardContent>
            </Card>

            {/* Cycle Time */}
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-600 mb-1">Cycle Time</p>
                <p className="text-xl font-semibold text-slate-900 tabular-nums">
                  {parsed.cycleTime
                    ? <AnimatedCounter target={cycleTime} field={parsed.cycleTime} />
                    : stage.cycleTime}
                </p>
              </CardContent>
            </Card>

            {/* Input Count */}
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-600 mb-1">Input Count</p>
                <p className="text-xl font-semibold text-slate-900 tabular-nums">
                  {parsed.inputCount
                    ? <AnimatedCounter target={inputCount} field={parsed.inputCount} />
                    : stage.inputCount}
                </p>
              </CardContent>
            </Card>

            {/* Output Count */}
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-600 mb-1">Output Count</p>
                <p className="text-xl font-semibold text-slate-900 tabular-nums">
                  {parsed.outputCount
                    ? <AnimatedCounter target={outputCount} field={parsed.outputCount} />
                    : stage.outputCount}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* ── Stage-Specific Details ── */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Stage-Specific Details</h3>
          <div className="space-y-3">
            {stage.uniqueMetrics.map((metric, i) => {
              const f = parsed.uniques[i];
              return (
                <div key={i} className={`border rounded-lg p-4 ${metricColor(metric.status)}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{metric.label}</span>
                    <span className="text-lg font-semibold tabular-nums">
                      {f
                        ? <AnimatedCounter target={uniques[i]} field={f} />
                        : metric.value}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Machine Condition ── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Machine Condition</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CheckCircle className="text-green-600" size={20} />
              <span className="text-sm text-slate-900">{stage.machineCondition}</span>
            </div>
          </CardContent>
        </Card>

        {/* ── Performance Trend ── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp size={16} />
              Performance Trend (Last 6 Hours)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={stage.chartData}>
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

        {/* ── Error Log ── */}
        {stage.errorLog && (
          <Card className="border-red-200 bg-red-50">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2 text-red-900">
                <AlertCircle size={16} />
                {stage.status === 'error' ? 'Error Log' : 'Warnings'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-red-800">{stage.errorLog}</p>
            </CardContent>
          </Card>
        )}

        {/* ── Suggested Action ── */}
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="text-sm text-blue-900">Suggested Action</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-blue-800">{stage.suggestedAction}</p>
          </CardContent>
        </Card>

        {/* ── Live footer ── */}
        <div className="flex items-center justify-between text-xs text-slate-500 pb-4">
          <div className="flex items-center gap-2">
            <Clock size={14} />
            <span>Last synced: {seconds === 0 ? 'just now' : `${seconds}s ago`}</span>
            <LiveBadge className="ml-1" />
          </div>
          <ReportIssueButton
            context={`${stage.name}${stage.lineType === 'virtual' ? ' (Virtual)' : ''}`}
            defaultIssueType={stage.status === 'error' ? 'Machine' : stage.status === 'in-progress' ? 'Delay' : undefined}
            variant="compact"
          />
        </div>

      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   DetailPanel — public export
   key={stage.name} on PanelContent resets ALL state
   whenever a different stage is opened.
══════════════════════════════════════════════════════ */
interface DetailPanelProps {
  isOpen: boolean;
  onClose: () => void;
  stage: Stage;
  liveCompletion?: number;
}

export function DetailPanel({ isOpen, onClose, stage, liveCompletion }: DetailPanelProps) {
  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 z-40 transition-opacity"
        onClick={onClose}
      />
      <PanelContent key={stage.name} onClose={onClose} stage={stage} liveCompletion={liveCompletion} />
    </>
  );
}
/**
 * LiveNumber — real-time animated numeric display system
 * Exports: LiveNumber, LiveBadge, useLiveValue, InlineSparkline
 */
import { useState, useEffect, useRef } from 'react';

/* ─────────────────────────────────────────────────────
   Value parser
───────────────────────────────────────────────────── */
interface ParsedValue {
  canAnimate: boolean;
  numericValue: number;
  suffix: string;
  decimals: number;
  useCommas: boolean;
}

function parseAnimatableValue(raw: string): ParsedValue {
  const none: ParsedValue = {
    canAnimate: false,
    numericValue: 0,
    suffix: '',
    decimals: 0,
    useCommas: false,
  };

  const trimmed = raw.trim();

  // Must start with a digit
  const match = trimmed.match(/^(\d[\d,]*(?:\.\d+)?)(.*)$/);
  if (!match) return none;

  const [, numStr, suffix] = match;

  // Exclude if suffix contains digits — catches "4 of 5", "2/5"
  if (/\d/.test(suffix)) return none;

  // Exclude if suffix has a Word starting with uppercase after space — catches "% Sharp"
  if (/\s[A-Z]/.test(suffix)) return none;

  // Exclude time-elapsed suffixes — "30 sec ago", "2 hours ago" etc.
  if (/\bago\b/.test(suffix)) return none;

  // Exclude descriptive long suffixes
  if (suffix.length > 14) return none;

  const cleanNum = numStr.replace(/,/g, '');
  const numericValue = parseFloat(cleanNum);
  if (isNaN(numericValue)) return none;

  const decimals = cleanNum.includes('.') ? cleanNum.split('.')[1].length : 0;
  const useCommas = numStr.includes(',');

  return { canAnimate: true, numericValue, suffix, decimals, useCommas };
}

function formatLiveValue(num: number, cfg: ParsedValue): string {
  const { decimals, suffix, useCommas } = cfg;
  let str: string;

  if (decimals === 0) {
    const rounded = Math.round(num);
    str = useCommas ? rounded.toLocaleString('en-US') : String(rounded);
  } else {
    str = num.toFixed(decimals);
    if (useCommas) {
      const [int, dec] = str.split('.');
      str = parseInt(int).toLocaleString('en-US') + '.' + dec;
    }
  }
  return str + suffix;
}

/* ─────────────────────────────────────────────────────
   Drift calculator — keeps changes small and realistic
───────────────────────────────────────────────────── */
function getDrift(value: number): number {
  const abs = Math.abs(value);
  if (abs === 0) return 0.005;
  if (abs < 1)    return abs * 0.10 + 0.003;
  if (abs < 10)   return 0.30;
  if (abs < 100)  return 0.22;
  if (abs < 500)  return 1.20;
  if (abs < 5000) return abs * 0.0009;
  return abs * 0.0007;
}

/* ─────────────────────────────────────────────────────
   useLiveValue hook
───────────────────────────────────────────────────── */
interface LiveValueConfig {
  initialValue: number;
  /** Update interval in ms */
  interval: number;
  /** Decimal places of the source value */
  decimals: number;
  /** Optional override threshold — if current > warningThreshold the flash turns red */
  warningThreshold?: number;
}

export interface LiveValueState {
  current: number;
  direction: 'up' | 'down' | 'stable';
  /** Increment on every update to key-trigger CSS animation */
  flashKey: number;
  /** Ring-buffer of last 8 readings for the sparkline */
  history: number[];
  /** True when current exceeds warningThreshold */
  isWarning: boolean;
}

export function useLiveValue({
  initialValue,
  interval,
  decimals,
  warningThreshold,
}: LiveValueConfig): LiveValueState {
  const baseRef = useRef(initialValue);
  const drift = getDrift(initialValue);
  // Band = max deviation from baseline (keeps values realistic)
  const maxBand = Math.max(drift * 5, Math.abs(initialValue) * 0.025, 0.001);

  const [state, setState] = useState<LiveValueState>({
    current: initialValue,
    direction: 'stable',
    flashKey: 0,
    history: Array(8).fill(initialValue),
    isWarning: false,
  });

  useEffect(() => {
    const base = baseRef.current;
    const timer = setInterval(() => {
      setState(prev => {
        // Slight asymmetry: counts drift upward more than down
        const bias = prev.current < base ? 0.06 : -0.06;
        const delta = (Math.random() - 0.5 + bias) * 2 * drift;
        const raw = prev.current + delta;
        const clamped = Math.max(base - maxBand, Math.min(base + maxBand, raw));
        const next = parseFloat(clamped.toFixed(Math.max(decimals, 2)));

        const EPS = 0.0005;
        const direction: 'up' | 'down' | 'stable' =
          next > prev.current + EPS ? 'up' :
          next < prev.current - EPS ? 'down' :
          'stable';

        const isWarning =
          warningThreshold !== undefined && next > warningThreshold;

        return {
          current: next,
          direction,
          flashKey: prev.flashKey + 1,
          history: [...prev.history.slice(-7), next],
          isWarning,
        };
      });
    }, interval);

    return () => clearInterval(timer);
  }, [interval, decimals, drift, maxBand, warningThreshold]);

  return state;
}

/* ─────────────────────────────────────────────────────
   InlineSparkline — tiny SVG trend line
───────────────────────────────────────────────────── */
export function InlineSparkline({
  history,
  width = 44,
  height = 14,
  color = '#3b82f6',
}: {
  history: number[];
  width?: number;
  height?: number;
  color?: string;
}) {
  if (history.length < 2) return null;

  const min = Math.min(...history);
  const max = Math.max(...history);
  const range = max - min || 0.001;

  const pts = history
    .map((v, i) => {
      const x = (i / (history.length - 1)) * width;
      const y = (height - 2) - ((v - min) / range) * (height - 4) + 1;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="inline-block opacity-55 ml-2 shrink-0"
      style={{ verticalAlign: 'middle' }}
      aria-hidden="true"
    >
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ─────────────────────────────────────────────────────
   LiveBadge — pulsing green "LIVE" indicator
───────────────────────────────────────────────────── */
export function LiveBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-green-50 border border-green-200 ${className}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
      </span>
      <span className="text-[10px] font-semibold text-green-600 leading-none tracking-wide">
        LIVE
      </span>
    </span>
  );
}

/* ─────────────────────────────────────────────────────
   DirectionArrow — tiny ▲ / ▼ next to number
───────────────────────────────────────────────────── */
function DirectionArrow({
  direction,
  isWarning,
}: {
  direction: 'up' | 'down' | 'stable';
  isWarning: boolean;
}) {
  if (direction === 'stable') return null;

  // Warning overrides color
  const color =
    isWarning && direction === 'up'
      ? 'text-red-400'
      : direction === 'up'
      ? 'text-green-500'
      : 'text-red-400';

  return (
    <span
      className={`inline-block text-[9px] leading-none ml-0.5 ${color} select-none`}
      aria-hidden="true"
    >
      {direction === 'up' ? '▲' : '▼'}
    </span>
  );
}

/* ─────────────────────────────────────────────────────
   LiveNumberInner — always calls the hook
───────────────────────────────────────────────────── */
interface LiveNumberInnerProps {
  parsed: ParsedValue;
  interval: number;
  showArrow?: boolean;
  showSparkline?: boolean;
  warningThreshold?: number;
  className?: string;
  /** Extra CSS class appended to the numeric value span only */
  valueClassName?: string;
}

function LiveNumberInner({
  parsed,
  interval,
  showArrow,
  showSparkline,
  warningThreshold,
  className = '',
  valueClassName = '',
}: LiveNumberInnerProps) {
  const live = useLiveValue({
    initialValue: parsed.numericValue,
    interval,
    decimals: parsed.decimals,
    warningThreshold,
  });

  const formatted = formatLiveValue(live.current, parsed);
  const flashClass = live.isWarning ? 'live-flash-warn' : 'live-flash';
  const sparkColor = live.isWarning ? '#ef4444' : '#3b82f6';

  return (
    <span className={`inline-flex items-center ${className}`}>
      {/* key change = React remounts the span = CSS animation restarts */}
      <span key={live.flashKey} className={`${flashClass} ${valueClassName}`}>
        {formatted}
      </span>

      {showArrow && (
        <DirectionArrow direction={live.direction} isWarning={live.isWarning} />
      )}

      {showSparkline && (
        <InlineSparkline history={live.history} color={sparkColor} />
      )}
    </span>
  );
}

/* ─────────────────────────────────────────────────────
   LiveNumber — public component
───────────────────────────────────────────────────── */
export interface LiveNumberProps {
  /** Raw string value, e.g. "98.5%", "8,427", "0.15%" */
  value: string;
  /** Update interval in ms (default 1500) */
  interval?: number;
  /** Show ▲/▼ direction arrow */
  showArrow?: boolean;
  /** Show inline sparkline */
  showSparkline?: boolean;
  /**
   * If provided and the live value exceeds this, the flash turns red and
   * the arrow turns red — useful for error rates, queue lengths, etc.
   */
  warningThreshold?: number;
  className?: string;
  valueClassName?: string;
}

export function LiveNumber({
  value,
  interval = 1500,
  showArrow,
  showSparkline,
  warningThreshold,
  className,
  valueClassName,
}: LiveNumberProps) {
  const parsed = parseAnimatableValue(value);

  // Non-animatable value: render as-is
  if (!parsed.canAnimate) {
    return <span className={className}>{value}</span>;
  }

  return (
    <LiveNumberInner
      parsed={parsed}
      interval={interval}
      showArrow={showArrow}
      showSparkline={showSparkline}
      warningThreshold={warningThreshold}
      className={className}
      valueClassName={valueClassName}
    />
  );
}
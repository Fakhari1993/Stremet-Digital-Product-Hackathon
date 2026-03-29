/**
 * LiveLineChart — Cloud / Operation Synchronization
 *
 * Hybrid approach:
 *  • Context provides the "target baseline" (cloudSync values) for all 4 series
 *  • A sliding window of time-stamped points gives the scrolling timeline feel
 *  • When the context snapshot advances, the random walk target shifts —
 *    so new points generated AFTER a state change trend toward the new values
 *  • Lines move continuously AND reflect the same system health direction
 *    as the bar chart and alerts
 */
import { useState, useEffect, useRef } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { LiveBadge } from './LiveNumber';
import { addMinutes, nextSimVal } from '../utils/simUtils';
import { useSimulation, CloudSyncData } from '../context/SimulationContext';

/* ── Types ─────────────────────────────────── */
interface SyncPoint {
  time: string;
  data: number;
  cloud: number;
  information: number;
  operation: number;
}

/* ── Initial 8-point window ─────────────────── */
const INITIAL_POINTS: SyncPoint[] = [
  { time: '09:00', data: 98, cloud: 97, information: 99, operation: 96 },
  { time: '10:00', data: 97, cloud: 98, information: 97, operation: 98 },
  { time: '11:00', data: 99, cloud: 99, information: 98, operation: 97 },
  { time: '12:00', data: 96, cloud: 97, information: 96, operation: 95 },
  { time: '13:00', data: 98, cloud: 98, information: 99, operation: 98 },
  { time: '14:00', data: 99, cloud: 99, information: 98, operation: 99 },
  { time: '14:10', data: 98, cloud: 98, information: 99, operation: 97 },
  { time: '14:20', data: 99, cloud: 97, information: 98, operation: 98 },
];

/* How wide a variation band around the context target */
const BAND = 1.5;

function clampSync(v: number) {
  return Math.min(100, Math.max(93, Math.round(v)));
}

/* ── Custom tooltip ─────────────────────────── */
const LINE_COLORS: Record<string, string> = {
  data: '#3b82f6', cloud: '#14b8a6', information: '#8b5cf6', operation: '#64748b',
};

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-slate-800 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: LINE_COLORS[p.dataKey] ?? p.color }}>
          {p.name}: <strong>{p.value}%</strong>
        </p>
      ))}
    </div>
  );
}

/* ── Component ──────────────────────────────── */
export function LiveLineChart() {
  const { snapshot } = useSimulation();
  const [points, setPoints] = useState<SyncPoint[]>(INITIAL_POINTS.map(p => ({ ...p })));

  /* Ref that always holds the current context target — read by intervals */
  const targetRef = useRef<CloudSyncData>(snapshot.cloudSync);
  useEffect(() => {
    targetRef.current = snapshot.cloudSync;
  }, [snapshot.cloudSync]);

  /* Track head for continuous random walk */
  const headRef = useRef<SyncPoint>({ ...INITIAL_POINTS[INITIAL_POINTS.length - 1] });

  /* ── Slide: drop oldest, append newest (every 1 800 ms, same as context tick) ── */
  useEffect(() => {
    const timer = setInterval(() => {
      const prev = headRef.current;
      const tgt  = targetRef.current;
      const next: SyncPoint = {
        time:        addMinutes(prev.time, 10),
        data:        clampSync(nextSimVal(prev.data,        tgt.data,        BAND, 0)),
        cloud:       clampSync(nextSimVal(prev.cloud,       tgt.cloud,       BAND, 0)),
        information: clampSync(nextSimVal(prev.information, tgt.information, BAND, 0)),
        operation:   clampSync(nextSimVal(prev.operation,   tgt.operation,   BAND, 0)),
      };
      headRef.current = next;
      setPoints(prev => [...prev.slice(1), next]);
    }, 1800);

    return () => clearInterval(timer);
  }, []);

  /* ── Ripple: gently nudge existing point values for "breathing" lines (900ms) ── */
  useEffect(() => {
    const timer = setInterval(() => {
      const tgt = targetRef.current;
      setPoints(prev =>
        prev.map(p => ({
          ...p,
          data:        clampSync(nextSimVal(p.data,        tgt.data,        BAND * 0.35, 0)),
          cloud:       clampSync(nextSimVal(p.cloud,       tgt.cloud,       BAND * 0.35, 0)),
          information: clampSync(nextSimVal(p.information, tgt.information, BAND * 0.35, 0)),
          operation:   clampSync(nextSimVal(p.operation,   tgt.operation,   BAND * 0.35, 0)),
        }))
      );
    }, 900);

    return () => clearInterval(timer);
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Cloud / Operation Synchronization</CardTitle>
            <p className="text-sm text-slate-500">Real-time sync health monitoring</p>
          </div>
          <LiveBadge />
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={points} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="time"
              stroke="#64748b"
              style={{ fontSize: '12px' }}
              tick={{ fill: '#64748b' }}
            />
            <YAxis
              domain={[92, 100]}
              stroke="#64748b"
              style={{ fontSize: '12px' }}
              tick={{ fill: '#64748b' }}
              tickFormatter={v => `${v}%`}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />

            <Line type="monotone" dataKey="data"        name="Data"           stroke={LINE_COLORS.data}        strokeWidth={2} dot={false} isAnimationActive animationDuration={500} animationEasing="ease-in-out" />
            <Line type="monotone" dataKey="cloud"       name="Cloud Computing" stroke={LINE_COLORS.cloud}       strokeWidth={2} dot={false} isAnimationActive animationDuration={500} animationEasing="ease-in-out" />
            <Line type="monotone" dataKey="information" name="Information"     stroke={LINE_COLORS.information} strokeWidth={2} dot={false} isAnimationActive animationDuration={500} animationEasing="ease-in-out" />
            <Line type="monotone" dataKey="operation"   name="Operation"       stroke={LINE_COLORS.operation}   strokeWidth={2} dot={false} isAnimationActive animationDuration={500} animationEasing="ease-in-out" />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

/**
 * LiveBarChart — Virtual vs Physical Performance
 *
 * Fully driven by SimulationContext.
 * No independent intervals — every bar changes exactly when the
 * global simulation snapshot advances, keeping all values in sync.
 * Recharts animates bar heights smoothly on each data change.
 */
import { useSimulation } from '../context/SimulationContext';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { LiveBadge } from './LiveNumber';

/* ── Custom tooltip ─────────────────────────── */
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const v = payload.find((p: any) => p.dataKey === 'virtual')?.value ?? 0;
  const p = payload.find((p: any) => p.dataKey === 'physical')?.value ?? 0;
  const gap = p - v;
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-slate-800 mb-1">{label}</p>
      {payload.map((entry: any) => (
        <p key={entry.dataKey} style={{ color: entry.color }}>
          {entry.name}: <strong>{entry.value}%</strong>
        </p>
      ))}
      <p className={`mt-1 text-[10px] ${gap < 0 ? 'text-red-500' : 'text-green-500'}`}>
        Gap: {gap > 0 ? '+' : ''}{gap}%
      </p>
    </div>
  );
}

export function LiveBarChart() {
  const { snapshot } = useSimulation();

  /* Convert snapshot.stages to the flat array Recharts expects */
  const data = [
    { stage: 'Cutting',   virtual: snapshot.stages.cutting.virtual,   physical: snapshot.stages.cutting.physical   },
    { stage: 'Bending',   virtual: snapshot.stages.bending.virtual,   physical: snapshot.stages.bending.physical   },
    { stage: 'Welding',   virtual: snapshot.stages.welding.virtual,   physical: snapshot.stages.welding.physical   },
    { stage: 'Assembly',  virtual: snapshot.stages.assembly.virtual,  physical: snapshot.stages.assembly.physical  },
    { stage: 'Packaging', virtual: snapshot.stages.packaging.virtual, physical: snapshot.stages.packaging.physical },
  ];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Virtual vs Physical Performance</CardTitle>
            <p className="text-sm text-slate-500">Stage-by-stage completion comparison</p>
          </div>
          <LiveBadge />
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="stage"
              stroke="#64748b"
              style={{ fontSize: '12px' }}
              tick={{ fill: '#64748b' }}
            />
            <YAxis
              domain={[70, 100]}
              stroke="#64748b"
              style={{ fontSize: '12px' }}
              tick={{ fill: '#64748b' }}
              tickFormatter={v => `${v}%`}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />

            <Bar
              dataKey="virtual"
              name="Virtual Line"
              fill="#3b82f6"
              radius={[4, 4, 0, 0]}
              isAnimationActive
              animationDuration={800}
              animationEasing="ease-in-out"
            />
            <Bar
              dataKey="physical"
              name="Physical Line"
              fill="#64748b"
              radius={[4, 4, 0, 0]}
              isAnimationActive
              animationDuration={800}
              animationEasing="ease-in-out"
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

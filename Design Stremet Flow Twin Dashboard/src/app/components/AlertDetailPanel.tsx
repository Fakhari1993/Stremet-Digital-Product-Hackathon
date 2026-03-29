/**
 * AlertDetailPanel
 *
 * WeldingMismatchContent now reads welding data from SimulationContext
 * so its numbers stay in sync with the bar chart and KPI cards.
 *
 * Other panels (StorageDuplication, PackagingDelay) are self-contained
 * and not affected by the welding simulation.
 */
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import {
  X,
  AlertCircle,
  AlertTriangle,
  Info,
  TrendingDown,
  Clock,
  Wrench,
  ShieldCheck,
  ScanLine,
  CheckCircle2,
  Activity,
  RefreshCw,
  Eye,
  Layers,
  Timer,
  Cpu,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useSimulation } from '../context/SimulationContext';
import { LiveBadge } from './LiveNumber';
import { ReportIssueButton } from './ReportIssue';

export type AlertType = 'welding-mismatch' | 'storage-duplication' | 'packaging-delay';

interface AlertDetailPanelProps {
  isOpen: boolean;
  onClose: () => void;
  alertType: AlertType | null;
}

/* ── Shared helpers ──────────────────────────── */
function MetricRow({
  label,
  value,
  status,
}: {
  label: string;
  value: string;
  status?: 'good' | 'warning' | 'error' | 'neutral';
}) {
  const colorMap = {
    good:    'text-green-700 bg-green-50 border-green-200',
    warning: 'text-yellow-700 bg-yellow-50 border-yellow-200',
    error:   'text-red-700 bg-red-50 border-red-200',
    neutral: 'text-slate-700 bg-slate-50 border-slate-200',
  };
  return (
    <div className={`border rounded-lg px-4 py-3 flex items-center justify-between ${colorMap[status ?? 'neutral']}`}>
      <span className="text-sm font-medium">{label}</span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: any; children: React.ReactNode }) {
  return (
    <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
      <Icon size={15} className="text-slate-500" />
      {children}
    </h3>
  );
}

/* ── Welding Mismatch — now reads from SimulationContext ────── */
function WeldingMismatchContent({ onAcknowledge }: { onAcknowledge: () => void }) {
  const { snapshot } = useSimulation();
  const w = snapshot.welding;

  /* Severity label and color based on gap */
  const gapAbs = Math.abs(w.gapPct);
  const gapSeverity = gapAbs >= 9 ? 'Critical' : gapAbs >= 7 ? 'High' : gapAbs >= 5 ? 'Moderate' : 'Low';
  const gapColor    = gapAbs >= 9 ? 'text-red-800' : gapAbs >= 7 ? 'text-red-700' : gapAbs >= 5 ? 'text-yellow-700' : 'text-green-700';

  /* Description adapts to current gap */
  const overviewDesc =
    gapAbs >= 9
      ? `Physical welding throughput is critically <strong>${gapAbs}% below</strong> the virtual twin prediction. Severe temperature spike at station 3 (${w.temperature}°C). Immediate shutdown required.`
      : gapAbs >= 7
      ? `Physical welding throughput is <strong>${gapAbs}% below</strong> the virtual twin prediction. Temperature anomaly recorded at station 3 at 13:47. Immediate calibration required.`
      : gapAbs >= 5
      ? `Physical welding throughput is <strong>${gapAbs}% below</strong> the virtual twin prediction. Temperature above nominal (${w.temperature}°C). Station 3 under monitoring.`
      : `Physical welding throughput is within <strong>${gapAbs}% of</strong> the virtual twin prediction. System is recovering — continue monitoring station 3.`;

  /* Gap status badge */
  const gapStatus: 'error' | 'warning' | 'good' =
    gapAbs >= 7 ? 'error' : gapAbs >= 5 ? 'warning' : 'good';

  /* Machine status for station 3 adjusts with temperature */
  const station3Label =
    w.temperature >= 1870 ? '⚠ Critical Temperature Spike' :
    w.temperature >= 1820 ? '⚠ Temperature Spike' :
    w.temperature >= 1780 ? '⚠ Elevated Temperature' :
    'Monitoring – Recovering';
  const station3Status: 'error' | 'warning' =
    w.temperature >= 1820 ? 'error' : 'warning';

  return (
    <div className="space-y-6">

      {/* Overview Banner */}
      <div className="bg-red-50 border border-red-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="text-red-600 mt-0.5 shrink-0" size={20} />
          <div>
            <div className="flex items-center gap-2 mb-1">
              <p className={`text-sm font-semibold text-red-900`}>
                {gapSeverity} Stage Deviation Detected
              </p>
              <LiveBadge />
            </div>
            <p
              className="text-xs text-red-700"
              dangerouslySetInnerHTML={{ __html: overviewDesc }}
            />
          </div>
        </div>
      </div>

      {/* Deviation Overview — fully synced */}
      <div>
        <SectionTitle icon={Activity}>Deviation Overview</SectionTitle>
        <div className="space-y-2">
          <MetricRow
            label="Virtual Twin Throughput"
            value={`${w.virtualThroughput} units/hr`}
            status="good"
          />
          <MetricRow
            label="Physical Line Throughput"
            value={`${w.physicalThroughput} units/hr`}
            status="error"
          />
          <MetricRow
            label="Deviation Gap"
            value={`${w.gapPct}%`}
            status={gapStatus}
          />
          <MetricRow
            label="Affected Stage"
            value="Welding — Station 3"
            status="error"
          />
          <MetricRow
            label="Detected At"
            value="13:47 today"
            status="neutral"
          />
        </div>
      </div>

      {/* Machine Status */}
      <div>
        <SectionTitle icon={Cpu}>Machine Status</SectionTitle>
        <div className="space-y-2">
          <MetricRow label="Station 1" value="Operational" status="good" />
          <MetricRow label="Station 2" value="Operational" status="good" />
          <MetricRow label="Station 3" value={station3Label} status={station3Status} />
          <MetricRow label="Station 4" value="Operational" status="good" />
          <MetricRow label="Station 5" value="Standby" status="neutral" />
        </div>
      </div>

      {/* Root Cause Analysis — temperature updates with sim */}
      <div>
        <SectionTitle icon={ScanLine}>Root Cause Analysis</SectionTitle>
        <Card className="border-slate-200">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-start gap-2">
              <div className="w-2 h-2 rounded-full bg-red-500 mt-1.5 shrink-0" />
              <p className="text-xs text-slate-700">
                <strong>Primary:</strong> Temperature sensor on Station 3 reporting values{' '}
                {(w.temperature - 1650).toLocaleString()}°C above the virtual model baseline (
                {w.temperature.toLocaleString()}°C vs 1,650°C optimal).
              </p>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-2 h-2 rounded-full bg-yellow-500 mt-1.5 shrink-0" />
              <p className="text-xs text-slate-700">
                <strong>Contributing:</strong> Cooling fan RPM dropped 12% below normal at 13:32 — possible early indicator of thermal runaway.
              </p>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
              <p className="text-xs text-slate-700">
                <strong>Secondary:</strong> Machine calibration last performed 18 days ago — overdue by 3 days according to maintenance schedule.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Trend Chart — data from context snapshot */}
      <div>
        <SectionTitle icon={TrendingDown}>Virtual vs Physical Trend (Last 6h)</SectionTitle>
        <Card>
          <CardContent className="p-4">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={w.trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" stroke="#64748b" style={{ fontSize: '11px' }} />
                <YAxis domain={[75, 100]} stroke="#64748b" style={{ fontSize: '11px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    fontSize: '11px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line
                  type="monotone" dataKey="virtual" stroke="#3b82f6" strokeWidth={2}
                  name="Virtual" dot={{ r: 3 }}
                  isAnimationActive animationDuration={800} animationEasing="ease-in-out"
                />
                <Line
                  type="monotone" dataKey="physical" stroke="#ef4444" strokeWidth={2}
                  strokeDasharray="4 2" name="Physical" dot={{ r: 3 }}
                  isAnimationActive animationDuration={800} animationEasing="ease-in-out"
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Production Impact — synced numbers */}
      <div>
        <SectionTitle icon={Layers}>Production Impact</SectionTitle>
        <div className="space-y-2">
          <MetricRow
            label="Failed Units (today)"
            value={`${w.failedUnits} units`}
            status={w.failedUnits >= 8 ? 'error' : w.failedUnits >= 5 ? 'warning' : 'good'}
          />
          <MetricRow
            label="Output Loss vs Plan"
            value={`~${w.failedUnits * 9} units`}
            status="warning"
          />
          <MetricRow
            label="Downstream Assembly"
            value={w.failedUnits >= 8 ? 'Delayed 12 min' : w.failedUnits >= 5 ? 'Delayed 8 min' : 'Delayed 3 min'}
            status="warning"
          />
          <MetricRow
            label="Quality Score"
            value={`${w.qualityScore}% (↓${(95.1 - w.qualityScore).toFixed(1)}%)`}
            status={w.qualityScore >= 94 ? 'good' : w.qualityScore >= 92 ? 'warning' : 'error'}
          />
        </div>
      </div>

      {/* Recommended Action */}
      <Card className="border-blue-200 bg-blue-50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-blue-900 flex items-center gap-2">
            <Wrench size={14} />
            Recommended Actions
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {gapAbs >= 8 ? (
            <>
              <p className="text-xs text-blue-800">1. <strong>HALT Station 3 immediately</strong> — thermal runaway risk detected.</p>
              <p className="text-xs text-blue-800">2. <strong>Emergency cooling inspection</strong> — check fan RPM and coolant flow rate.</p>
              <p className="text-xs text-blue-800">3. <strong>Recalibrate temperature sensors</strong> on Station 3 using reference standard.</p>
              <p className="text-xs text-blue-800">4. <strong>Route all workload</strong> to Stations 1, 2 &amp; 4 until station 3 clears.</p>
            </>
          ) : gapAbs >= 5 ? (
            <>
              <p className="text-xs text-blue-800">1. <strong>Halt Station 3</strong> and route workload to Stations 1, 2 &amp; 4.</p>
              <p className="text-xs text-blue-800">2. <strong>Inspect cooling system</strong> — check fan RPM and coolant flow rate.</p>
              <p className="text-xs text-blue-800">3. <strong>Recalibrate temperature sensors</strong> on Station 3 using reference standard.</p>
              <p className="text-xs text-blue-800">4. <strong>Run diagnostics</strong> on all welding stations before resuming full output.</p>
            </>
          ) : (
            <>
              <p className="text-xs text-blue-800">1. <strong>Continue monitoring</strong> — gap is narrowing. Maintain current corrective measures.</p>
              <p className="text-xs text-blue-800">2. <strong>Keep Station 3 in supervised mode</strong> — verify temperature stability before full resumption.</p>
              <p className="text-xs text-blue-800">3. <strong>Schedule full calibration</strong> at end of shift to prevent recurrence.</p>
              <p className="text-xs text-blue-800">4. <strong>Update virtual model parameters</strong> with latest physical sensor readings.</p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="space-y-3 pb-2">
        <ReportIssueButton
          context={`Welding – Station 3`}
          defaultIssueType="Machine"
          variant="default"
          className="w-full justify-center"
        />
        <div className="flex gap-3">
          <button
            onClick={onAcknowledge}
            className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium py-2.5 rounded-lg transition-colors"
          >
            <CheckCircle2 size={16} />
            Acknowledge Alert
          </button>
          <button className="flex-1 flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium py-2.5 rounded-lg transition-colors">
            <Wrench size={16} />
            Create Work Order
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Storage Duplication ───────────────────── */
function StorageDuplicationContent({ onAcknowledge }: { onAcknowledge: () => void }) {
  const scanHistory = [
    { time: '08:00', duplicates: 0, scanned: 820 },
    { time: '09:00', duplicates: 0, scanned: 834 },
    { time: '10:00', duplicates: 1, scanned: 839 },
    { time: '11:00', duplicates: 2, scanned: 844 },
    { time: '12:00', duplicates: 2, scanned: 845 },
    { time: '14:00', duplicates: 2, scanned: 847 },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="text-yellow-600 mt-0.5 shrink-0" size={20} />
          <div>
            <p className="text-sm font-semibold text-yellow-900 mb-1">Potential Duplicate Items in Zone B</p>
            <p className="text-xs text-yellow-700">
              Computer vision system flagged <strong>2 possible duplicate counts</strong> in storage Zone B.
              Confidence of true duplication is 74%. Recalibration has been scheduled.
            </p>
          </div>
        </div>
      </div>

      <div>
        <SectionTitle icon={Activity}>Detection Overview</SectionTitle>
        <div className="space-y-2">
          <MetricRow label="Affected Zone" value="Zone B" status="warning" />
          <MetricRow label="Duplicate Items Detected" value="2 items" status="warning" />
          <MetricRow label="Detection Confidence" value="74%" status="warning" />
          <MetricRow label="Total Items Scanned" value="847" status="neutral" />
          <MetricRow label="Detection Algorithm" value="YOLOv8 + Depth Map" status="neutral" />
        </div>
      </div>

      <div>
        <SectionTitle icon={Eye}>Computer Vision Event Log</SectionTitle>
        <Card>
          <CardContent className="p-4 space-y-3">
            {[
              { time: '11:23', msg: 'Object ID #CV-2841 re-detected 0.4s after previous scan — possible stationary duplicate.', type: 'warning' },
              { time: '11:24', msg: 'Depth map analysis inconclusive for shelf row B-07. Flagged for re-scan.', type: 'warning' },
              { time: '11:25', msg: 'Auto-correction applied: Temporary duplicate count suppressed pending manual review.', type: 'info' },
              { time: '12:00', msg: 'Scheduled re-scan queued for 15:00. Zone B camera recalibration pending.', type: 'info' },
            ].map((log, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className={`text-xs font-mono px-1.5 py-0.5 rounded shrink-0 ${log.type === 'warning' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'}`}>
                  {log.time}
                </span>
                <p className="text-xs text-slate-700">{log.msg}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div>
        <SectionTitle icon={ScanLine}>Recent Scan History</SectionTitle>
        <Card>
          <CardContent className="p-4">
            <ResponsiveContainer width="100%" height={190}>
              <LineChart data={scanHistory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" stroke="#64748b" style={{ fontSize: '11px' }} />
                <YAxis yAxisId="left" stroke="#64748b" style={{ fontSize: '11px' }} />
                <YAxis yAxisId="right" orientation="right" stroke="#eab308" style={{ fontSize: '11px' }} />
                <Tooltip contentStyle={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line yAxisId="left" type="monotone" dataKey="scanned" stroke="#3b82f6" strokeWidth={2} name="Items Scanned" dot={{ r: 3 }} />
                <Line yAxisId="right" type="monotone" dataKey="duplicates" stroke="#eab308" strokeWidth={2} name="Duplicates" dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div>
        <SectionTitle icon={Timer}>Scheduled Recalibration</SectionTitle>
        <div className="space-y-2">
          <MetricRow label="Re-scan Time" value="Today at 15:00" status="neutral" />
          <MetricRow label="Camera Recalibration" value="Today at 15:30" status="neutral" />
          <MetricRow label="Expected Clear Time" value="~16:00" status="good" />
          <MetricRow label="Assigned Technician" value="Tech Unit 04" status="neutral" />
        </div>
      </div>

      <Card className="border-blue-200 bg-blue-50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-blue-900 flex items-center gap-2"><Wrench size={14} />Recommended Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-xs text-blue-800">1. <strong>Do not remove</strong> flagged items until manual verification is complete.</p>
          <p className="text-xs text-blue-800">2. <strong>Re-scan Zone B</strong> shelf rows B-07 and B-08 using handheld scanner at 15:00.</p>
          <p className="text-xs text-blue-800">3. <strong>Recalibrate Zone B cameras</strong> — check lens focus and IR depth sensor alignment.</p>
          <p className="text-xs text-blue-800">4. <strong>Update inventory manifest</strong> after physical verification is complete.</p>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-xs text-slate-400"><Clock size={13} /><span>Alert generated: Today at 11:25 — Next action: 15:00 today</span></div>

      <div className="flex gap-3 pb-2">
        <button onClick={onAcknowledge} className="flex-1 flex items-center justify-center gap-2 bg-yellow-600 hover:bg-yellow-700 text-white text-sm font-medium py-2.5 rounded-lg transition-colors">
          <CheckCircle2 size={16} />Acknowledge
        </button>
        <button className="flex-1 flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium py-2.5 rounded-lg transition-colors">
          <RefreshCw size={16} />Trigger Re-scan Now
        </button>
      </div>
    </div>
  );
}

/* ── Packaging Queue Delay ─────────────────── */
function PackagingDelayContent({ onAcknowledge }: { onAcknowledge: () => void }) {
  const throughputData = [
    { time: '09:00', actual: 82, target: 80 },
    { time: '10:00', actual: 84, target: 80 },
    { time: '11:00', actual: 86, target: 80 },
    { time: '12:00', actual: 85, target: 80 },
    { time: '13:00', actual: 78, target: 80 },
    { time: '14:00', actual: 80, target: 80 },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <Info className="text-blue-600 mt-0.5 shrink-0" size={20} />
          <div>
            <p className="text-sm font-semibold text-blue-900 mb-1">Packaging Queue Experiencing Minor Delay</p>
            <p className="text-xs text-blue-700">
              A <strong>3-minute delay</strong> in the packaging queue has been detected, caused by a reduced
              flow from the upstream assembly stage. The system is auto-adjusting throughput buffers.
            </p>
          </div>
        </div>
      </div>

      <div>
        <SectionTitle icon={Activity}>Delay Overview</SectionTitle>
        <div className="space-y-2">
          <MetricRow label="Affected Stage" value="Packaging" status="warning" />
          <MetricRow label="Delay Duration" value="~3 minutes" status="warning" />
          <MetricRow label="Queue Length (current)" value="42 units" status="warning" />
          <MetricRow label="Queue Length (normal)" value="18–22 units" status="neutral" />
          <MetricRow label="Root Cause" value="Upstream Assembly Slowdown" status="neutral" />
        </div>
      </div>

      <div>
        <SectionTitle icon={TrendingDown}>Throughput vs. Target (Last 6h)</SectionTitle>
        <Card>
          <CardContent className="p-4">
            <ResponsiveContainer width="100%" height={190}>
              <LineChart data={throughputData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" stroke="#64748b" style={{ fontSize: '11px' }} />
                <YAxis domain={[70, 95]} stroke="#64748b" style={{ fontSize: '11px' }} />
                <Tooltip contentStyle={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '11px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="actual" stroke="#3b82f6" strokeWidth={2} name="Actual (units/hr)" dot={{ r: 3 }} />
                <Line type="monotone" dataKey="target" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 3" name="Target" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div>
        <SectionTitle icon={ShieldCheck}>Auto-Adjust System Status</SectionTitle>
        <div className="space-y-2">
          <MetricRow label="Auto-Adjust Mode" value="Active" status="good" />
          <MetricRow label="Buffer Utilization" value="62% (↑ from 34%)" status="warning" />
          <MetricRow label="Current Throughput" value="80 units/hr" status="warning" />
          <MetricRow label="Normal Throughput" value="88 units/hr" status="neutral" />
          <MetricRow label="Shipment Readiness" value="92%" status="good" />
        </div>
      </div>

      <div>
        <SectionTitle icon={Timer}>Expected Resolution</SectionTitle>
        <div className="space-y-2">
          <MetricRow label="Estimated Clear Time" value="~14:18 today" status="good" />
          <MetricRow label="Normal Flow Resumption" value="When assembly recovers" status="neutral" />
          <MetricRow label="Downstream Impact" value="Minimal — within SLA" status="good" />
        </div>
      </div>

      <Card className="border-blue-200 bg-blue-50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-blue-900 flex items-center gap-2"><Wrench size={14} />Recommended Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-xs text-blue-800">1. <strong>No immediate action required</strong> — system is self-correcting via buffer management.</p>
          <p className="text-xs text-blue-800">2. <strong>Monitor queue length</strong>: If queue exceeds 60 units, consider manual load rebalancing.</p>
          <p className="text-xs text-blue-800">3. <strong>Prioritize upstream fix</strong>: Resolving the welding stage mismatch will restore assembly flow and clear this delay.</p>
          <p className="text-xs text-blue-800">4. <strong>Pre-stage outbound pallets</strong> to reduce post-clearance latency.</p>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-xs text-slate-400"><Clock size={13} /><span>Alert generated: Today at 13:55 — Expected resolution: ~14:18</span></div>

      <div className="flex gap-3 pb-2">
        <button onClick={onAcknowledge} className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2.5 rounded-lg transition-colors">
          <CheckCircle2 size={16} />Acknowledge
        </button>
        <button className="flex-1 flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium py-2.5 rounded-lg transition-colors">
          <RefreshCw size={16} />Rebalance Load
        </button>
      </div>
    </div>
  );
}

/* ── Config ──────────────────────────────────── */
const alertConfig: Record<AlertType, {
  title: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  severityColor: string;
  headerBg: string;
  icon: any;
  iconColor: string;
  badgeBg: string;
  badgeText: string;
}> = {
  'welding-mismatch': {
    title: 'Welding Stage Mismatch Detected',
    severity: 'HIGH',
    severityColor: 'text-red-700',
    headerBg: 'border-b border-red-100 bg-red-50',
    icon: AlertCircle,
    iconColor: 'text-red-600',
    badgeBg: 'bg-red-100 text-red-700 border-red-200',
    badgeText: 'HIGH SEVERITY',
  },
  'storage-duplication': {
    title: 'Storage Duplication Risk',
    severity: 'MEDIUM',
    severityColor: 'text-yellow-700',
    headerBg: 'border-b border-yellow-100 bg-yellow-50',
    icon: AlertTriangle,
    iconColor: 'text-yellow-600',
    badgeBg: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    badgeText: 'MEDIUM SEVERITY',
  },
  'packaging-delay': {
    title: 'Packaging Queue Delay',
    severity: 'LOW',
    severityColor: 'text-blue-700',
    headerBg: 'border-b border-blue-100 bg-blue-50',
    icon: Info,
    iconColor: 'text-blue-600',
    badgeBg: 'bg-blue-100 text-blue-700 border-blue-200',
    badgeText: 'LOW SEVERITY',
  },
};

/* ── Main component ──────────────────────────── */
export function AlertDetailPanel({ isOpen, onClose, alertType }: AlertDetailPanelProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const { snapshot } = useSimulation();

  if (!alertType) return null;

  const config = alertConfig[alertType];
  const Icon   = config.icon;

  /* Welding severity badge adapts to current gap */
  const wGap     = Math.abs(snapshot.welding.gapPct);
  const liveTitle =
    alertType === 'welding-mismatch' && wGap >= 9
      ? 'Welding Stage — CRITICAL Mismatch'
      : alertType === 'welding-mismatch' && wGap <= 4
      ? 'Welding Stage Mismatch (Recovering)'
      : config.title;

  const liveBadge =
    alertType === 'welding-mismatch' && wGap >= 9
      ? 'CRITICAL SEVERITY'
      : alertType === 'welding-mismatch' && wGap <= 4
      ? 'LOW SEVERITY'
      : config.badgeText;

  const handleAcknowledge = () => {
    setAcknowledged(true);
    setTimeout(() => { setAcknowledged(false); onClose(); }, 1200);
  };

  const renderContent = () => {
    switch (alertType) {
      case 'welding-mismatch':     return <WeldingMismatchContent onAcknowledge={handleAcknowledge} />;
      case 'storage-duplication':  return <StorageDuplicationContent onAcknowledge={handleAcknowledge} />;
      case 'packaging-delay':      return <PackagingDelayContent onAcknowledge={handleAcknowledge} />;
    }
  };

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/25 z-40 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      <div
        className={`fixed right-0 top-0 h-full w-[500px] bg-white shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        {/* Header */}
        <div className={`sticky top-0 ${config.headerBg} px-6 py-4 z-10`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${acknowledged ? 'bg-green-100' : 'bg-white/70'} transition-colors`}>
                {acknowledged
                  ? <CheckCircle2 className="text-green-600" size={22} />
                  : <Icon className={config.iconColor} size={22} />}
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-0.5">System Alert</p>
                <h2 className={`text-base font-semibold ${config.severityColor} leading-snug`}>
                  {acknowledged ? 'Alert Acknowledged ✓' : liveTitle}
                </h2>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`text-xs font-semibold border px-2 py-1 rounded-full ${config.badgeBg}`}>
                {liveBadge}
              </span>
              <button onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-lg transition-colors" aria-label="Close panel">
                <X className="text-slate-500" size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {renderContent()}
        </div>
      </div>
    </>
  );
}
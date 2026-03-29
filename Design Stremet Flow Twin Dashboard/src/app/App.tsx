import { ReportIssueButton } from './components/ReportIssue';
import { Header } from './components/Header';
import { KPICard } from './components/KPICard';
import { StorageCard } from './components/StorageCard';
import { ProductionLineCard } from './components/ProductionLineCard';
import { AlertItem } from './components/AlertItem';
import { DetailPanel } from './components/DetailPanel';
import { MetricDetailPanel } from './components/MetricDetailPanel';
import { AlertDetailPanel, AlertType } from './components/AlertDetailPanel';
import { LiveBarChart } from './components/LiveBarChart';
import { LiveLineChart } from './components/LiveLineChart';
import { MaterialPriceAnalysis } from './components/MaterialPriceAnalysis';
import { Card, CardContent } from './components/ui/card';
import { Toaster } from './components/ui/sonner';
import { useState } from 'react';
import { SimulationProvider, useSimulation } from './context/SimulationContext';
import {
  Database,
  Gauge,
  Package,
  Activity,
  Camera,
  Scale,
} from 'lucide-react';

/* ── Shared types ── */
interface Stage {
  name: string;
  completion: number;
  status: 'completed' | 'in-progress' | 'pending' | 'error';
}

interface StageDetail {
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

/* ══ Inner app — consumes SimulationContext ══ */
function DashboardApp() {
  const { snapshot } = useSimulation();
  const { kpi, welding, stages } = snapshot;

  // State for detail panel
  const [selectedStageDetail, setSelectedStageDetail] = useState<StageDetail | null>(null);
  const [isDetailPanelOpen, setDetailPanelOpen] = useState(false);
  // Track which stage + line type is open so we can pass liveCompletion from context
  const [openStageName,     setOpenStageName]     = useState<string | null>(null);
  const [openStageLineType, setOpenStageLineType] = useState<'virtual' | 'physical'>('physical');

  // State for metric detail panel
  const [selectedMetricDetail, setSelectedMetricDetail] = useState<any>(null);
  const [isMetricPanelOpen, setMetricPanelOpen] = useState(false);

  // State for alert detail panel
  const [selectedAlert, setSelectedAlert] = useState<AlertType | null>(null);
  const [isAlertPanelOpen, setAlertPanelOpen] = useState(false);

  // Stage details data
  const stageDetailsMap: Record<string, StageDetail> = {
    'Cutting': {
      name: 'Cutting',
      completion: 92,
      status: 'completed',
      throughput: '85 units/hr',
      cycleTime: '42 sec',
      machineCondition: 'Optimal - All blades sharp',
      inputCount: '2,847 sheets',
      outputCount: '2,821 pieces',
      errorLog: '',
      lastSync: '2 minutes ago',
      chartData: [
        { time: '09:00', value: 88 },
        { time: '10:00', value: 90 },
        { time: '11:00', value: 89 },
        { time: '12:00', value: 91 },
        { time: '13:00', value: 93 },
        { time: '14:00', value: 92 },
      ],
      suggestedAction: 'Continue monitoring blade wear. Schedule maintenance in 48 hours.',
      uniqueMetrics: [
        { label: 'Blade Condition', value: '98% Sharp', status: 'good' },
        { label: 'Material Input Queue', value: '247 sheets', status: 'good' },
        { label: 'Cut Precision', value: '±0.02mm', status: 'good' },
        { label: 'Processed Units Today', value: '2,821', status: 'good' },
      ],
    },
    'Bending': {
      name: 'Bending',
      completion: 90,
      status: 'completed',
      throughput: '78 units/hr',
      cycleTime: '46 sec',
      machineCondition: 'Good - Pressure within range',
      inputCount: '2,821 pieces',
      outputCount: '2,745 bent',
      errorLog: 'Minor pressure fluctuation detected at 11:23 AM - auto-corrected.',
      lastSync: '1 minute ago',
      chartData: [
        { time: '09:00', value: 85 },
        { time: '10:00', value: 87 },
        { time: '11:00', value: 84 },
        { time: '12:00', value: 89 },
        { time: '13:00', value: 91 },
        { time: '14:00', value: 90 },
      ],
      suggestedAction: 'Monitor hydraulic pressure. Consider recalibration if fluctuations continue.',
      uniqueMetrics: [
        { label: 'Bend Accuracy', value: '99.2%', status: 'good' },
        { label: 'Hydraulic Pressure', value: '142 PSI', status: 'warning' },
        { label: 'Queue Count', value: '76 pieces', status: 'good' },
        { label: 'Angle Deviation', value: '±0.3°', status: 'good' },
      ],
    },
    'Welding': {
      name: 'Welding',
      completion: 85,
      status: 'error',
      throughput: '65 units/hr',
      cycleTime: '55 sec',
      machineCondition: 'Warning - Temperature spike detected',
      inputCount: '2,745 bent',
      outputCount: '2,534 welded',
      errorLog: 'URGENT: Welding temperature exceeded threshold at 13:47. 7 units failed quality check. Station 3 requires immediate inspection.',
      lastSync: '30 seconds ago',
      chartData: [
        { time: '09:00', value: 90 },
        { time: '10:00', value: 89 },
        { time: '11:00', value: 88 },
        { time: '12:00', value: 86 },
        { time: '13:00', value: 82 },
        { time: '14:00', value: 85 },
      ],
      suggestedAction: 'IMMEDIATE ACTION REQUIRED: Inspect welding station 3. Review temperature controls and cooling system. Halt station if issues persist.',
      uniqueMetrics: [
        { label: 'Weld Temperature', value: '1,847°C', status: 'error' },
        { label: 'Weld Quality Score', value: '92.1%', status: 'warning' },
        { label: 'Failed Units', value: '7 today', status: 'error' },
        { label: 'Active Stations', value: '4 of 5', status: 'warning' },
      ],
    },
    'Assembly': {
      name: 'Assembly',
      completion: 80,
      status: 'in-progress',
      throughput: '58 units/hr',
      cycleTime: '62 sec',
      machineCondition: 'Good - All robotic arms operational',
      inputCount: '2,534 welded',
      outputCount: '2,145 assembled',
      errorLog: 'Minor delay due to welding stage bottleneck. Adjusting work pace.',
      lastSync: '1 minute ago',
      chartData: [
        { time: '09:00', value: 75 },
        { time: '10:00', value: 77 },
        { time: '11:00', value: 79 },
        { time: '12:00', value: 78 },
        { time: '13:00', value: 81 },
        { time: '14:00', value: 80 },
      ],
      suggestedAction: 'Maintain current pace. Monitor welding stage recovery. Consider temporary buffer stock allocation.',
      uniqueMetrics: [
        { label: 'Assembly Speed', value: '58 units/hr', status: 'good' },
        { label: 'Active Work Units', value: '12', status: 'good' },
        { label: 'Robot Coordination', value: '97.8%', status: 'good' },
        { label: 'Worker-System Sync', value: '94.2%', status: 'good' },
      ],
    },
    'Packaging': {
      name: 'Packaging',
      completion: 88,
      status: 'in-progress',
      throughput: '72 units/hr',
      cycleTime: '50 sec',
      machineCondition: 'Excellent - All systems green',
      inputCount: '2,145 assembled',
      outputCount: '1,987 packaged',
      errorLog: 'Queue delay of 3 minutes due to upstream assembly. System auto-adjusting buffer.',
      lastSync: '45 seconds ago',
      chartData: [
        { time: '09:00', value: 82 },
        { time: '10:00', value: 84 },
        { time: '11:00', value: 86 },
        { time: '12:00', value: 85 },
        { time: '13:00', value: 87 },
        { time: '14:00', value: 88 },
      ],
      suggestedAction: 'Packaging rate is optimal. Continue monitoring assembly queue. Prepare for increased output when upstream recovers.',
      uniqueMetrics: [
        { label: 'Packaged Units', value: '1,987', status: 'good' },
        { label: 'Queue Delay', value: '3 min', status: 'warning' },
        { label: 'Shipment Readiness', value: '92%', status: 'good' },
        { label: 'Buffer Capacity', value: '158 units', status: 'good' },
      ],
    },
  };

  // Virtual Production Line Stage Details
  const virtualStageDetailsMap: Record<string, StageDetail> = {
    'Cutting': {
      name: 'Cutting (Virtual)',
      completion: 95,
      status: 'completed',
      throughput: '90 units/hr (simulated)',
      cycleTime: '40 sec',
      machineCondition: 'Digital Model - Optimal parameters',
      inputCount: '3,000 sheets (sim)',
      outputCount: '2,950 pieces (sim)',
      errorLog: '',
      lastSync: '10 seconds ago',
      chartData: [
        { time: '09:00', value: 92 },
        { time: '10:00', value: 94 },
        { time: '11:00', value: 93 },
        { time: '12:00', value: 95 },
        { time: '13:00', value: 96 },
        { time: '14:00', value: 95 },
      ],
      suggestedAction: 'Virtual simulation shows optimal performance. Physical line is 3% below this benchmark.',
      uniqueMetrics: [
        { label: 'Simulated Blade Life', value: '100%', status: 'good' },
        { label: 'Predicted Material Waste', value: '1.7%', status: 'good' },
        { label: 'Model Accuracy', value: '97.3%', status: 'good' },
        { label: 'Optimization Score', value: '94/100', status: 'good' },
      ],
      lineType: 'virtual',
    },
    'Bending': {
      name: 'Bending (Virtual)',
      completion: 88,
      status: 'in-progress',
      throughput: '82 units/hr (simulated)',
      cycleTime: '44 sec',
      machineCondition: 'Digital Model - Within parameters',
      inputCount: '2,950 pieces (sim)',
      outputCount: '2,870 bent (sim)',
      errorLog: '',
      lastSync: '8 seconds ago',
      chartData: [
        { time: '09:00', value: 85 },
        { time: '10:00', value: 87 },
        { time: '11:00', value: 86 },
        { time: '12:00', value: 88 },
        { time: '13:00', value: 89 },
        { time: '14:00', value: 88 },
      ],
      suggestedAction: 'Virtual model predicts 2% improvement possible with pressure adjustment. Physical line performing slightly better.',
      uniqueMetrics: [
        { label: 'Simulated Bend Accuracy', value: '99.8%', status: 'good' },
        { label: 'Model Pressure Setting', value: '145 PSI', status: 'good' },
        { label: 'Predicted Queue Time', value: '2.1 min', status: 'good' },
        { label: 'Twin Sync Rate', value: '98.4%', status: 'good' },
      ],
      lineType: 'virtual',
    },
    'Welding': {
      name: 'Welding (Virtual)',
      completion: 92,
      status: 'completed',
      throughput: '75 units/hr (simulated)',
      cycleTime: '48 sec',
      machineCondition: 'Digital Model - All parameters nominal',
      inputCount: '2,870 bent (sim)',
      outputCount: '2,795 welded (sim)',
      errorLog: '',
      lastSync: '12 seconds ago',
      chartData: [
        { time: '09:00', value: 90 },
        { time: '10:00', value: 91 },
        { time: '11:00', value: 92 },
        { time: '12:00', value: 91 },
        { time: '13:00', value: 93 },
        { time: '14:00', value: 92 },
      ],
      suggestedAction: 'ALERT: Physical line 7% below virtual prediction. Temperature anomaly detected in physical system. Investigate physical welding station 3.',
      uniqueMetrics: [
        { label: 'Optimal Temperature', value: '1,650°C', status: 'good' },
        { label: 'Predicted Quality', value: '99.1%', status: 'good' },
        { label: 'Model vs Reality Gap', value: '7%', status: 'error' },
        { label: 'Simulation Confidence', value: '96.2%', status: 'good' },
      ],
      lineType: 'virtual',
    },
    'Assembly': {
      name: 'Assembly (Virtual)',
      completion: 78,
      status: 'in-progress',
      throughput: '62 units/hr (simulated)',
      cycleTime: '58 sec',
      machineCondition: 'Digital Model - Coordinated',
      inputCount: '2,795 welded (sim)',
      outputCount: '2,345 assembled (sim)',
      errorLog: '',
      lastSync: '5 seconds ago',
      chartData: [
        { time: '09:00', value: 74 },
        { time: '10:00', value: 76 },
        { time: '11:00', value: 77 },
        { time: '12:00', value: 76 },
        { time: '13:00', value: 79 },
        { time: '14:00', value: 78 },
      ],
      suggestedAction: 'Virtual model shows potential 4% efficiency gain with resource reallocation. Physical line performing 2% better than predicted.',
      uniqueMetrics: [
        { label: 'Predicted Assembly Rate', value: '62 units/hr', status: 'good' },
        { label: 'Simulated Coordination', value: '98.5%', status: 'good' },
        { label: 'Model Efficiency', value: '94.7%', status: 'good' },
        { label: 'Deviation from Physical', value: '+2%', status: 'good' },
      ],
      lineType: 'virtual',
    },
    'Packaging': {
      name: 'Packaging (Virtual)',
      completion: 85,
      status: 'in-progress',
      throughput: '70 units/hr (simulated)',
      cycleTime: '51 sec',
      machineCondition: 'Digital Model - All systems optimal',
      inputCount: '2,345 assembled (sim)',
      outputCount: '2,050 packaged (sim)',
      errorLog: '',
      lastSync: '6 seconds ago',
      chartData: [
        { time: '09:00', value: 81 },
        { time: '10:00', value: 83 },
        { time: '11:00', value: 84 },
        { time: '12:00', value: 83 },
        { time: '13:00', value: 86 },
        { time: '14:00', value: 85 },
      ],
      suggestedAction: 'Virtual model predicts 3% improvement in packaging rate. Physical line exceeding simulation by 3% - excellent performance.',
      uniqueMetrics: [
        { label: 'Predicted Output', value: '2,050', status: 'good' },
        { label: 'Model Queue Time', value: '2.5 min', status: 'good' },
        { label: 'Simulated Readiness', value: '90%', status: 'good' },
        { label: 'Physical Outperformance', value: '+3%', status: 'good' },
      ],
      lineType: 'virtual',
    },
  };

  // Cloud Sync Trend Data
  const syncData = [
    {
      time: '09:00',
      data: 98,
      cloud: 97,
      information: 99,
      operation: 96,
    },
    {
      time: '10:00',
      data: 97,
      cloud: 98,
      information: 97,
      operation: 98,
    },
    {
      time: '11:00',
      data: 99,
      cloud: 99,
      information: 98,
      operation: 97,
    },
    {
      time: '12:00',
      data: 96,
      cloud: 97,
      information: 96,
      operation: 95,
    },
    {
      time: '13:00',
      data: 98,
      cloud: 98,
      information: 99,
      operation: 98,
    },
    {
      time: '14:00',
      data: 99,
      cloud: 99,
      information: 98,
      operation: 99,
    },
  ];

  // Virtual Production Line Stages — derived from SimulationContext so cards always match context
  const virtualStages: Stage[] = [
    { name: 'Cutting',   completion: stages.cutting.virtual,   status: 'completed' },
    { name: 'Bending',   completion: stages.bending.virtual,   status: 'in-progress' },
    { name: 'Welding',   completion: stages.welding.virtual,   status: 'completed' },
    { name: 'Assembly',  completion: stages.assembly.virtual,  status: 'in-progress' },
    { name: 'Packaging', completion: stages.packaging.virtual, status: 'in-progress' },
  ];

  // Physical Production Line Stages — derived from SimulationContext
  const physicalStages: Stage[] = [
    { name: 'Cutting',   completion: stages.cutting.physical,   status: 'completed' },
    { name: 'Bending',   completion: stages.bending.physical,   status: 'completed' },
    { name: 'Welding',   completion: stages.welding.physical,   status: stages.welding.physical <= 84 ? 'error' : 'in-progress' },
    { name: 'Assembly',  completion: stages.assembly.physical,  status: 'in-progress' },
    { name: 'Packaging', completion: stages.packaging.physical, status: 'in-progress' },
  ];

  // KPI and Storage Metric Details
  const metricDetailsMap: Record<string, any> = {
    'Storage Accuracy': {
      title: 'Storage Accuracy',
      status: 'Excellent',
      statusVariant: 'default',
      mainValue: '98.5%',
      explanation: 'Current storage detection accuracy is 2.3% above last week, indicating excellent system performance.',
      metrics: [
        { label: 'Last Week', value: '96.2%', status: 'good' },
        { label: 'Detected Mismatches', value: '12', status: 'good' },
        { label: 'Duplicate Storage Risk', value: 'Low', status: 'good' },
        { label: 'Total Scans Today', value: '8,427', status: 'good' },
        { label: 'Error Rate', value: '0.15%', status: 'good' },
        { label: 'System Confidence', value: '99.2%', status: 'good' },
      ],
      chartData: [
        { time: 'Mon', value: 96.2 },
        { time: 'Tue', value: 97.1 },
        { time: 'Wed', value: 97.8 },
        { time: 'Thu', value: 98.2 },
        { time: 'Fri', value: 98.5 },
        { time: 'Sat', value: 98.5 },
      ],
      alert: 'Minor duplicate detection in Zone B. Recalibration scheduled for 15:00 today.',
      recommendation: 'Continue monitoring. Schedule routine maintenance check on computer vision cameras in Zone B to prevent future duplication risks.',
      lastUpdated: '2 minutes ago',
    },
    'Line Efficiency': {
      title: 'Line Efficiency',
      status: 'Needs Attention',
      statusVariant: 'secondary',
      mainValue: '87.2%',
      explanation: 'Overall line efficiency dropped 1.1% from yesterday due to welding stage bottleneck.',
      metrics: [
        { label: 'Yesterday', value: '88.3%', status: 'good' },
        { label: 'Bottleneck Stage', value: 'Welding', status: 'error' },
        { label: 'Cycle Time', value: '58 sec avg', status: 'warning' },
        { label: 'Utilization Rate', value: '91.4%', status: 'good' },
        { label: 'Target Efficiency', value: '90%', status: 'warning' },
        { label: 'Weekly Average', value: '89.7%', status: 'good' },
      ],
      chartData: [
        { time: 'Mon', value: 90.1 },
        { time: 'Tue', value: 89.8 },
        { time: 'Wed', value: 91.2 },
        { time: 'Thu', value: 88.3 },
        { time: 'Fri', value: 87.2 },
        { time: 'Sat', value: 87.2 },
      ],
      alert: 'Welding stage causing 7% performance gap vs. virtual model. Temperature issues detected.',
      recommendation: 'PRIORITY ACTION: Inspect welding station 3 immediately. Review temperature controls. Implement temporary workflow adjustments to maintain throughput.',
      lastUpdated: '1 minute ago',
    },
    'Packaging Throughput': {
      title: 'Packaging Throughput',
      status: 'On Target',
      statusVariant: 'default',
      mainValue: '142 units/hr',
      explanation: 'Packaging throughput is meeting production targets with consistent performance.',
      metrics: [
        { label: 'Target Rate', value: '140 units/hr', status: 'good' },
        { label: 'Queue Time', value: '3.2 min', status: 'good' },
        { label: 'Completed Today', value: '1,987 pkgs', status: 'good' },
        { label: 'Hourly Average', value: '142 units/hr', status: 'good' },
        { label: 'Shipment Readiness', value: '92%', status: 'good' },
        { label: 'Buffer Capacity', value: '158 units', status: 'good' },
      ],
      chartData: [
        { time: '09:00', value: 138 },
        { time: '10:00', value: 140 },
        { time: '11:00', value: 143 },
        { time: '12:00', value: 141 },
        { time: '13:00', value: 144 },
        { time: '14:00', value: 142 },
      ],
      alert: undefined,
      recommendation: 'Packaging performance is optimal. Maintain current pace. Prepare buffer for anticipated increase when upstream welding issues are resolved.',
      lastUpdated: '45 seconds ago',
    },
    'Twin Sync Health': {
      title: 'Twin Sync Health',
      status: 'Optimal',
      statusVariant: 'default',
      mainValue: '99.1%',
      explanation: 'Digital twin synchronization is performing optimally with excellent cloud connectivity.',
      metrics: [
        { label: 'Cloud Connection', value: '99.8%', status: 'good' },
        { label: 'Data Latency', value: '12ms', status: 'good' },
        { label: 'Last Full Sync', value: '30 sec ago', status: 'good' },
        { label: 'Virtual-Physical Gap', value: '4.2%', status: 'warning' },
        { label: 'Model Confidence', value: '97.8%', status: 'good' },
        { label: 'Sync Failures (24h)', value: '0', status: 'good' },
      ],
      chartData: [
        { time: '09:00', value: 98.8 },
        { time: '10:00', value: 99.0 },
        { time: '11:00', value: 99.2 },
        { time: '12:00', value: 98.9 },
        { time: '13:00', value: 99.3 },
        { time: '14:00', value: 99.1 },
      ],
      alert: undefined,
      recommendation: 'Twin sync is performing excellently. Continue regular monitoring. The 4.2% virtual-physical gap is within acceptable range but monitor welding stage discrepancy.',
      lastUpdated: '30 seconds ago',
    },
    'Computer Vision': {
      title: 'Computer Vision System',
      status: 'Active',
      statusVariant: 'default',
      mainValue: '847 units',
      explanation: 'AI-powered computer vision detecting and tracking 847 units in storage with 98.5% accuracy.',
      metrics: [
        { label: 'Detection Accuracy', value: '98.5%', status: 'good' },
        { label: 'Camera Health', value: '100%', status: 'good' },
        { label: 'Object Recognition', value: '99.7%', status: 'good' },
        { label: 'Duplicate Alerts', value: '2 today', status: 'warning' },
        { label: 'Scan Rate', value: '2.4/sec', status: 'good' },
        { label: 'Processing Speed', value: '48ms avg', status: 'good' },
      ],
      chartData: [
        { time: '09:00', value: 812 },
        { time: '10:00', value: 825 },
        { time: '11:00', value: 834 },
        { time: '12:00', value: 841 },
        { time: '13:00', value: 845 },
        { time: '14:00', value: 847 },
      ],
      alert: 'Potential duplicate counting detected in Zone B at 11:23 AM. Auto-correction applied.',
      recommendation: 'Schedule camera recalibration in Zone B at 15:00 to prevent future duplicate detection issues. Consider increasing scan frequency in high-traffic areas.',
      lastUpdated: '15 seconds ago',
    },
    'Smart Weighing': {
      title: 'Smart Weighing System',
      status: 'Calibrated',
      statusVariant: 'secondary',
      mainValue: '12.4 tons',
      explanation: 'Precision weighing system monitoring 12.4 tons of materials across all storage zones with active calibration.',
      metrics: [
        { label: 'Calibration Status', value: 'Active', status: 'good' },
        { label: 'Sensor Health', value: '100%', status: 'good' },
        { label: 'Weight Variance', value: '±0.08%', status: 'good' },
        { label: 'Overload Risk', value: 'None', status: 'good' },
        { label: 'Last Calibration', value: '2 hours ago', status: 'good' },
        { label: 'Measurement Count', value: '3,247', status: 'good' },
      ],
      chartData: [
        { time: '09:00', value: 11.2 },
        { time: '10:00', value: 11.6 },
        { time: '11:00', value: 11.9 },
        { time: '12:00', value: 12.1 },
        { time: '13:00', value: 12.3 },
        { time: '14:00', value: 12.4 },
      ],
      alert: undefined,
      recommendation: 'Weighing system performance is excellent. Continue automated calibration schedule. Next scheduled maintenance: March 30, 2026.',
      lastUpdated: '1 minute ago',
    },
  };

  // Map stage display-name → SimulationContext stages key
  const stageCtxKey: Record<string, keyof typeof stages> = {
    Cutting: 'cutting', Bending: 'bending', Welding: 'welding',
    Assembly: 'assembly', Packaging: 'packaging',
  };

  // Live completion for the currently-open DetailPanel — same snapshot value as the card
  const liveDetailCompletion: number | undefined =
    openStageName && stageCtxKey[openStageName]
      ? stages[stageCtxKey[openStageName]][openStageLineType]
      : undefined;

  // Handle stage click
  const handleStageClick = (stage: Stage) => {
    const detail = stageDetailsMap[stage.name];
    if (detail) {
      setSelectedStageDetail(detail);
      setOpenStageName(stage.name);
      setOpenStageLineType('physical');
      setDetailPanelOpen(true);
    }
  };

  // Handle virtual stage click
  const handleVirtualStageClick = (stage: Stage) => {
    const detail = virtualStageDetailsMap[stage.name];
    if (detail) {
      setSelectedStageDetail(detail);
      setOpenStageName(stage.name);
      setOpenStageLineType('virtual');
      setDetailPanelOpen(true);
    }
  };

  // Handle detail panel close
  const handleDetailClose = () => {
    setDetailPanelOpen(false);
    setOpenStageName(null);
  };

  // Handle metric card click
  const handleMetricClick = (metricName: string) => {
    const detail = metricDetailsMap[metricName];
    if (detail) {
      setSelectedMetricDetail(detail);
      setMetricPanelOpen(true);
    }
  };

  // Handle alert card click
  const handleAlertClick = (alertType: AlertType) => {
    setSelectedAlert(alertType);
    setAlertPanelOpen(true);
  };
  
  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      
      <main className="px-8 pb-8 max-w-[1600px] mx-auto">
        {/* KPI Cards Section */}
        <section className="grid grid-cols-4 gap-6 mb-6">
          <KPICard
            title="Storage Accuracy"
            value={`${kpi.storageAccuracy}%`}
            status={kpi.storageAccuracy >= 98.7 ? '↑ 2.5% from last week' : kpi.storageAccuracy >= 98.4 ? '↑ 2.3% from last week' : '↑ 2.1% from last week'}
            icon={Database}
            statusColor="text-green-600"
            onClick={() => handleMetricClick('Storage Accuracy')}
          />
          <KPICard
            title="Line Efficiency"
            value={`${kpi.lineEfficiency}%`}
            status={kpi.lineEfficiency >= 89 ? '↑ 0.8% from yesterday' : kpi.lineEfficiency >= 88 ? '↓ 0.3% from yesterday' : '↓ 1.1% from yesterday'}
            icon={Gauge}
            statusColor={kpi.lineEfficiency >= 88.5 ? 'text-green-600' : 'text-red-600'}
            onClick={() => handleMetricClick('Line Efficiency')}
          />
          <KPICard
            title="Packaging Throughput"
            value={`${kpi.packagingThroughput}/hr`}
            status={kpi.packagingThroughput >= 144 ? 'Above target' : kpi.packagingThroughput >= 140 ? 'On target' : 'Slightly below target'}
            icon={Package}
            statusColor={kpi.packagingThroughput >= 140 ? 'text-green-600' : 'text-yellow-600'}
            onClick={() => handleMetricClick('Packaging Throughput')}
          />
          <KPICard
            title="Twin Sync Health"
            value={`${kpi.twinSyncHealth}%`}
            status={kpi.twinSyncHealth >= 99.4 ? 'Excellent performance' : 'Optimal performance'}
            icon={Activity}
            statusColor="text-green-600"
            onClick={() => handleMetricClick('Twin Sync Health')}
          />
        </section>

        {/* Storage Intelligence Section */}
        <section className="mb-6">
          <h2 className="text-xl font-semibold text-slate-900 mb-4">Storage Intelligence</h2>
          <div className="grid grid-cols-2 gap-6">
            <StorageCard
              title="Computer Vision"
              icon={Camera}
              currentValue="847"
              maxValue="1000 units"
              progress={84.7}
              status="Active"
              statusVariant="default"
              description="Real-time detection of stored units using CV algorithms"
              onClick={() => handleMetricClick('Computer Vision')}
            />
            <StorageCard
              title="Smart Weighing"
              icon={Scale}
              currentValue="12.4t"
              maxValue="15.0t capacity"
              progress={82.6}
              status="Calibrated"
              statusVariant="secondary"
              description="Precision load monitoring with automatic calibration"
              onClick={() => handleMetricClick('Smart Weighing')}
            />
          </div>
        </section>

        {/* Production Lines Section */}
        <section className="mb-6">
          <h2 className="text-xl font-semibold text-slate-900 mb-4">Production Lines</h2>
          <div className="space-y-6">
            <ProductionLineCard
              title="Virtual Production Line"
              subtitle="Digital twin simulation environment - Click any stage for details"
              stages={virtualStages}
              type="virtual"
              onStageClick={handleVirtualStageClick}
            />
            <ProductionLineCard
              title="Physical Production Line"
              subtitle="Real-time factory floor operations - Click any stage for details"
              stages={physicalStages}
              type="physical"
              onStageClick={handleStageClick}
            />
          </div>
        </section>

        {/* Material Price Impact Analysis Section */}
        <MaterialPriceAnalysis />

        {/* Charts Section */}
        <section className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-slate-900">Performance Analytics</h2>
            <ReportIssueButton context="Analytics – Chart Data" defaultIssueType="Data" variant="compact" />
          </div>
          <div className="grid grid-cols-2 gap-6">
            <LiveBarChart />
            <LiveLineChart />
          </div>
        </section>

        {/* Alerts Section */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-slate-900">System Alerts &amp; Issues</h2>
            <ReportIssueButton context="System Alert" defaultIssueType="Machine" variant="compact" />
          </div>
          <Card>
            <CardContent className="p-6">
              <div className="space-y-4">
                <AlertItem
                  priority="high"
                  title="Welding Stage Mismatch Detected"
                  description={`Physical line welding stage showing ${Math.abs(welding.gapPct)}% lower completion than virtual twin prediction. Manual inspection recommended.`}
                  onClick={() => handleAlertClick('welding-mismatch')}
                  reportContext="Welding – Station 3"
                />
                <AlertItem
                  priority="medium"
                  title="Storage Duplication Risk"
                  description="Computer vision detected potential duplicate counting in Zone B. Recalibration scheduled for 15:00."
                  onClick={() => handleAlertClick('storage-duplication')}
                  reportContext="Storage – Zone B"
                />
                <AlertItem
                  priority="low"
                  title="Packaging Queue Delay"
                  description="Minor bottleneck in packaging stage causing 3-minute delay. System auto-adjusting throughput."
                  onClick={() => handleAlertClick('packaging-delay')}
                />
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      {/* Detail Panel */}
      {selectedStageDetail && (
        <DetailPanel
          isOpen={isDetailPanelOpen}
          onClose={handleDetailClose}
          stage={selectedStageDetail}
          liveCompletion={liveDetailCompletion}
        />
      )}

      {/* Metric Detail Panel */}
      {selectedMetricDetail && (
        <MetricDetailPanel
          isOpen={isMetricPanelOpen}
          onClose={() => setMetricPanelOpen(false)}
          metric={selectedMetricDetail}
        />
      )}

      {/* Alert Detail Panel */}
      <AlertDetailPanel
        isOpen={isAlertPanelOpen}
        onClose={() => setAlertPanelOpen(false)}
        alertType={selectedAlert}
      />
    </div>
  );
}

export default function App() {
  return (
    <SimulationProvider>
      <DashboardApp />
      <Toaster position="bottom-right" richColors />
    </SimulationProvider>
  );
}
/**
 * ReportIssue — reusable issue-reporting component
 *
 * Exports:
 *  • ReportIssueButton  — compact trigger button, drop it anywhere
 *  • ReportIssueModal   — the full modal (controlled externally)
 *  • ReportIssue        — button + modal combined (most common use)
 *
 * Props (all optional):
 *  • context          — e.g. "Welding – Station 3" auto-fills context
 *  • defaultIssueType — pre-selects an issue type
 *  • variant          — 'default' | 'compact' | 'ghost' | 'icon'
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  AlertTriangle,
  Mic,
  MicOff,
  Type,
  CheckCircle2,
  X,
  Send,
  Loader2,
  Clock,
  ChevronDown,
  MessageSquareWarning,
} from 'lucide-react';

/* ══════════════════════════════════════════════
   Simulated voice transcriptions (context-aware)
══════════════════════════════════════════════ */
const TRANSCRIPTIONS: Record<string, string> = {
  Cutting:    'Blade alignment issue detected during cutting operation. Material feed rate is dropping. Recommend manual inspection of the feed mechanism.',
  Bending:    'Hydraulic pressure fluctuating at bending station. Angle deviation exceeded tolerance at 13:52. Recalibration required before next batch.',
  Welding:    'Temperature anomaly at welding station 3. Overheating detected — possible cooling system fault. Production quality impacted.',
  Assembly:   'Robot arm coordination error in assembly zone. Units queueing upstream. Possible servo sensor fault on arm unit 2.',
  Packaging:  'Packaging queue delay extending beyond normal threshold. Buffer reaching capacity. Upstream bottleneck from assembly stage suspected.',
  Storage:    'Storage unit count discrepancy in Zone B. Possible duplicate scanning event. Camera recalibration recommended at next maintenance window.',
  Alert:      'System alert requires immediate attention. Anomalous readings detected across multiple sensors. Manual review and escalation recommended.',
  Cloud:      'Cloud synchronization latency spike detected. Data sync interval exceeded normal range. Network connection stability may be degraded.',
  Default:    'Anomalous behavior detected in this section. System parameters outside normal operating range. Manual inspection and diagnostic run recommended.',
};

function getTranscription(context?: string): string {
  if (!context) return TRANSCRIPTIONS.Default;
  const key = Object.keys(TRANSCRIPTIONS).find(k =>
    context.toLowerCase().includes(k.toLowerCase())
  );
  return TRANSCRIPTIONS[key ?? 'Default'];
}

/* ══════════════════════════════════════════════
   Waveform — live animated bars during recording
══════════════════════════════════════════════ */
function Waveform({ active }: { active: boolean }) {
  const [heights, setHeights] = useState<number[]>(Array(20).fill(4));

  useEffect(() => {
    if (!active) {
      setHeights(Array(20).fill(4));
      return;
    }
    const t = setInterval(() => {
      setHeights(prev =>
        prev.map((h, i) => {
          const noise = (Math.random() - 0.5) * 14;
          const natural = 10 + 8 * Math.sin(Date.now() / 180 + i * 0.7);
          return Math.max(3, Math.min(28, natural + noise));
        })
      );
    }, 80);
    return () => clearInterval(t);
  }, [active]);

  return (
    <div className="flex items-center justify-center gap-[3px] h-9 px-2">
      {heights.map((h, i) => (
        <div
          key={i}
          className="rounded-full transition-all duration-75"
          style={{
            width: 3,
            height: h,
            backgroundColor: active ? '#ef4444' : '#cbd5e1',
            opacity: active ? 0.85 + (i % 3) * 0.05 : 0.4,
          }}
        />
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════════
   Recording timer
══════════════════════════════════════════════ */
function RecordingTimer({ running }: { running: boolean }) {
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    if (!running) { setSecs(0); return; }
    const t = setInterval(() => setSecs(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');

  return (
    <span className="text-red-600 font-mono text-sm tabular-nums">
      {mm}:{ss}
    </span>
  );
}

/* ══════════════════════════════════════════════
   Types
══════════════════════════════════════════════ */
type Mode          = 'text' | 'voice';
type RecordState   = 'idle' | 'recording' | 'processing' | 'transcribed';
type SubmitState   = 'idle' | 'submitting' | 'success';

const ISSUE_TYPES = ['Machine', 'Data', 'Delay', 'Quality', 'Safety', 'Network'];
const SEVERITIES  = ['Low', 'Medium', 'High'] as const;

/* ══════════════════════════════════════════════
   ReportIssueModal
══════════════════════════════════════════════ */
interface ReportIssueModalProps {
  isOpen:           boolean;
  onClose:          () => void;
  context?:         string;
  defaultIssueType?: string;
}

export function ReportIssueModal({
  isOpen,
  onClose,
  context,
  defaultIssueType,
}: ReportIssueModalProps) {
  /* ── Form state ── */
  const [mode,       setMode]       = useState<Mode>('text');
  const [issueText,  setIssueText]  = useState('');
  const [issueType,  setIssueType]  = useState(defaultIssueType ?? '');
  const [severity,   setSeverity]   = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [submitSt,   setSubmitSt]   = useState<SubmitState>('idle');

  /* ── Voice state ── */
  const [recordSt,   setRecordSt]   = useState<RecordState>('idle');
  const [transcript, setTranscript] = useState('');

  /* ── Slide animation state ── */
  const [visible, setVisible] = useState(false);

  const recordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* Drive scale-in / fade-in */
  useEffect(() => {
    if (isOpen) {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    } else {
      setVisible(false);
    }
  }, [isOpen]);

  /* Reset form on open */
  useEffect(() => {
    if (isOpen) {
      setMode('text');
      setIssueText('');
      setIssueType(defaultIssueType ?? '');
      setSeverity('Medium');
      setSubmitSt('idle');
      setRecordSt('idle');
      setTranscript('');
    }
  }, [isOpen, defaultIssueType]);

  /* Auto-stop recording after 6 s */
  useEffect(() => {
    if (recordSt === 'recording') {
      recordTimerRef.current = setTimeout(() => stopRecording(), 6000);
    }
    return () => { if (recordTimerRef.current) clearTimeout(recordTimerRef.current); };
  }, [recordSt]);

  /* ── Voice handlers ── */
  const startRecording = useCallback(() => setRecordSt('recording'), []);

  const stopRecording = useCallback(() => {
    setRecordSt('processing');
    setTimeout(() => {
      setTranscript(getTranscription(context));
      setRecordSt('transcribed');
    }, 1400);
  }, [context]);

  const toggleRecording = useCallback(() => {
    if (recordSt === 'idle')           startRecording();
    else if (recordSt === 'recording') stopRecording();
  }, [recordSt, startRecording, stopRecording]);

  const useTranscript = () => {
    setIssueText(transcript);
    setMode('text');
    setRecordSt('idle');
  };

  const discardTranscript = () => {
    setTranscript('');
    setRecordSt('idle');
  };

  /* ── Submit ── */
  const handleSubmit = () => {
    if (!issueText.trim()) return;
    setSubmitSt('submitting');
    setTimeout(() => {
      setSubmitSt('success');
      setTimeout(() => onClose(), 2000);
    }, 900);
  };

  /* ── Timestamp ── */
  const timestamp = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', hour12: false,
  });

  /* ── Severity colors ── */
  const sevColor: Record<string, string> = {
    Low:    'border-blue-300 bg-blue-50 text-blue-700',
    Medium: 'border-yellow-300 bg-yellow-50 text-yellow-700',
    High:   'border-red-300 bg-red-50 text-red-700',
  };
  const sevActive: Record<string, string> = {
    Low:    'border-blue-500 bg-blue-100 text-blue-800 ring-2 ring-blue-200',
    Medium: 'border-yellow-500 bg-yellow-100 text-yellow-800 ring-2 ring-yellow-200',
    High:   'border-red-500 bg-red-100 text-red-800 ring-2 ring-red-200',
  };

  if (!isOpen) return null;

  return (
    <>
      {/* ── Backdrop ── */}
      <div
        className="fixed inset-0 z-[60] bg-black/40 transition-opacity duration-250"
        style={{ opacity: visible ? 1 : 0 }}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* ── Centered modal ── */}
      <div
        className="fixed inset-0 z-[61] flex items-center justify-center p-4 pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="relative w-full max-w-[460px] max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden pointer-events-auto transition-all duration-250"
          style={{
            opacity:   visible ? 1 : 0,
            transform: visible ? 'scale(1) translateY(0)' : 'scale(0.95) translateY(8px)',
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Report an Issue"
          onClick={e => e.stopPropagation()}
        >
          {/* ── Success overlay ── */}
          {submitSt === 'success' && (
            <div className="absolute inset-0 bg-white z-10 flex flex-col items-center justify-center gap-4 rounded-2xl">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle2 className="text-green-600" size={34} />
              </div>
              <div className="text-center">
                <p className="text-base font-semibold text-slate-900">Issue Reported</p>
                <p className="text-sm text-slate-500 mt-1">
                  Logged at {timestamp}{context ? ` · ${context}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 border border-green-200 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-ping" />
                <span className="text-xs font-medium text-green-700">Sent to Alert System</span>
              </div>
            </div>
          )}

          {/* ── Header ── */}
          <div className="flex items-start justify-between px-6 pt-5 pb-4 border-b border-slate-100 shrink-0">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 bg-amber-50 rounded-xl flex items-center justify-center shrink-0">
                <MessageSquareWarning className="text-amber-600" size={18} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 leading-snug">
                  Report an Issue
                </h2>
                {context && (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    <p className="text-xs text-slate-500">{context}</p>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-[10px] text-slate-400 font-mono">
                <Clock size={11} />
                {timestamp}
              </span>
              <button
                onClick={onClose}
                className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X size={17} className="text-slate-400" />
              </button>
            </div>
          </div>

          {/* ── Mode toggle ── */}
          <div className="px-6 pt-4 shrink-0">
            <div className="inline-flex bg-slate-100 rounded-xl p-1 gap-1 w-full">
              {(['text', 'voice'] as Mode[]).map(m => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    mode === m
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {m === 'text'
                    ? <><Type size={14} /><span>Text</span></>
                    : <><Mic size={14} /><span>Voice</span></>
                  }
                </button>
              ))}
            </div>
          </div>

          {/* ── Body (scrollable) ── */}
          <div className="px-6 py-4 flex-1 overflow-y-auto min-h-0">

            {/* ────── TEXT MODE ────── */}
            {mode === 'text' && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5 block">
                    Description
                  </label>
                  <textarea
                    value={issueText}
                    onChange={e => setIssueText(e.target.value)}
                    placeholder="Describe the issue in detail…"
                    rows={4}
                    className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all"
                  />
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-[10px] text-slate-400">
                      {issueText.length === 0 ? 'Minimum 10 characters recommended' : `${issueText.length} characters`}
                    </span>
                    {issueText.length > 0 && (
                      <button
                        onClick={() => setIssueText('')}
                        className="text-[10px] text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5 block">
                      Issue Type
                    </label>
                    <div className="relative">
                      <select
                        value={issueType}
                        onChange={e => setIssueType(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 pr-8 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:border-blue-400 transition-all cursor-pointer"
                      >
                        <option value="">Select type…</option>
                        {ISSUE_TYPES.map(t => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <ChevronDown
                        size={14}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5 block">
                      Severity
                    </label>
                    <div className="flex gap-1.5">
                      {SEVERITIES.map(s => (
                        <button
                          key={s}
                          onClick={() => setSeverity(s)}
                          className={`flex-1 py-2 rounded-xl border text-xs font-semibold transition-all duration-150 ${
                            severity === s
                              ? sevActive[s]
                              : sevColor[s] + ' hover:opacity-80'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ────── VOICE MODE ────── */}
            {mode === 'voice' && (
              <div className="space-y-4">
                {(recordSt === 'idle' || recordSt === 'recording' || recordSt === 'processing') && (
                  <div className="flex flex-col items-center gap-4 py-4">
                    <div className="h-5 flex items-center">
                      {recordSt === 'idle' && (
                        <p className="text-xs text-slate-500">Press the microphone to start recording</p>
                      )}
                      {recordSt === 'recording' && (
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                          <span className="text-xs font-medium text-red-600">Recording</span>
                          <RecordingTimer running={recordSt === 'recording'} />
                        </div>
                      )}
                      {recordSt === 'processing' && (
                        <div className="flex items-center gap-2 text-blue-600">
                          <Loader2 size={13} className="animate-spin" />
                          <span className="text-xs font-medium">Processing audio…</span>
                        </div>
                      )}
                    </div>

                    <div className="w-full">
                      <Waveform active={recordSt === 'recording'} />
                    </div>

                    <button
                      onClick={toggleRecording}
                      disabled={recordSt === 'processing'}
                      className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all duration-200 shadow-lg ${
                        recordSt === 'recording'
                          ? 'bg-red-500 hover:bg-red-600 scale-110 shadow-red-200'
                          : recordSt === 'processing'
                          ? 'bg-slate-300 cursor-not-allowed'
                          : 'bg-blue-600 hover:bg-blue-700 hover:scale-105 shadow-blue-200'
                      }`}
                    >
                      {recordSt === 'recording' && (
                        <span className="absolute inset-0 rounded-full bg-red-400 animate-ping opacity-30" />
                      )}
                      {recordSt === 'processing'
                        ? <Loader2 size={28} className="text-white animate-spin" />
                        : recordSt === 'recording'
                        ? <MicOff size={28} className="text-white" />
                        : <Mic size={28} className="text-white" />
                      }
                    </button>

                    <p className="text-[10px] text-slate-400 text-center">
                      {recordSt === 'recording'
                        ? 'Click again to stop — auto-stops in 6 seconds'
                        : recordSt === 'idle'
                        ? 'Voice recording simulates transcription for prototype'
                        : ''}
                    </p>
                  </div>
                )}

                {recordSt === 'transcribed' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={14} className="text-green-500" />
                      <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                        Transcription Complete
                      </span>
                    </div>

                    <div className="relative">
                      <textarea
                        value={transcript}
                        onChange={e => setTranscript(e.target.value)}
                        rows={4}
                        className="w-full resize-none rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-300 focus:border-green-400 transition-all"
                      />
                      <span className="absolute top-2 right-3 text-[10px] text-green-500 font-medium">
                        Editable
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={useTranscript}
                        className="flex-1 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2.5 rounded-xl transition-colors"
                      >
                        <CheckCircle2 size={15} />
                        Use This Text
                      </button>
                      <button
                        onClick={discardTranscript}
                        className="flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
                      >
                        Retry
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Footer ── */}
          <div className="px-6 pb-5 pt-3 border-t border-slate-100 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-3">
              {context && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium">
                  📍 {context}
                </span>
              )}
              {issueType && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-200 font-medium">
                  {issueType}
                </span>
              )}
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium border ${
                severity === 'High'   ? 'bg-red-50 text-red-600 border-red-200' :
                severity === 'Medium' ? 'bg-yellow-50 text-yellow-600 border-yellow-200' :
                'bg-blue-50 text-blue-600 border-blue-200'
              }`}>
                {severity} Severity
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium">
                🕐 {timestamp}
              </span>
            </div>

            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="flex items-center justify-center gap-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium py-2.5 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={!issueText.trim() || submitSt !== 'idle'}
                className={`flex-1 flex items-center justify-center gap-2 text-white text-sm font-medium py-2.5 rounded-xl transition-all duration-200 ${
                  !issueText.trim() || submitSt !== 'idle'
                    ? 'bg-slate-300 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 shadow-sm hover:shadow-md'
                }`}
              >
                {submitSt === 'submitting' ? (
                  <><Loader2 size={16} className="animate-spin" />Submitting…</>
                ) : (
                  <><Send size={15} />Submit Report</>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ══════════════════════════════════════════════
   ReportIssueButton — trigger only
══════════════════════════════════════════════ */
export interface ReportIssueButtonProps {
  context?:          string;
  defaultIssueType?: string;
  variant?:          'default' | 'compact' | 'ghost' | 'icon';
  className?:        string;
}

export function ReportIssueButton({
  context,
  defaultIssueType,
  variant = 'default',
  className = '',
}: ReportIssueButtonProps) {
  const [open, setOpen] = useState(false);

  const base = 'flex items-center gap-1.5 font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';

  const variantClass: Record<string, string> = {
    default: 'text-xs px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 hover:border-amber-400 hover:shadow-sm',
    compact: 'text-[11px] px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100',
    ghost:   'text-xs px-2 py-1.5 rounded-lg text-amber-600 hover:bg-amber-50',
    icon:    'w-8 h-8 rounded-lg border border-amber-200 bg-amber-50 text-amber-600 hover:bg-amber-100 justify-center',
  };

  return (
    <>
      <button
        onClick={e => { e.stopPropagation(); setOpen(true); }}
        className={`${base} ${variantClass[variant]} ${className}`}
        title="Report an issue"
      >
        <AlertTriangle size={variant === 'icon' ? 15 : 13} className="shrink-0" />
        {variant !== 'icon' && (
          <span>{variant === 'compact' ? 'Report' : 'Report Issue'}</span>
        )}
      </button>

      <ReportIssueModal
        isOpen={open}
        onClose={() => setOpen(false)}
        context={context}
        defaultIssueType={defaultIssueType}
      />
    </>
  );
}

/* ══════════════════════════════════════════════
   ReportIssue — button + modal combined (default export)
══════════════════════════════════════════════ */
export function ReportIssue(props: ReportIssueButtonProps) {
  return <ReportIssueButton {...props} />;
}
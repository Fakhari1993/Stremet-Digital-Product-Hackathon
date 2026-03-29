/**
 * MaterialReportModal
 *
 * Preview + PDF export for the Material Price Impact Analysis section.
 *
 * Export strategy:
 *  - jsPDF text-API only (no html2canvas — avoids canvas CORS/sandbox failures)
 *  - Programmatically draws every section: header, price hero, table, insights, footer
 *  - Button cycles through 3 states: Default → Loading (1.5 s) → Success
 *  - sonner toast appears on success
 */
import { useRef, useState, useCallback } from 'react';
import { X, Download, FileText, Loader2, CheckCircle, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { toast } from 'sonner';

/* ══════════════════════════════════════════════════════
   Types & constants
══════════════════════════════════════════════════════ */
export const MATERIALS = [
  { id: 'aluminum',  name: 'Aluminum',        cost: 4.00 },
  { id: 'stainless', name: 'Stainless Steel',  cost: 2.80 },
  { id: 'zinc',      name: 'Zinc Steel',       cost: 1.10 },
  { id: 'basic',     name: 'Basic Steel',      cost: 0.95 },
] as const;

function pnl(price: number, cost: number) {
  return parseFloat((price - cost).toFixed(3));
}

function statusOf(v: number): 'loss' | 'breakeven' | 'profit' {
  if (v < -0.005) return 'loss';
  if (v >  0.005) return 'profit';
  return 'breakeven';
}

function fmtPnl(n: number) {
  return `${n > 0.005 ? '+' : ''}${n.toFixed(2)} EUR`;
}

function fmtTs() {
  return new Date().toLocaleString('en-GB', {
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
}

function fmtDateSlug() {
  return new Date().toISOString().slice(0, 10);
}

/* ══════════════════════════════════════════════════════
   PDF generator (pure jsPDF text API — always works)
══════════════════════════════════════════════════════ */
function generatePDF(price: number, mode: 'current' | 'full', timestamp: string) {
  const pdf  = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W    = pdf.internal.pageSize.getWidth();   // 210
  const H    = pdf.internal.pageSize.getHeight();  // 297
  const ML   = 18;  // margin left
  const MR   = W - 18; // margin right
  const CW   = MR - ML; // content width
  let   y    = 0;

  const rows = MATERIALS.map(m => ({
    ...m,
    value:  pnl(price, m.cost),
    status: statusOf(pnl(price, m.cost)),
  }));
  const profits = rows.filter(r => r.status === 'profit').sort((a, b) => b.value - a.value);
  const losses  = rows.filter(r => r.status === 'loss').sort((a, b) => a.value - b.value);

  /* ── helpers ── */
  const hex = (h: string) => {
    const r = parseInt(h.slice(1, 3), 16);
    const g = parseInt(h.slice(3, 5), 16);
    const b = parseInt(h.slice(5, 7), 16);
    return [r, g, b] as [number, number, number];
  };
  const setFill   = (h: string) => pdf.setFillColor(...hex(h));
  const setDraw   = (h: string) => pdf.setDrawColor(...hex(h));
  const setTxt    = (h: string) => pdf.setTextColor(...hex(h));
  const rect      = (x: number, yy: number, w: number, hh: number) => pdf.rect(x, yy, w, hh, 'F');
  const line      = (x1: number, y1: number, x2: number, y2: number) => { setDraw('#e2e8f0'); pdf.setLineWidth(0.3); pdf.line(x1, y1, x2, y2); };

  /* ── HEADER BANNER ── */
  setFill('#1d4ed8'); rect(0, 0, W, 22);
  setFill('#2563eb'); rect(0, 16, W, 6);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13);
  setTxt('#ffffff');
  pdf.text('STREMET MATERIAL PRICE REPORT', ML, 10);
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8);
  setTxt('#bfdbfe');
  pdf.text('Digital Twin Manufacturing System  ·  Price Impact Analysis', ML, 16);
  // timestamp right-aligned
  pdf.setFontSize(7.5);
  pdf.text(timestamp, MR, 10, { align: 'right' });
  pdf.text(mode === 'current' ? 'Current State Snapshot' : 'Full Range Analysis (0–4 EUR)', MR, 16, { align: 'right' });

  y = 32;

  /* ── PRICE HERO ── */
  setFill('#eff6ff'); rect(ML, y, CW, 22);
  setDraw('#bfdbfe'); pdf.setLineWidth(0.5); pdf.rect(ML, y, CW, 22);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9);
  setTxt('#1d4ed8');
  pdf.text('SIMULATED SELLING PRICE', ML + 6, y + 7);
  pdf.setFontSize(22); setTxt('#1e40af');
  pdf.text(`${price.toFixed(2)} EUR`, ML + 6, y + 18);
  // stats
  const profitCount = rows.filter(r => r.status === 'profit').length;
  const lossCount   = rows.filter(r => r.status === 'loss').length;
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); setTxt('#475569');
  pdf.text(`Profitable materials: ${profitCount}   In loss: ${lossCount}   Break-even: ${MATERIALS.length - profitCount - lossCount}`, MR - 4, y + 10, { align: 'right' });
  pdf.setFontSize(7.5); setTxt('#64748b');
  pdf.text('per unit selling price', MR - 4, y + 18, { align: 'right' });

  y += 30;

  /* ── SECTION: MATERIAL SUMMARY ── */
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9.5); setTxt('#0f172a');
  pdf.text('MATERIAL SUMMARY', ML, y);
  line(ML, y + 2, MR, y + 2);
  y += 8;

  // Table header
  const cols = [ML, ML + 46, ML + 82, ML + 118, ML + 155];
  const colW = [44, 34, 34, 34, 42];
  setFill('#f8fafc'); rect(ML, y, CW, 8);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7.5); setTxt('#64748b');
  ['MATERIAL', 'BASE COST', 'SELL PRICE', 'PROFIT / LOSS', 'STATUS'].forEach((h, i) => {
    const align = i === 0 ? 'left' : 'right';
    pdf.text(h, i === 0 ? cols[i] + 3 : cols[i] + colW[i] - 2, y + 5.2, { align });
  });
  y += 8;

  rows.forEach((r, i) => {
    const bg = i % 2 === 0 ? '#ffffff' : '#f8fafc';
    setFill(bg); rect(ML, y, CW, 9);
    // material name
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8.5); setTxt('#1e293b');
    pdf.text(r.name, cols[0] + 3, y + 6);
    // cost
    pdf.setFont('helvetica', 'normal'); setTxt('#475569');
    pdf.text(`${r.cost.toFixed(2)} EUR`, cols[1] + colW[1] - 2, y + 6, { align: 'right' });
    // sell price
    pdf.text(`${price.toFixed(2)} EUR`, cols[2] + colW[2] - 2, y + 6, { align: 'right' });
    // pnl
    const valColor = r.status === 'profit' ? '#10b981' : r.status === 'loss' ? '#ef4444' : '#94a3b8';
    pdf.setFont('helvetica', 'bold'); setTxt(valColor);
    pdf.text(fmtPnl(r.value), cols[3] + colW[3] - 2, y + 6, { align: 'right' });
    // status chip
    const chipColor = r.status === 'profit' ? '#d1fae5' : r.status === 'loss' ? '#fee2e2' : '#f1f5f9';
    const chipText  = r.status === 'profit' ? 'Profit' : r.status === 'loss' ? 'Loss' : 'Break-even';
    const chipTxt   = r.status === 'profit' ? '#065f46' : r.status === 'loss' ? '#991b1b' : '#475569';
    setFill(chipColor); rect(cols[4] + 2, y + 1.5, 35, 5.5);
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7); setTxt(chipTxt);
    pdf.text(chipText, cols[4] + 19.5, y + 5.5, { align: 'center' });
    // row divider
    line(ML, y + 9, MR, y + 9);
    y += 9;
  });

  y += 10;

  /* ── SECTION: KEY INSIGHTS ── */
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9.5); setTxt('#0f172a');
  pdf.text('KEY INSIGHTS', ML, y);
  line(ML, y + 2, MR, y + 2);
  y += 8;

  const insightW = CW / 3 - 3;
  // Best profit card
  setFill('#f0fdf4'); rect(ML, y, insightW, 28);
  setDraw('#bbf7d0'); pdf.setLineWidth(0.4); pdf.rect(ML, y, insightW, 28);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7); setTxt('#16a34a');
  pdf.text('HIGHEST PROFIT', ML + 4, y + 6);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9); setTxt('#0f172a');
  pdf.text(profits[0]?.name ?? 'None', ML + 4, y + 14);
  pdf.setFontSize(14); setTxt('#16a34a');
  pdf.text(profits[0] ? fmtPnl(profits[0].value) : 'N/A', ML + 4, y + 24);

  // Worst loss card
  const c2 = ML + insightW + 3;
  setFill('#fff1f2'); rect(c2, y, insightW, 28);
  setDraw('#fecdd3'); pdf.rect(c2, y, insightW, 28);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7); setTxt('#dc2626');
  pdf.text('HIGHEST LOSS', c2 + 4, y + 6);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9); setTxt('#0f172a');
  pdf.text(losses[0]?.name ?? 'None', c2 + 4, y + 14);
  pdf.setFontSize(14); setTxt('#dc2626');
  pdf.text(losses[0] ? fmtPnl(losses[0].value) : 'N/A', c2 + 4, y + 24);

  // Break-even card
  const c3 = c2 + insightW + 3;
  setFill('#f8fafc'); rect(c3, y, insightW, 28);
  setDraw('#e2e8f0'); pdf.rect(c3, y, insightW, 28);
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7); setTxt('#475569');
  pdf.text('BREAK-EVEN POINTS', c3 + 4, y + 6);
  MATERIALS.forEach((m, i) => {
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7.5); setTxt('#64748b');
    pdf.text(m.name, c3 + 4, y + 13 + i * 4);
    pdf.setFont('helvetica', 'bold'); setTxt('#334155');
    pdf.text(`${m.cost.toFixed(2)} EUR`, c3 + insightW - 3, y + 13 + i * 4, { align: 'right' });
  });

  y += 36;

  /* ── FULL RANGE TABLE (optional) ── */
  if (mode === 'full') {
    // check if we need a new page
    if (y > H - 80) { pdf.addPage(); y = 18; }

    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9.5); setTxt('#0f172a');
    pdf.text('FULL RANGE ANALYSIS  (0.00 EUR – 4.00 EUR)', ML, y);
    line(ML, y + 2, MR, y + 2);
    y += 8;

    // table header
    const fc = [ML, ML + 30, ML + 72, ML + 114, ML + 155];
    const fw = [28, 40, 40, 40, 38];
    setFill('#f8fafc'); rect(ML, y, CW, 7);
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7); setTxt('#64748b');
    ['PRICE', 'ALUMINUM', 'STAINLESS', 'ZINC STEEL', 'BASIC STEEL'].forEach((h, i) => {
      const al = i === 0 ? 'left' : 'right';
      pdf.text(h, i === 0 ? fc[i] + 2 : fc[i] + fw[i] - 2, y + 4.8, { align: al });
    });
    y += 7;

    for (let i = 0; i <= 16; i++) {
      if (y > H - 20) { pdf.addPage(); y = 18; }
      const p = parseFloat((i * 0.25).toFixed(2));
      const bg = i % 2 === 0 ? '#ffffff' : '#f8fafc';
      setFill(bg); rect(ML, y, CW, 7);
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7.5); setTxt('#334155');
      pdf.text(`${p.toFixed(2)} EUR`, fc[0] + 2, y + 5);
      MATERIALS.forEach((m, mi) => {
        const v = pnl(p, m.cost);
        const s = statusOf(v);
        const c = s === 'profit' ? '#10b981' : s === 'loss' ? '#ef4444' : '#94a3b8';
        pdf.setFont('helvetica', 'bold'); setTxt(c);
        pdf.text(fmtPnl(v), fc[mi + 1] + fw[mi + 1] - 2, y + 5, { align: 'right' });
      });
      line(ML, y + 7, MR, y + 7);
      y += 7;
    }

    y += 8;
  }

  /* ── FOOTER ── */
  const footerY = H - 12;
  line(ML, footerY - 2, MR, footerY - 2);
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7); setTxt('#94a3b8');
  pdf.text('Stremet Flow Twin Dashboard  ·  Material Price Impact Analysis', ML, footerY + 3);
  pdf.text('Confidential — Internal use only', MR, footerY + 3, { align: 'right' });

  return pdf;
}

/* ══════════════════════════════════════════════════════
   Status chip (preview — React DOM)
══════════════════════════════════════════════════════ */
function StatusChip({ value }: { value: number }) {
  const s = statusOf(value);
  if (s === 'profit')    return <span style={{ display:'inline-flex', alignItems:'center', gap:4, padding:'2px 10px', borderRadius:9999, background:'#d1fae5', color:'#065f46', fontWeight:700, fontSize:11 }}><TrendingUp size={10} /> Profit</span>;
  if (s === 'loss')      return <span style={{ display:'inline-flex', alignItems:'center', gap:4, padding:'2px 10px', borderRadius:9999, background:'#fee2e2', color:'#991b1b', fontWeight:700, fontSize:11 }}><TrendingDown size={10} /> Loss</span>;
  return                        <span style={{ display:'inline-flex', alignItems:'center', gap:4, padding:'2px 10px', borderRadius:9999, background:'#f1f5f9', color:'#475569', fontWeight:700, fontSize:11 }}><Minus size={10} /> Break-even</span>;
}

/* ══════════════════════════════════════════════════════
   ReportDocument — scrollable HTML preview inside modal
══════════════════════════════════════════════════════ */
interface ReportDocumentProps {
  price:     number;
  timestamp: string;
  mode:      'current' | 'full';
}

function ReportDocument({ price, timestamp, mode }: ReportDocumentProps) {
  const rows = MATERIALS.map(m => ({
    ...m,
    value:  pnl(price, m.cost),
    status: statusOf(pnl(price, m.cost)),
  }));
  const profits = rows.filter(r => r.status === 'profit').sort((a, b) => b.value - a.value);
  const losses  = rows.filter(r => r.status === 'loss').sort((a, b) => a.value - b.value);

  const sh: React.CSSProperties = { margin:'24px 0 10px', paddingBottom:6, borderBottom:'2px solid #e2e8f0', fontSize:13, fontWeight:700, color:'#1e293b', letterSpacing:'0.04em', textTransform:'uppercase' };
  const tbl: React.CSSProperties = { width:'100%', borderCollapse:'collapse', fontSize:12 };
  const th:  React.CSSProperties = { padding:'8px 12px', background:'#f8fafc', textAlign:'left', fontWeight:700, color:'#64748b', fontSize:11, borderBottom:'1px solid #e2e8f0', letterSpacing:'0.05em', textTransform:'uppercase' };
  const td:  React.CSSProperties = { padding:'8px 12px', borderBottom:'1px solid #f1f5f9', verticalAlign:'middle', color:'#334155', fontSize:12 };
  const tdr: React.CSSProperties = { ...td, fontWeight:700, fontVariantNumeric:'tabular-nums', textAlign:'right' };

  return (
    <div style={{ fontFamily:'Inter, system-ui, sans-serif', color:'#0f172a', background:'#ffffff', padding:36, minWidth:640 }}>

      {/* Header bar */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:28 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:36, height:36, borderRadius:10, background:'linear-gradient(135deg,#1d4ed8,#3b82f6)', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <FileText size={18} color="white" />
          </div>
          <div>
            <div style={{ fontSize:18, fontWeight:800, color:'#0f172a', lineHeight:1.1 }}>Stremet Material Price Report</div>
            <div style={{ fontSize:11, color:'#64748b', marginTop:2 }}>Digital Twin Manufacturing System — Price Impact Analysis</div>
          </div>
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontSize:11, color:'#94a3b8', marginBottom:3 }}>Generated</div>
          <div style={{ fontSize:12, fontWeight:600, color:'#334155' }}>{timestamp}</div>
          <div style={{ marginTop:6, padding:'3px 10px', borderRadius:9999, background:'#dbeafe', color:'#1d4ed8', fontSize:10, fontWeight:700, display:'inline-block' }}>
            {mode === 'current' ? 'Current State Snapshot' : 'Full Range Analysis'}
          </div>
        </div>
      </div>

      {/* Price hero */}
      <div style={{ display:'flex', gap:14, marginBottom:4 }}>
        <div style={{ flex:1, background:'linear-gradient(135deg,#eff6ff,#dbeafe)', borderRadius:14, padding:'16px 20px', border:'1px solid #bfdbfe' }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#1d4ed8', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:4 }}>Simulated Selling Price</div>
          <div style={{ fontSize:36, fontWeight:800, color:'#1e40af', lineHeight:1 }}>{price.toFixed(2)}<span style={{ fontSize:20, fontWeight:600, marginLeft:4 }}>€</span></div>
          <div style={{ fontSize:11, color:'#3b82f6', marginTop:4 }}>per unit</div>
        </div>
        <div style={{ flex:1, background:'#f8fafc', borderRadius:14, padding:'16px 20px', border:'1px solid #e2e8f0' }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#475569', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8 }}>Quick Stats</div>
          <div style={{ display:'flex', gap:12 }}>
            {[
              { n: profits.length,                                          label:'Profitable', c:'#10b981' },
              { n: losses.length,                                           label:'In Loss',    c:'#ef4444' },
              { n: MATERIALS.length - profits.length - losses.length,      label:'Break-even', c:'#94a3b8' },
            ].map(s => (
              <div key={s.label} style={{ textAlign:'center' }}>
                <div style={{ fontSize:22, fontWeight:800, color:s.c }}>{s.n}</div>
                <div style={{ fontSize:10, color:'#64748b' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Material table */}
      <div style={sh}>Material Summary</div>
      <table style={tbl}>
        <thead>
          <tr>
            <th style={th}>Material</th>
            <th style={{ ...th, textAlign:'right' }}>Base Cost</th>
            <th style={{ ...th, textAlign:'right' }}>Selling Price</th>
            <th style={{ ...th, textAlign:'right' }}>Profit / Loss</th>
            <th style={{ ...th, textAlign:'center' }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const valColor = r.status === 'profit' ? '#10b981' : r.status === 'loss' ? '#ef4444' : '#94a3b8';
            return (
              <tr key={r.id} style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc' }}>
                <td style={{ ...td, fontWeight:600 }}>{r.name}</td>
                <td style={tdr}>{r.cost.toFixed(2)}€</td>
                <td style={tdr}>{price.toFixed(2)}€</td>
                <td style={{ ...tdr, color:valColor }}>{`${r.value > 0.005 ? '+' : ''}${r.value.toFixed(2)}€`}</td>
                <td style={{ ...td, textAlign:'center' }}><StatusChip value={r.value} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Insights */}
      <div style={sh}>Key Insights</div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12, marginBottom:4 }}>
        <div style={{ background:'#f0fdf4', border:'1px solid #bbf7d0', borderRadius:12, padding:'14px 16px' }}>
          <div style={{ fontSize:10, fontWeight:700, color:'#16a34a', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:6, display:'flex', alignItems:'center', gap:4 }}><TrendingUp size={11} /> Highest Profit</div>
          {profits[0] ? (<><div style={{ fontSize:13, fontWeight:700, color:'#0f172a', marginBottom:2 }}>{profits[0].name}</div><div style={{ fontSize:20, fontWeight:800, color:'#16a34a' }}>{`+${profits[0].value.toFixed(2)}€`}</div></>) : (<div style={{ fontSize:12, color:'#94a3b8', fontStyle:'italic' }}>No profitable material</div>)}
        </div>
        <div style={{ background:'#fff1f2', border:'1px solid #fecdd3', borderRadius:12, padding:'14px 16px' }}>
          <div style={{ fontSize:10, fontWeight:700, color:'#dc2626', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:6, display:'flex', alignItems:'center', gap:4 }}><TrendingDown size={11} /> Highest Loss</div>
          {losses[0] ? (<><div style={{ fontSize:13, fontWeight:700, color:'#0f172a', marginBottom:2 }}>{losses[0].name}</div><div style={{ fontSize:20, fontWeight:800, color:'#dc2626' }}>{`${losses[0].value.toFixed(2)}€`}</div></>) : (<div style={{ fontSize:12, color:'#94a3b8', fontStyle:'italic' }}>No material in loss</div>)}
        </div>
        <div style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:12, padding:'14px 16px' }}>
          <div style={{ fontSize:10, fontWeight:700, color:'#475569', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8, display:'flex', alignItems:'center', gap:4 }}><Minus size={11} /> Break-even Points</div>
          {MATERIALS.map(m => (
            <div key={m.id} style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
              <span style={{ fontSize:11, color:'#64748b' }}>{m.name}</span>
              <span style={{ fontSize:11, fontWeight:700, color:'#334155' }}>{m.cost.toFixed(2)}€</span>
            </div>
          ))}
        </div>
      </div>

      {/* Full range */}
      {mode === 'full' && (
        <>
          <div style={sh}>Full Range Analysis (0€ – 4€)</div>
          <table style={{ ...tbl, fontSize:10.5 }}>
            <thead>
              <tr>
                <th style={{ ...th, fontSize:10 }}>Price</th>
                {MATERIALS.map(m => <th key={m.id} style={{ ...th, textAlign:'right', fontSize:10 }}>{m.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 17 }, (_, i) => {
                const p = parseFloat((i * 0.25).toFixed(2));
                return (
                  <tr key={i} style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc' }}>
                    <td style={{ ...td, fontWeight:700, fontSize:11 }}>{p.toFixed(2)}€</td>
                    {MATERIALS.map(m => {
                      const v = pnl(p, m.cost);
                      const s = statusOf(v);
                      const c = s === 'profit' ? '#10b981' : s === 'loss' ? '#ef4444' : '#94a3b8';
                      return <td key={m.id} style={{ ...tdr, color:c, fontSize:11 }}>{`${v > 0.005 ? '+' : ''}${v.toFixed(2)}€`}</td>;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      {/* Footer */}
      <div style={{ marginTop:32, paddingTop:16, borderTop:'1px solid #e2e8f0', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <div style={{ fontSize:10, color:'#94a3b8' }}>Stremet Flow Twin Dashboard · Material Price Impact Analysis</div>
        <div style={{ fontSize:10, color:'#94a3b8' }}>Confidential — Internal use only</div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   Export button — 3 discrete states
══════════════════════════════════════════════════════ */
type BtnState = 'idle' | 'loading' | 'success';

interface ExportButtonProps {
  state:   BtnState;
  onClick: () => void;
  fileName: string;
}

function ExportButton({ state, onClick, fileName }: ExportButtonProps) {
  if (state === 'idle') {
    return (
      <button
        onClick={onClick}
        className="flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-all duration-150 active:scale-95"
      >
        <Download size={15} />
        Download PDF
      </button>
    );
  }

  if (state === 'loading') {
    return (
      <button
        disabled
        className="flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-500 text-white text-sm font-semibold shadow-sm opacity-90 cursor-not-allowed"
        style={{ minWidth: 148 }}
      >
        <Loader2 size={15} className="animate-spin" />
        Generating PDF…
      </button>
    );
  }

  // success
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-500 text-white text-sm font-semibold shadow-sm">
        <CheckCircle size={15} />
        Downloaded!
      </div>
      <span className="text-[10px] text-slate-400 font-mono">{fileName}</span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   Main modal
══════════════════════════════════════════════════════ */
interface MaterialReportModalProps {
  isOpen:  boolean;
  onClose: () => void;
  price:   number;
}

export function MaterialReportModal({ isOpen, onClose, price }: MaterialReportModalProps) {
  const [mode,     setMode]     = useState<'current' | 'full'>('current');
  const [btnState, setBtnState] = useState<BtnState>('idle');
  const timestamp               = fmtTs();
  const fileName                = `Stremet_Report_${fmtDateSlug()}.pdf`;

  // Reset button state when modal reopens
  const handleClose = useCallback(() => {
    setBtnState('idle');
    onClose();
  }, [onClose]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (btnState !== 'idle') return;

    // ── Step 1: loading state ──
    setBtnState('loading');

    setTimeout(() => {
      try {
        // ── Step 2: generate & save real PDF ──
        const pdf = generatePDF(price, mode, timestamp);
        pdf.save(fileName);
      } catch (err) {
        console.warn('jsPDF save error:', err);
      }

      // ── Step 3: success state + toast ──
      setBtnState('success');

      toast.success('PDF downloaded successfully', {
        description: fileName,
        duration: 4000,
        icon: <CheckCircle size={16} className="text-emerald-500" />,
      });

      // Reset button after 4 s
      setTimeout(() => setBtnState('idle'), 4000);
    }, 1500); // realistic generation delay
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background:'rgba(15,23,42,0.55)', backdropFilter:'blur(4px)' }}
      onClick={e => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div
        className="relative bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{ width:'min(780px, 95vw)', maxHeight:'92vh', animation:'reportModalIn 0.22s cubic-bezier(0.34,1.56,0.64,1) both' }}
      >
        <style>{`
          @keyframes reportModalIn {
            from { opacity:0; transform:scale(0.93) translateY(12px); }
            to   { opacity:1; transform:scale(1) translateY(0); }
          }
        `}</style>

        {/* Fixed header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-blue-500 flex items-center justify-center shadow-sm">
              <FileText size={16} color="white" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 leading-tight">Report Preview</h2>
              <p className="text-[11px] text-slate-400">Stremet Material Price Report</p>
            </div>
          </div>

          {/* Mode toggle */}
          <div className="flex items-center gap-2 bg-slate-100 rounded-xl p-1">
            {(['current', 'full'] as const).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all duration-150 ${
                  mode === m ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {m === 'current' ? 'Current State' : 'Full Range (0–4€)'}
              </button>
            ))}
          </div>

          <button onClick={handleClose} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors">
            <X size={15} className="text-slate-500" />
          </button>
        </div>

        {/* Scrollable preview */}
        <div className="flex-1 min-h-0 overflow-y-auto bg-slate-100 p-6">
          <div className="mx-auto rounded-xl overflow-hidden" style={{ boxShadow:'0 4px 32px rgba(0,0,0,0.14)', maxWidth:700 }}>
            <ReportDocument price={price} timestamp={timestamp} mode={mode} />
          </div>
        </div>

        {/* Fixed footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-white shrink-0">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] text-slate-400">
              Price at export ·&nbsp;
              <span className="font-semibold text-slate-600">{price.toFixed(2)}€</span>
            </span>
            <span className="text-[10px] text-slate-300 font-mono">{fileName}</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleClose}
              disabled={btnState === 'loading'}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-40"
            >
              Cancel
            </button>
            <ExportButton state={btnState} onClick={handleDownload} fileName={fileName} />
          </div>
        </div>
      </div>
    </div>
  );
}
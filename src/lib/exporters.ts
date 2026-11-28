import type { Row } from './summary';

function fileSafe(name: string) {
  return (name.trim() || 'bill').replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').toLowerCase().slice(0, 40) || 'bill';
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---------------- Image (PNG) ----------------

const W = 720;
const PAD = 40;
const FONT = '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function rowHeight(r: Row): number {
  switch (r.kind) {
    case 'title': return 40;
    case 'subtitle': return 30;
    case 'heading': return 34;
    case 'row': return r.indent ? 26 : 32;
    case 'total': return 46;
    case 'note': return 26;
    case 'divider': return 18;
    case 'space': return 14;
  }
}

function ellipsize(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

export async function renderImage(rows: Row[]): Promise<Blob> {
  if (document.fonts?.ready) await document.fonts.ready;
  const header = 64;
  const footer = 56;
  const h = header + PAD + rows.reduce((a, r) => a + rowHeight(r), 0) + footer;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fbfcfb';
  ctx.fillRect(0, 0, W, h);
  ctx.fillStyle = '#2d9d69';
  ctx.fillRect(0, 0, W, header);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 22px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Hissa', PAD, header / 2);
  ctx.font = `500 14px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('Bill summary', W - PAD, header / 2);
  ctx.textAlign = 'left';

  let y = header + PAD - 8;
  const right = W - PAD;
  for (const r of rows) {
    const rh = rowHeight(r);
    const mid = y + rh / 2;
    ctx.textAlign = 'left';
    switch (r.kind) {
      case 'title':
        ctx.fillStyle = '#141815';
        ctx.font = `700 28px ${FONT}`;
        ctx.fillText(ellipsize(ctx, r.text, W - PAD * 2), PAD, mid);
        break;
      case 'subtitle':
        ctx.fillStyle = '#727c76';
        ctx.font = `400 15px ${FONT}`;
        ctx.fillText(ellipsize(ctx, r.text, W - PAD * 2), PAD, mid);
        break;
      case 'heading':
        ctx.fillStyle = '#1f7f54';
        ctx.font = `700 13px ${FONT}`;
        ctx.fillText(r.text.toUpperCase(), PAD, mid + 4);
        break;
      case 'row': {
        ctx.fillStyle = r.muted ? '#565f59' : '#141815';
        ctx.font = `${r.bold ? 600 : 400} ${r.indent ? 14 : 16}px ${FONT}`;
        const x = r.indent ? PAD + 14 : PAD;
        ctx.textAlign = 'right';
        const rw = ctx.measureText(r.right).width;
        ctx.fillText(r.right, right, mid);
        ctx.textAlign = 'left';
        ctx.fillText(ellipsize(ctx, r.left, right - x - rw - 20), x, mid);
        break;
      }
      case 'total':
        ctx.fillStyle = '#effaf3';
        ctx.beginPath();
        ctx.roundRect?.(PAD - 12, y + 4, W - PAD * 2 + 24, rh - 8, 10);
        ctx.fill();
        ctx.fillStyle = '#144330';
        ctx.font = `700 19px ${FONT}`;
        ctx.fillText(r.left, PAD, mid);
        ctx.textAlign = 'right';
        ctx.fillText(r.right, right, mid);
        break;
      case 'note':
        ctx.fillStyle = '#727c76';
        ctx.font = `400 13px ${FONT}`;
        ctx.fillText(ellipsize(ctx, r.text, W - PAD * 2 - 14), PAD + 14, mid);
        break;
      case 'divider':
        ctx.strokeStyle = '#dfe3e0';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(PAD, mid);
        ctx.lineTo(right, mid);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      case 'space':
        break;
    }
    y += rh;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9aa39d';
  ctx.font = `400 12px ${FONT}`;
  ctx.fillText('Split fairly with Hissa', W / 2, h - footer / 2);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create image'))), 'image/png'),
  );
}

export async function downloadImage(rows: Row[], name: string) {
  const blob = await renderImage(rows);
  downloadBlob(blob, `hissa-${fileSafe(name)}.png`);
}

// ---------------- PDF ----------------

export async function downloadPdf(rows: Row[], name: string) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const M = 18;
  const right = pageW - M;

  const drawHeader = () => {
    doc.setFillColor(45, 157, 105);
    doc.rect(0, 0, pageW, 16, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Hissa', M, 10.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Bill summary', right, 10.5, { align: 'right' });
  };
  drawHeader();
  let y = 30;
  const need = (h: number) => {
    if (y + h > pageH - 16) {
      doc.addPage();
      drawHeader();
      y = 28;
    }
  };
  const fit = (text: string, max: number) => {
    if (doc.getTextWidth(text) <= max) return text;
    let t = text;
    while (t.length > 1 && doc.getTextWidth(`${t}...`) > max) t = t.slice(0, -1);
    return `${t}...`;
  };

  for (const r of rows) {
    switch (r.kind) {
      case 'title':
        need(10);
        doc.setTextColor(20, 24, 21);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(18);
        doc.text(fit(r.text, pageW - M * 2), M, y);
        y += 7;
        break;
      case 'subtitle':
        doc.setTextColor(114, 124, 118);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(fit(r.text, pageW - M * 2), M, y);
        y += 6;
        break;
      case 'heading':
        need(9);
        doc.setTextColor(31, 127, 84);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.text(r.text.toUpperCase(), M, y + 2);
        y += 6;
        break;
      case 'row': {
        need(7);
        doc.setTextColor(r.muted ? 86 : 20, r.muted ? 95 : 24, r.muted ? 89 : 21);
        doc.setFont('helvetica', r.bold ? 'bold' : 'normal');
        doc.setFontSize(r.indent ? 9.5 : 11);
        const x = r.indent ? M + 4 : M;
        const rw = doc.getTextWidth(r.right);
        doc.text(r.right, right, y + 4, { align: 'right' });
        doc.text(fit(r.left, right - x - rw - 6), x, y + 4);
        y += r.indent ? 5.5 : 7;
        break;
      }
      case 'total':
        need(11);
        doc.setFillColor(239, 250, 243);
        doc.roundedRect(M - 3, y + 0.5, pageW - M * 2 + 6, 9, 2, 2, 'F');
        doc.setTextColor(20, 67, 48);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12.5);
        doc.text(r.left, M, y + 6.5);
        doc.text(r.right, right, y + 6.5, { align: 'right' });
        y += 11;
        break;
      case 'note':
        need(6);
        doc.setTextColor(114, 124, 118);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.text(fit(r.text, pageW - M * 2 - 4), M + 4, y + 3.5);
        y += 5.5;
        break;
      case 'divider':
        need(4);
        doc.setDrawColor(223, 227, 224);
        doc.setLineDashPattern([1, 1], 0);
        doc.line(M, y + 2, right, y + 2);
        doc.setLineDashPattern([], 0);
        y += 4;
        break;
      case 'space':
        y += 3;
        break;
    }
  }
  doc.setTextColor(154, 163, 157);
  doc.setFontSize(8);
  doc.text('Split fairly with Hissa', pageW / 2, pageH - 8, { align: 'center' });
  doc.save(`hissa-${fileSafe(name)}.pdf`);
}

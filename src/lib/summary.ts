import type { Bill } from './types';
import type { BillResult } from './calc';
import { formatMoney, formatMoneyCode, parsePercent, formatPercent } from './money';
import type { Currency } from './currencies';

export type Row =
  | { kind: 'title'; text: string }
  | { kind: 'subtitle'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'row'; left: string; right: string; muted?: boolean; bold?: boolean; indent?: boolean }
  | { kind: 'total'; left: string; right: string }
  | { kind: 'note'; text: string }
  | { kind: 'divider' }
  | { kind: 'space' };

export function chargeLabel(base: string, charge: Bill['tax']): string {
  if (charge.mode === 'percent') {
    const r = parsePercent(charge.value);
    if (r.ok && r.value > 0) return `${base} (${formatPercent(r.value)})`;
  }
  return base;
}

const SPLIT_LABEL: Record<Bill['splitMode'], string> = {
  items: 'Split by items',
  equal: 'Split equally',
  percent: 'Split by percentage',
  amount: 'Split by custom amounts',
};

function dateLabel(ts: number) {
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Structured receipt used by the PDF and image exporters. */
export function buildRows(bill: Bill, r: BillResult, money: (m: number, c: Currency) => string = formatMoneyCode): Row[] {
  const c = r.currency;
  const m = (v: number) => money(v, c);
  const rows: Row[] = [];
  rows.push({ kind: 'title', text: bill.restaurantName.trim() || 'Restaurant bill' });
  rows.push({ kind: 'subtitle', text: `${dateLabel(bill.updatedAt)} · ${SPLIT_LABEL[bill.splitMode]} · ${bill.people.length} people` });
  rows.push({ kind: 'divider' });
  rows.push({ kind: 'row', left: 'Subtotal', right: m(r.subtotal) });
  if (r.tax) rows.push({ kind: 'row', left: chargeLabel('Tax', bill.tax), right: m(r.tax) });
  if (r.service) rows.push({ kind: 'row', left: chargeLabel('Service charge', bill.service), right: m(r.service) });
  if (r.discount) rows.push({ kind: 'row', left: chargeLabel('Discount', bill.discount), right: `-${m(r.discount)}` });
  rows.push({ kind: 'total', left: 'Total', right: m(r.total) });
  rows.push({ kind: 'space' });
  rows.push({ kind: 'heading', text: 'Per person' });
  for (const p of r.people) {
    rows.push({ kind: 'divider' });
    rows.push({ kind: 'row', left: p.person.name, right: m(p.total), bold: true });
    for (const l of p.lines) {
      const qty = l.quantity > 1 ? ` ×${l.quantity}` : '';
      const note = l.note ? ` (${l.note})` : '';
      rows.push({ kind: 'row', left: `${l.name}${qty}${note}`, right: m(l.amount), muted: true, indent: true });
    }
    const parts = [`Subtotal ${m(p.subtotal)}`];
    if (p.tax) parts.push(`Tax ${m(p.tax)}`);
    if (p.service) parts.push(`Service ${m(p.service)}`);
    if (p.discount) parts.push(`Discount -${m(p.discount)}`);
    rows.push({ kind: 'note', text: parts.join('  ·  ') });
  }
  rows.push({ kind: 'divider' });
  rows.push({
    kind: 'note',
    text: r.balanced ? `Check: shares add up to ${m(r.sumOfShares)} = bill total` : `Warning: shares add up to ${m(r.sumOfShares)}`,
  });
  if (r.settlement.length) {
    const payer = bill.people.find((p) => p.id === bill.paidById)?.name ?? '';
    rows.push({ kind: 'space' });
    rows.push({ kind: 'heading', text: `Settle up — ${payer} paid the bill` });
    for (const t of r.settlement) {
      const from = bill.people.find((p) => p.id === t.fromId)?.name ?? '';
      rows.push({ kind: 'row', left: `${from} pays ${payer}`, right: m(t.amount) });
    }
  }
  return rows;
}

/** Plain-text or WhatsApp-formatted summary. */
export function buildText(bill: Bill, r: BillResult, whatsapp: boolean): string {
  const c = r.currency;
  const m = (v: number) => formatMoney(v, c);
  const b = (s: string) => (whatsapp ? `*${s}*` : s);
  const i = (s: string) => (whatsapp ? `_${s}_` : s);
  const name = bill.restaurantName.trim() || 'Restaurant bill';
  const out: string[] = [];
  out.push(whatsapp ? `🧾 ${b(name)}` : `${name}`);
  out.push(i(`${dateLabel(bill.updatedAt)} · ${SPLIT_LABEL[bill.splitMode]}`));
  out.push('');
  out.push(`Subtotal: ${m(r.subtotal)}`);
  if (r.tax) out.push(`${chargeLabel('Tax', bill.tax)}: ${m(r.tax)}`);
  if (r.service) out.push(`${chargeLabel('Service', bill.service)}: ${m(r.service)}`);
  if (r.discount) out.push(`${chargeLabel('Discount', bill.discount)}: −${m(r.discount)}`);
  out.push(b(`Total: ${m(r.total)}`));
  out.push('');
  out.push(b(whatsapp ? '👥 Who owes what' : 'Who owes what'));
  for (const p of r.people) {
    out.push(`${whatsapp ? '• ' : '- '}${p.person.name}: ${b(m(p.total))}`);
    if (!whatsapp || p.lines.length) {
      const items = p.lines
        .filter((l) => l.amount > 0 || l.note)
        .map((l) => `${l.name}${l.quantity > 1 ? ` ×${l.quantity}` : ''}${l.note ? ` (${l.note})` : ''}`);
      if (items.length) out.push(`   ${i(items.join(', '))}`);
    }
    if (!whatsapp) {
      const parts = [`subtotal ${m(p.subtotal)}`];
      if (p.tax) parts.push(`tax ${m(p.tax)}`);
      if (p.service) parts.push(`service ${m(p.service)}`);
      if (p.discount) parts.push(`discount −${m(p.discount)}`);
      out.push(`   ${parts.join(', ')}`);
    }
  }
  if (r.settlement.length) {
    const payer = bill.people.find((p) => p.id === bill.paidById)?.name ?? '';
    out.push('');
    out.push(b(whatsapp ? `💸 Settle up (${payer} paid)` : `Settle up (${payer} paid)`));
    for (const t of r.settlement) {
      const from = bill.people.find((p) => p.id === t.fromId)?.name ?? '';
      out.push(`${from} → ${payer}: ${m(t.amount)}`);
    }
  }
  out.push('');
  out.push(i(`${r.balanced ? '✓ ' : ''}Shares add up to ${m(r.sumOfShares)} · Split with Hissa`));
  return out.join('\n');
}

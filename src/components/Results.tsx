import { useState } from 'react';
import { BadgeCheck, ChevronDown, AlertTriangle, ArrowRight, Wallet, PieChart, Sparkles } from 'lucide-react';
import type { Bill } from '../lib/types';
import type { BillResult, PersonResult } from '../lib/calc';
import type { BillApi } from '../hooks/useBill';
import { formatMoney, formatPercent } from '../lib/money';
import { chargeLabel } from '../lib/summary';
import { Avatar, Banner, Button, Card, CardHeader, Label, Select, cx } from './ui';

function Line({ label, value, strong, muted, negative }: { label: string; value: string; strong?: boolean; muted?: boolean; negative?: boolean }) {
  return (
    <div className={cx('flex items-baseline justify-between gap-3 py-1', strong ? 'text-[15px] font-semibold' : 'text-sm')}>
      <span className={muted ? 'text-ink-500 dark:text-ink-400' : 'text-ink-700 dark:text-ink-200'}>{label}</span>
      <span
        className={cx(
          'tabular-nums',
          negative ? 'text-brand-600 dark:text-brand-400' : muted ? 'text-ink-500 dark:text-ink-400' : 'text-ink-900 dark:text-ink-50',
        )}
      >
        {value}
      </span>
    </div>
  );
}

export function SummaryCard({ bill, result, onLoadSample }: { bill: Bill; result: BillResult; onLoadSample: () => void }) {
  const fresh = bill.people.length === 0 && bill.items.length === 0 && !bill.receiptTotal.trim();
  const c = result.currency;
  const m = (v: number) => formatMoney(v, c);
  const errors = fresh ? [] : result.issues.filter((i) => i.level === 'error');
  const warnings = result.issues.filter((i) => i.level === 'warning');
  return (
    <Card id="results" className="overflow-hidden !p-0">
      <div className="bg-gradient-to-br from-brand-600 to-brand-700 px-5 pb-5 pt-5 text-white dark:from-brand-800 dark:to-brand-900 sm:px-6">
        <p className="text-xs font-medium uppercase tracking-wider text-brand-100/90">
          {bill.restaurantName.trim() || 'Bill total'}
        </p>
        <p className="mt-1 text-[34px] font-bold leading-tight tracking-tight tabular-nums">
          {result.totalSource === 'none' ? m(0) : m(result.total)}
        </p>
        <p className="mt-1 text-sm text-brand-100/90">
          {bill.people.length > 0 && result.ready
            ? `${bill.people.length} ${bill.people.length === 1 ? 'person' : 'people'} · avg ${m(Math.round(result.total / bill.people.length))} each`
            : 'Add people and items to see the split'}
        </p>
      </div>
      <div className="space-y-3 px-5 py-4 sm:px-6">
        {result.totalSource !== 'none' && (
          <div className="divide-y divide-ink-100 dark:divide-ink-800">
            <div className="pb-2">
              <Line label={result.totalSource === 'items' ? 'Items subtotal' : 'Subtotal (estimated)'} value={m(result.subtotal)} />
              {result.tax > 0 && <Line label={chargeLabel('Tax', bill.tax)} value={m(result.tax)} />}
              {result.service > 0 && <Line label={chargeLabel('Service charge', bill.service)} value={m(result.service)} />}
              {result.discount > 0 && <Line label={chargeLabel('Discount', bill.discount)} value={`−${m(result.discount)}`} negative />}
            </div>
            <div className="pt-2">
              <Line label="Total" value={m(result.total)} strong />
            </div>
          </div>
        )}
        {result.ready && (
          <div
            className={cx(
              'flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium',
              result.balanced
                ? 'bg-brand-50 text-brand-800 dark:bg-brand-950/60 dark:text-brand-200'
                : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200',
            )}
          >
            {result.balanced ? <BadgeCheck className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            {result.balanced
              ? `Verified: everyone’s shares add up to ${m(result.sumOfShares)} exactly`
              : `Shares add up to ${m(result.sumOfShares)}, not ${m(result.total)}`}
          </div>
        )}
        {fresh && (
          <div className="space-y-3 py-1">
            <ol className="space-y-2 text-sm text-ink-600 dark:text-ink-300">
              {['Add the people at the table', 'Add what everyone ordered', 'Enter tax, service and any discount'].map((step, i) => (
                <li key={step} className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <Button size="sm" variant="secondary" className="w-full" icon={<Sparkles className="h-4 w-4" />} onClick={onLoadSample}>
              Try a sample bill
            </Button>
          </div>
        )}
        {errors.map((e, i) => (
          <Banner key={`e${i}`} tone="error">
            {e.message}
          </Banner>
        ))}
        {warnings.map((w, i) => (
          <Banner key={`w${i}`} tone="warning">
            {w.message}
          </Banner>
        ))}
      </div>
    </Card>
  );
}

function PersonCard({ r, index, result, isPayer, defaultOpen }: { r: PersonResult; index: number; result: BillResult; isPayer: boolean; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const c = result.currency;
  const m = (v: number) => formatMoney(v, c);
  const id = `person-${r.person.id}`;
  return (
    <li className="animate-fade-up overflow-hidden rounded-2xl border border-ink-200/80 bg-white transition dark:border-ink-800 dark:bg-ink-900">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-ink-50/70 dark:hover:bg-ink-850"
      >
        <Avatar name={r.person.name} index={index} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink-900 dark:text-ink-50">
            {r.person.name || 'Unnamed'}
            {isPayer && (
              <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-brand-700 dark:bg-brand-900 dark:text-brand-200">
                Paid bill
              </span>
            )}
          </p>
          <p className="text-xs text-ink-500 dark:text-ink-400">{formatPercent(r.shareUnits).replace(/(\.\d)\d+%/, '$1%')} of the bill</p>
        </div>
        <span className="text-lg font-bold tabular-nums text-ink-900 dark:text-ink-50">{m(r.total)}</span>
        <ChevronDown className={cx('h-4 w-4 shrink-0 text-ink-400 transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div id={id} className="animate-fade-up border-t border-ink-100 px-4 pb-4 pt-3 dark:border-ink-800">
          {r.lines.length > 0 ? (
            <>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-400">Items consumed</p>
              <ul className="mb-2">
                {r.lines.map((l, k) => (
                  <li key={`${l.itemId}-${k}`} className="flex items-baseline justify-between gap-3 py-1 text-sm">
                    <span className="min-w-0 text-ink-700 dark:text-ink-200">
                      {l.name}
                      {l.quantity > 1 && <span className="text-ink-400"> ×{l.quantity}</span>}
                      {l.note && <span className="block text-xs text-ink-400 sm:ml-1.5 sm:inline">{l.note}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-ink-600 dark:text-ink-300">{m(l.amount)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mb-2 text-xs text-ink-400">Quick split — no itemised breakdown.</p>
          )}
          <div className="border-t border-dashed border-ink-200 pt-2 dark:border-ink-700">
            <Line label="Subtotal" value={m(r.subtotal)} muted />
            <Line label="Tax" value={m(r.tax)} muted />
            <Line label="Service charge" value={m(r.service)} muted />
            <Line label="Discount" value={r.discount ? `−${m(r.discount)}` : m(0)} muted negative={r.discount > 0} />
            <Line label="Final amount owed" value={m(r.total)} strong />
          </div>
        </div>
      )}
    </li>
  );
}

export function BreakdownCard({ bill, result }: { bill: Bill; result: BillResult }) {
  if (!result.ready) return null;
  return (
    <Card>
      <CardHeader icon={<PieChart className="h-5 w-5" />} title="Breakdown" subtitle="Tap a person for their full receipt" />
      <ul className="space-y-2.5">
        {result.people.map((r, i) => (
          <PersonCard key={r.person.id} r={r} index={i} result={result} isPayer={bill.paidById === r.person.id} defaultOpen={false} />
        ))}
      </ul>
    </Card>
  );
}

export function SettlementCard({ bill, result, api }: { bill: Bill; result: BillResult; api: BillApi }) {
  if (!result.ready) return null;
  const c = result.currency;
  const payer = bill.people.find((p) => p.id === bill.paidById);
  const payerResult = result.people.find((p) => p.person.id === bill.paidById);
  const nameIndex = (id: string) => bill.people.findIndex((p) => p.id === id);
  const collect = result.settlement.reduce((a, t) => a + t.amount, 0);
  return (
    <Card>
      <CardHeader icon={<Wallet className="h-5 w-5" />} title="Who owes whom" subtitle="Pick who paid the restaurant" />
      <Label htmlFor="payer">Who paid the whole bill?</Label>
      <Select id="payer" value={bill.paidById ?? ''} onChange={(e) => api.setPaidBy(e.target.value || null)}>
        <option value="">Nobody yet — everyone pays their own share</option>
        {bill.people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name || 'Unnamed'}
          </option>
        ))}
      </Select>
      {payer && payerResult && (
        <div className="mt-4 animate-fade-up">
          {result.settlement.length > 0 ? (
            <ul className="space-y-2">
              {result.settlement.map((t) => {
                const from = bill.people[nameIndex(t.fromId)];
                return (
                  <li key={t.fromId} className="flex items-center gap-2.5 rounded-2xl bg-ink-50 px-3 py-2.5 dark:bg-ink-850">
                    <Avatar name={from.name} index={nameIndex(t.fromId)} size="sm" />
                    <span className="truncate text-sm font-medium text-ink-800 dark:text-ink-100">{from.name}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-ink-400" />
                    <Avatar name={payer.name} index={nameIndex(payer.id)} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-800 dark:text-ink-100">{payer.name}</span>
                    <span className="text-sm font-bold tabular-nums text-ink-900 dark:text-ink-50">{formatMoney(t.amount, c)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink-500">Nobody else owes anything.</p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-ink-500 dark:text-ink-400">
            {payer.name} paid {formatMoney(result.total, c)}, keeps their own share of {formatMoney(payerResult.total, c)} and collects{' '}
            {formatMoney(collect, c)} from the others.
          </p>
        </div>
      )}
    </Card>
  );
}

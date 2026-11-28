import { SlidersHorizontal, ListChecks, Equal, Percent, Coins, Wand2, Eraser } from 'lucide-react';
import type { Bill, SplitMode } from '../lib/types';
import type { BillResult } from '../lib/calc';
import type { BillApi } from '../hooks/useBill';
import { allocate, formatMoney, formatPercent, HUNDRED_PERCENT, parseMoney, parsePercent, toInputString } from '../lib/money';
import { Avatar, Button, Card, CardHeader, FieldError, TextInput, cx } from './ui';

const MODES: { value: SplitMode; label: string; icon: JSX.Element; desc: string }[] = [
  { value: 'items', label: 'By items', icon: <ListChecks className="h-4 w-4" />, desc: 'Everyone pays for what they had. Tax, service and discount are shared in proportion.' },
  { value: 'equal', label: 'Equally', icon: <Equal className="h-4 w-4" />, desc: 'The total is divided equally. Any leftover paisa are spread so it adds up exactly.' },
  { value: 'percent', label: 'Percent', icon: <Percent className="h-4 w-4" />, desc: 'Give each person a percentage. They must add up to 100%.' },
  { value: 'amount', label: 'Amounts', icon: <Coins className="h-4 w-4" />, desc: 'Type exactly what each person pays. Amounts must equal the bill total.' },
];

export function SplitSection({ bill, result, api }: { bill: Bill; result: BillResult; api: BillApi }) {
  const c = result.currency;
  const mode = MODES.find((m) => m.value === bill.splitMode)!;
  const people = bill.people;

  // running totals for custom modes
  let pctSum = 0;
  let pctValid = true;
  people.forEach((p) => {
    const r = parsePercent(bill.customPercents[p.id] ?? '');
    if (r.ok) pctSum += r.value;
    else pctValid = false;
  });
  let amtSum = 0;
  let amtValid = true;
  people.forEach((p) => {
    const r = parseMoney(bill.customAmounts[p.id] ?? '', c);
    if (r.ok) amtSum += r.value;
    else amtValid = false;
  });
  const total = result.totalSource !== 'none' ? result.total : 0;
  const pctLeft = HUNDRED_PERCENT - pctSum;
  const amtLeft = total - amtSum;

  const evenPercents = () => {
    // Work in hundredths of a percent so values stay readable (e.g. 33.34 / 33.33 / 33.33)
    const parts = allocate(10_000, people.map(() => 1));
    api.setCustomPercents(Object.fromEntries(people.map((p, i) => [p.id, (parts[i] / 100).toFixed(2).replace(/\.00$/, '')])));
  };
  const evenAmounts = () => {
    const parts = allocate(total, people.map(() => 1));
    api.setCustomAmounts(Object.fromEntries(people.map((p, i) => [p.id, toInputString(parts[i], c.decimals)])));
  };

  return (
    <Card id="split">
      <CardHeader icon={<SlidersHorizontal className="h-5 w-5" />} title="How to split" subtitle={mode.desc} />
      <div role="radiogroup" aria-label="Split method" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MODES.map((m) => {
          const active = m.value === bill.splitMode;
          return (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => api.setSplitMode(m.value)}
              className={cx(
                'flex h-12 items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
                active
                  ? 'border-brand-500 bg-brand-50 text-brand-800 shadow-sm dark:border-brand-500 dark:bg-brand-950 dark:text-brand-200'
                  : 'border-ink-200 text-ink-600 hover:border-ink-300 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800',
              )}
            >
              {m.icon}
              {m.label}
            </button>
          );
        })}
      </div>

      {(bill.splitMode === 'percent' || bill.splitMode === 'amount') && people.length === 0 && (
        <p className="mt-4 text-sm text-ink-500">Add people first to set custom shares.</p>
      )}

      {bill.splitMode === 'percent' && people.length > 0 && (
        <div className="mt-5 animate-fade-up">
          <ul className="space-y-2.5">
            {people.map((p, i) => {
              const err = result.fieldErrors[`pct:${p.id}`];
              const own = parsePercent(bill.customPercents[p.id] ?? '');
              return (
                <li key={p.id}>
                  <div className="flex items-center gap-3">
                    <Avatar name={p.name} index={i} />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink-800 dark:text-ink-100">{p.name}</span>
                    {pctValid && pctLeft > 0 && own.ok && (
                      <button
                        type="button"
                        className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950"
                        onClick={() => api.setCustomPercent(p.id, formatPercent(own.value + pctLeft).replace('%', ''))}
                      >
                        +{formatPercent(pctLeft)}
                      </button>
                    )}
                    <TextInput
                      aria-label={`${p.name} percentage`}
                      className="w-28"
                      inputMode="decimal"
                      placeholder="0"
                      suffix="%"
                      value={bill.customPercents[p.id] ?? ''}
                      error={err}
                      onChange={(e) => api.setCustomPercent(p.id, e.target.value)}
                      inputClassName="text-right tabular-nums"
                    />
                  </div>
                  <FieldError>{err}</FieldError>
                </li>
              );
            })}
          </ul>
          <Tally
            ok={pctValid && pctLeft === 0}
            label={pctValid ? `Total ${formatPercent(pctSum)}` : 'Check the highlighted values'}
            detail={
              pctValid
                ? pctLeft === 0
                  ? 'Adds up to 100%'
                  : pctLeft > 0
                    ? `${formatPercent(pctLeft)} left to assign`
                    : `${formatPercent(-pctLeft)} over 100%`
                : ''
            }
            actions={
              <>
                <Button size="sm" variant="ghost" icon={<Wand2 className="h-4 w-4" />} onClick={evenPercents}>
                  Even split
                </Button>
                <Button size="sm" variant="ghost" icon={<Eraser className="h-4 w-4" />} onClick={() => api.setCustomPercents({})}>
                  Clear
                </Button>
              </>
            }
          />
        </div>
      )}

      {bill.splitMode === 'amount' && people.length > 0 && (
        <div className="mt-5 animate-fade-up">
          {total === 0 && (
            <p className="mb-3 text-sm text-amber-600 dark:text-amber-400">Enter the bill total or add items first.</p>
          )}
          <ul className="space-y-2.5">
            {people.map((p, i) => {
              const err = result.fieldErrors[`amt:${p.id}`];
              const own = parseMoney(bill.customAmounts[p.id] ?? '', c);
              return (
                <li key={p.id}>
                  <div className="flex items-center gap-3">
                    <Avatar name={p.name} index={i} />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink-800 dark:text-ink-100">{p.name}</span>
                    {amtValid && amtLeft > 0 && own.ok && (
                      <button
                        type="button"
                        className="hidden rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950 sm:block"
                        onClick={() => api.setCustomAmount(p.id, toInputString(own.value + amtLeft, c.decimals))}
                      >
                        +rest
                      </button>
                    )}
                    <TextInput
                      aria-label={`${p.name} amount`}
                      className="w-36"
                      inputMode="decimal"
                      placeholder="0"
                      prefix={c.symbol}
                      value={bill.customAmounts[p.id] ?? ''}
                      error={err}
                      onChange={(e) => api.setCustomAmount(p.id, e.target.value)}
                      inputClassName="text-right tabular-nums"
                    />
                  </div>
                  <FieldError>{err}</FieldError>
                </li>
              );
            })}
          </ul>
          <Tally
            ok={amtValid && amtLeft === 0 && total > 0}
            label={amtValid ? `${formatMoney(amtSum, c)} of ${formatMoney(total, c)}` : 'Check the highlighted values'}
            detail={
              amtValid
                ? amtLeft === 0
                  ? 'Matches the bill exactly'
                  : amtLeft > 0
                    ? `${formatMoney(amtLeft, c)} left to assign`
                    : `${formatMoney(-amtLeft, c)} over the bill`
                : ''
            }
            actions={
              <>
                <Button size="sm" variant="ghost" icon={<Wand2 className="h-4 w-4" />} onClick={evenAmounts} disabled={total === 0}>
                  Even split
                </Button>
                <Button size="sm" variant="ghost" icon={<Eraser className="h-4 w-4" />} onClick={() => api.setCustomAmounts({})}>
                  Clear
                </Button>
              </>
            }
          />
        </div>
      )}
    </Card>
  );
}

function Tally({ ok, label, detail, actions }: { ok: boolean; label: string; detail: string; actions: JSX.Element }) {
  return (
    <div
      className={cx(
        'mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl px-4 py-3 transition-colors',
        ok ? 'bg-brand-50 dark:bg-brand-950/60' : 'bg-amber-50 dark:bg-amber-950/30',
      )}
    >
      <div className="min-w-0 flex-1">
        <p className={cx('text-sm font-semibold tabular-nums', ok ? 'text-brand-800 dark:text-brand-200' : 'text-amber-900 dark:text-amber-200')}>
          {label}
        </p>
        {detail && (
          <p className={cx('text-xs', ok ? 'text-brand-700 dark:text-brand-300' : 'text-amber-700 dark:text-amber-300')}>
            {ok ? '✓ ' : ''}
            {detail}
          </p>
        )}
      </div>
      <div className="flex gap-1">{actions}</div>
    </div>
  );
}

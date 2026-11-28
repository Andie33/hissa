import { useState } from 'react';
import { UtensilsCrossed, Plus, Minus, Trash2, Copy, Gift, Check } from 'lucide-react';
import type { Bill, Item, Person } from '../lib/types';
import type { BillResult } from '../lib/calc';
import type { BillApi } from '../hooks/useBill';
import { formatMoney, parseMoney } from '../lib/money';
import type { Currency } from '../lib/currencies';
import { useToast } from '../hooks/useToast';
import { Avatar, Button, Card, CardHeader, FieldError, IconButton, Label, Select, TextInput, cx } from './ui';

const MAX_QTY = 99;

function QtyStepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="flex h-11 items-center rounded-xl border border-ink-200 bg-ink-50/60 dark:border-ink-700 dark:bg-ink-850">
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        disabled={value <= 1}
        onClick={() => onChange(Math.max(1, value - 1))}
        className="flex h-full w-9 items-center justify-center text-ink-500 transition hover:text-ink-900 disabled:opacity-30 dark:hover:text-white"
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
          onChange(Number.isFinite(n) ? Math.min(MAX_QTY, Math.max(1, n)) : 1);
        }}
        className="h-full w-8 bg-transparent text-center text-[15px] font-semibold tabular-nums text-ink-900 outline-none dark:text-ink-50"
      />
      <button
        type="button"
        aria-label={`Increase ${label}`}
        disabled={value >= MAX_QTY}
        onClick={() => onChange(Math.min(MAX_QTY, value + 1))}
        className="flex h-full w-9 items-center justify-center text-ink-500 transition hover:text-ink-900 disabled:opacity-30 dark:hover:text-white"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

function PeoplePicker({
  people,
  selected,
  onToggle,
  onSetAll,
}: {
  people: Person[];
  selected: string[];
  onToggle: (id: string) => void;
  onSetAll: (ids: string[]) => void;
}) {
  const all = people.length > 0 && people.every((p) => selected.includes(p.id));
  return (
    <div className="flex flex-wrap gap-1.5">
      <button
        type="button"
        aria-pressed={all}
        onClick={() => onSetAll(all ? [] : people.map((p) => p.id))}
        className={cx(
          'inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition',
          all
            ? 'border-brand-500 bg-brand-500 text-white dark:border-brand-400 dark:bg-brand-500 dark:text-ink-950'
            : 'border-ink-200 text-ink-600 hover:border-ink-300 dark:border-ink-700 dark:text-ink-300',
        )}
      >
        {all && <Check className="h-3.5 w-3.5" />} Everyone
      </button>
      {people.map((p, i) => {
        const on = selected.includes(p.id);
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(p.id)}
            className={cx(
              'inline-flex h-8 items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-3 text-xs font-medium transition',
              on
                ? 'border-brand-300 bg-brand-50 text-brand-800 dark:border-brand-700 dark:bg-brand-950 dark:text-brand-200'
                : 'border-ink-200 text-ink-500 opacity-80 hover:opacity-100 dark:border-ink-700 dark:text-ink-400',
            )}
          >
            <Avatar name={p.name} index={i} size="sm" />
            {p.name || 'Unnamed'}
            {on && <Check className="h-3 w-3" />}
          </button>
        );
      })}
    </div>
  );
}

function AddItemForm({ bill, currency, api }: { bill: Bill; currency: Currency; api: BillApi }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState(1);
  const [consumers, setConsumers] = useState<string[]>([]);
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});

  const submit = () => {
    const errs: typeof errors = {};
    if (!name.trim()) errs.name = 'Give the item a name';
    const p = parseMoney(price, currency, 'Price');
    if (!p.ok) errs.price = p.error;
    else if (p.value <= 0) errs.price = 'Enter a price above zero';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    api.addItem({
      name: name.trim(),
      price: price.trim().replace(/,/g, ''),
      quantity: qty,
      consumerIds: consumers.filter((c) => bill.people.some((p) => p.id === c)),
      coveredById: null,
    });
    setName('');
    setPrice('');
    setQty(1);
    setConsumers([]);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="rounded-2xl bg-ink-50 p-4 dark:bg-ink-850/60"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 sm:grid-cols-[minmax(0,1fr)_150px_auto]">
        <div className="col-span-2 sm:col-span-1">
          <Label htmlFor="new-item-name">Item</Label>
          <TextInput
            id="new-item-name"
            placeholder="e.g. Chicken Karahi"
            value={name}
            maxLength={60}
            error={errors.name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((x) => ({ ...x, name: undefined }));
            }}
          />
          <FieldError>{errors.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="new-item-price">Unit price</Label>
          <TextInput
            id="new-item-price"
            inputMode="decimal"
            placeholder={currency.decimals ? '0.00' : '0'}
            prefix={currency.symbol}
            value={price}
            error={errors.price}
            onChange={(e) => {
              setPrice(e.target.value);
              setErrors((x) => ({ ...x, price: undefined }));
            }}
            inputClassName="tabular-nums"
          />
          <FieldError>{errors.price}</FieldError>
        </div>
        <div>
          <Label>Qty</Label>
          <QtyStepper value={qty} onChange={setQty} label="quantity" />
        </div>
      </div>
      {bill.people.length > 0 && (
        <div className="mt-3">
          <Label>Who had it?</Label>
          <PeoplePicker
            people={bill.people}
            selected={consumers}
            onToggle={(id) => setConsumers((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))}
            onSetAll={setConsumers}
          />
        </div>
      )}
      <Button type="submit" variant="primary" className="mt-4 w-full sm:w-auto" icon={<Plus className="h-4 w-4" />}>
        Add item
      </Button>
    </form>
  );
}

function ItemRow({
  item,
  index,
  bill,
  result,
  api,
  onRemove,
}: {
  item: Item;
  index: number;
  bill: Bill;
  result: BillResult;
  api: BillApi;
  onRemove: () => void;
}) {
  const c = result.currency;
  const priceErr = result.fieldErrors[`item:${item.id}:price`];
  const p = parseMoney(item.price, c);
  const line = p.ok ? p.value * item.quantity : null;
  const consumers = item.consumerIds.filter((id) => bill.people.some((x) => x.id === id));
  const unassigned = bill.splitMode === 'items' && consumers.length === 0 && bill.people.length > 0;
  const [showTreat, setShowTreat] = useState(!!item.coveredById);
  const coverer = bill.people.find((x) => x.id === item.coveredById);

  return (
    <li className="animate-fade-up rounded-2xl border border-ink-200/80 p-3.5 transition hover:border-ink-300 dark:border-ink-800 dark:hover:border-ink-700 sm:p-4">
      <div className="flex items-start gap-2">
        <span className="mt-2.5 w-5 shrink-0 text-xs font-semibold tabular-nums text-ink-400">{index + 1}</span>
        <div className="min-w-0 flex-1">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_140px_auto]">
            <TextInput
              aria-label="Item name"
              className="col-span-2 sm:col-span-1"
              value={item.name}
              maxLength={60}
              placeholder="Item name"
              onChange={(e) => api.updateItem(item.id, { name: e.target.value })}
              inputClassName="font-medium"
            />
            <TextInput
              aria-label="Unit price"
              inputMode="decimal"
              prefix={c.symbol}
              value={item.price}
              error={priceErr}
              onChange={(e) => api.updateItem(item.id, { price: e.target.value })}
              inputClassName="tabular-nums"
            />
            <QtyStepper value={item.quantity} onChange={(n) => api.updateItem(item.id, { quantity: n })} label={`quantity of ${item.name}`} />
          </div>
          <FieldError>{priceErr}</FieldError>
          {bill.people.length > 0 && (
            <div className="mt-3">
              <PeoplePicker
                people={bill.people}
                selected={consumers}
                onToggle={(pid) => api.toggleConsumer(item.id, pid)}
                onSetAll={(ids) => api.setConsumers(item.id, ids)}
              />
            </div>
          )}
          {unassigned && (
            <p className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400">
              Not assigned — will be split equally among everyone.
            </p>
          )}
          {showTreat && bill.people.length > 0 && (
            <div className="mt-3 flex animate-fade-up flex-wrap items-center gap-2 rounded-xl bg-amber-50/70 p-2.5 dark:bg-amber-950/20">
              <Gift className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <label htmlFor={`cover-${item.id}`} className="text-xs font-medium text-ink-700 dark:text-ink-300">
                Paid for by
              </label>
              <Select
                id={`cover-${item.id}`}
                className="min-w-[150px] flex-1"
                value={item.coveredById ?? ''}
                onChange={(e) => api.updateItem(item.id, { coveredById: e.target.value || null })}
              >
                <option value="">Whoever had it</option>
                {bill.people.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name || 'Unnamed'}
                  </option>
                ))}
              </Select>
              {coverer && (
                <p className="basis-full text-xs text-ink-500 dark:text-ink-400">
                  {coverer.name} pays the full cost (plus its share of tax & charges).
                </p>
              )}
            </div>
          )}
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-0.5">
              <Button
                size="sm"
                variant="ghost"
                aria-expanded={showTreat}
                icon={<Gift className="h-4 w-4" />}
                onClick={() => {
                  if (showTreat) api.updateItem(item.id, { coveredById: null });
                  setShowTreat(!showTreat);
                }}
                className={item.coveredById ? 'text-amber-700 dark:text-amber-400' : ''}
              >
                <span className="sm:hidden">{showTreat ? 'No treat' : 'Treat'}</span>
                <span className="hidden sm:inline">{showTreat ? 'Remove treat' : 'Someone’s treating'}</span>
              </Button>
              <IconButton label="Duplicate item" onClick={() => api.duplicateItem(item.id)}>
                <Copy className="h-4 w-4" />
              </IconButton>
              <IconButton label="Delete item" tone="danger" onClick={onRemove}>
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </div>
            <span className="shrink-0 text-[15px] font-semibold tabular-nums text-ink-900 dark:text-ink-50">
              {line !== null ? formatMoney(line, c) : '—'}
            </span>
          </div>
        </div>
      </div>
    </li>
  );
}

export function ItemsSection({ bill, result, api }: { bill: Bill; result: BillResult; api: BillApi }) {
  const notify = useToast();
  const c = result.currency;
  return (
    <Card id="items">
      <CardHeader
        icon={<UtensilsCrossed className="h-5 w-5" />}
        title="Items"
        subtitle={
          bill.items.length
            ? `${bill.items.length} item${bill.items.length > 1 ? 's' : ''} · ${formatMoney(result.itemsSubtotal, c)} before tax`
            : 'Add what everyone ordered'
        }
      />
      {bill.splitMode !== 'items' && bill.items.length > 0 && (
        <p className="mb-4 rounded-xl bg-ink-100 px-3 py-2 text-xs text-ink-600 dark:bg-ink-800 dark:text-ink-300">
          You’re using a quick split — items set the bill total, but who-had-what is ignored.
        </p>
      )}
      <AddItemForm bill={bill} currency={c} api={api} />
      {bill.items.length > 0 && (
        <ul className="mt-4 space-y-3">
          {bill.items.map((item, i) => (
            <ItemRow
              key={item.id}
              item={item}
              index={i}
              bill={bill}
              result={result}
              api={api}
              onRemove={() => {
                api.removeItem(item.id);
                notify(`Deleted ${item.name || 'item'}`, { action: { label: 'Undo', onClick: api.undo } });
              }}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

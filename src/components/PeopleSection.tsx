import { useRef, useState } from 'react';
import { Users, UserPlus, X, Sparkles } from 'lucide-react';
import type { Bill } from '../lib/types';
import type { BillResult } from '../lib/calc';
import type { BillApi } from '../hooks/useBill';
import { formatMoney } from '../lib/money';
import { useToast } from '../hooks/useToast';
import { Avatar, Button, Card, CardHeader, FieldError, IconButton, TextInput } from './ui';

const MAX_PEOPLE = 30;

export function PeopleSection({
  bill,
  result,
  api,
  onLoadSample,
}: {
  bill: Bill;
  result: BillResult;
  api: BillApi;
  onLoadSample: () => void;
}) {
  const isEmptyBill = bill.people.length === 0 && bill.items.length === 0;
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const notify = useToast();
  const totals = new Map(result.people.map((p) => [p.person.id, p.total]));

  const add = () => {
    const n = name.trim();
    if (!n) return setError('Enter a name');
    if (n.length > 40) return setError('Name is too long (max 40 characters)');
    if (bill.people.some((p) => p.name.trim().toLowerCase() === n.toLowerCase()))
      return setError(`${n} is already on this bill`);
    if (bill.people.length >= MAX_PEOPLE) return setError(`You can add up to ${MAX_PEOPLE} people`);
    api.addPerson(n);
    setName('');
    setError('');
    inputRef.current?.focus();
  };

  const remove = (id: string, personName: string) => {
    api.removePerson(id);
    notify(`Removed ${personName || 'person'}`, { action: { label: 'Undo', onClick: api.undo } });
  };

  const dupNames = new Set<string>();
  const seen = new Set<string>();
  bill.people.forEach((p) => {
    const k = p.name.trim().toLowerCase();
    if (seen.has(k)) dupNames.add(k);
    seen.add(k);
  });

  return (
    <Card id="people">
      <CardHeader
        icon={<Users className="h-5 w-5" />}
        title="People"
        subtitle={bill.people.length ? `${bill.people.length} at the table` : 'Who’s splitting this bill?'}
      />
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <TextInput
          ref={inputRef}
          className="flex-1"
          placeholder="Add a name"
          aria-label="New person name"
          value={name}
          error={error}
          maxLength={40}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError('');
          }}
        />
        <Button type="submit" variant="primary" icon={<UserPlus className="h-4 w-4" />}>
          <span className="hidden sm:inline">Add</span>
        </Button>
      </form>
      <FieldError>{error}</FieldError>

      {bill.people.length > 0 ? (
        <ul className="mt-4 divide-y divide-ink-100 dark:divide-ink-800">
          {bill.people.map((p, i) => {
            const blank = !p.name.trim();
            const dup = dupNames.has(p.name.trim().toLowerCase());
            return (
              <li key={p.id} className="flex animate-fade-up items-center gap-3 py-2.5">
                <Avatar name={p.name} index={i} />
                <div className="min-w-0 flex-1">
                  <input
                    aria-label={`Name of person ${i + 1}`}
                    value={p.name}
                    maxLength={40}
                    onChange={(e) => api.renamePerson(p.id, e.target.value)}
                    className="w-full rounded-lg bg-transparent px-1.5 py-1 text-[15px] font-medium text-ink-900 outline-none transition hover:bg-ink-50 focus:bg-ink-50 focus:ring-2 focus:ring-brand-200 dark:text-ink-50 dark:hover:bg-ink-800 dark:focus:bg-ink-800 dark:focus:ring-brand-900"
                  />
                  {(blank || dup) && (
                    <p className="px-1.5 text-xs text-red-600 dark:text-red-400">
                      {blank ? 'Name can’t be empty' : 'Two people share this name'}
                    </p>
                  )}
                </div>
                <span className="text-right text-sm font-semibold tabular-nums text-ink-800 dark:text-ink-100">
                  {result.ready ? formatMoney(totals.get(p.id) ?? 0, result.currency) : '—'}
                </span>
                <IconButton label={`Remove ${p.name}`} tone="danger" onClick={() => remove(p.id, p.name)}>
                  <X className="h-4 w-4" />
                </IconButton>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-ink-200 px-4 py-6 text-center dark:border-ink-700">
          <p className="text-sm text-ink-500 dark:text-ink-400">No one here yet. Add everyone who’s sharing the bill.</p>
          {isEmptyBill && (
            <Button size="sm" variant="ghost" className="mt-2 text-brand-700 dark:text-brand-400" icon={<Sparkles className="h-4 w-4" />} onClick={onLoadSample}>
              Or try a sample bill
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

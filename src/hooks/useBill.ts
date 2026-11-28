import { useCallback, useEffect, useRef, useState } from 'react';
import type { Bill, Charge, ChargeMode, Item, SplitMode } from '../lib/types';
import { blankBill } from '../lib/defaults';
import { uid } from '../lib/id';

const STORAGE_KEY = 'hissa:bill:v1';
/** Bills saved before the rename to Hissa (from BillBuddy / Tabsy) are picked up once. */
const LEGACY_KEY = 'billbuddy:bill:v1';

function isBill(x: unknown): x is Bill {
  if (!x || typeof x !== 'object') return false;
  const b = x as Partial<Bill>;
  return (
    typeof b.currency === 'string' &&
    Array.isArray(b.people) &&
    Array.isArray(b.items) &&
    typeof b.tax === 'object' &&
    typeof b.service === 'object' &&
    typeof b.discount === 'object'
  );
}

/** Earlier versions pre-filled a demo dinner; never show it to anyone again. */
function isOldDemoBill(b: Bill): boolean {
  const demoIds = new Set(['p-ayesha', 'p-bilal', 'p-hamza', 'p-sana', 'i-karahi', 'i-seekh', 'i-naan', 'i-daal']);
  return b.people.some((p) => demoIds.has(p.id)) || b.items.some((i) => demoIds.has(i.id));
}

function load(): Bill {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('tabsy:bill:v1') ?? localStorage.getItem(LEGACY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isBill(parsed) && !isOldDemoBill(parsed)) return { ...blankBill(), ...parsed };
    }
  } catch {
    /* storage unavailable or corrupted: start fresh */
  }
  return blankBill();
}

export type ChargeKey = 'tax' | 'service' | 'discount';

export function useBill() {
  const [bill, setBill] = useState<Bill>(load);
  const [saved, setSaved] = useState<'saved' | 'error'>('saved');
  const undoRef = useRef<Bill | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(bill));
        setSaved('saved');
      } catch {
        setSaved('error');
      }
    }, 150);
    return () => clearTimeout(t);
  }, [bill]);

  const update = useCallback((fn: (b: Bill) => Bill, snapshot = false) => {
    setBill((prev) => {
      if (snapshot) undoRef.current = prev;
      return { ...fn(prev), updatedAt: Date.now() };
    });
  }, []);

  const api = {
    setRestaurant: (restaurantName: string) => update((b) => ({ ...b, restaurantName })),
    setCurrency: (currency: string) => update((b) => ({ ...b, currency })),
    setReceiptTotal: (receiptTotal: string) => update((b) => ({ ...b, receiptTotal })),
    setCharge: (key: ChargeKey, patch: Partial<Charge>) => update((b) => ({ ...b, [key]: { ...b[key], ...patch } })),
    setChargeMode: (key: ChargeKey, mode: ChargeMode) =>
      update((b) => (b[key].mode === mode ? b : { ...b, [key]: { mode, value: '' } })),

    addPerson: (name: string) => {
      const id = uid();
      update((b) => ({ ...b, people: [...b.people, { id, name }] }));
      return id;
    },
    renamePerson: (id: string, name: string) =>
      update((b) => ({ ...b, people: b.people.map((p) => (p.id === id ? { ...p, name } : p)) })),
    removePerson: (id: string) =>
      update((b) => {
        const { [id]: _p, ...customPercents } = b.customPercents;
        const { [id]: _a, ...customAmounts } = b.customAmounts;
        return {
          ...b,
          people: b.people.filter((p) => p.id !== id),
          items: b.items.map((it) => ({
            ...it,
            consumerIds: it.consumerIds.filter((c) => c !== id),
            coveredById: it.coveredById === id ? null : it.coveredById,
          })),
          customPercents,
          customAmounts,
          paidById: b.paidById === id ? null : b.paidById,
        };
      }, true),

    addItem: (item: Omit<Item, 'id'>) => {
      const id = uid();
      update((b) => ({ ...b, items: [...b.items, { ...item, id }] }));
      return id;
    },
    updateItem: (id: string, patch: Partial<Item>) =>
      update((b) => ({ ...b, items: b.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) })),
    removeItem: (id: string) => update((b) => ({ ...b, items: b.items.filter((it) => it.id !== id) }), true),
    duplicateItem: (id: string) =>
      update((b) => {
        const i = b.items.findIndex((it) => it.id === id);
        if (i < 0) return b;
        const items = [...b.items];
        items.splice(i + 1, 0, { ...b.items[i], id: uid() });
        return { ...b, items };
      }),
    toggleConsumer: (itemId: string, personId: string) =>
      update((b) => ({
        ...b,
        items: b.items.map((it) =>
          it.id !== itemId
            ? it
            : {
                ...it,
                consumerIds: it.consumerIds.includes(personId)
                  ? it.consumerIds.filter((c) => c !== personId)
                  : [...it.consumerIds, personId],
              },
        ),
      })),
    setConsumers: (itemId: string, consumerIds: string[]) =>
      update((b) => ({ ...b, items: b.items.map((it) => (it.id === itemId ? { ...it, consumerIds } : it)) })),

    setSplitMode: (splitMode: SplitMode) => update((b) => ({ ...b, splitMode })),
    setCustomPercent: (pid: string, v: string) =>
      update((b) => ({ ...b, customPercents: { ...b.customPercents, [pid]: v } })),
    setCustomAmount: (pid: string, v: string) =>
      update((b) => ({ ...b, customAmounts: { ...b.customAmounts, [pid]: v } })),
    setCustomPercents: (customPercents: Record<string, string>) => update((b) => ({ ...b, customPercents })),
    setCustomAmounts: (customAmounts: Record<string, string>) => update((b) => ({ ...b, customAmounts })),
    setPaidBy: (paidById: string | null) => update((b) => ({ ...b, paidById })),

    reset: () => update(() => blankBill(), true),
    undo: () => {
      const prev = undoRef.current;
      if (prev) {
        undoRef.current = null;
        setBill(prev);
      }
    },
  };

  return { bill, api, saved };
}

export type BillApi = ReturnType<typeof useBill>['api'];

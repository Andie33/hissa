import type { Bill, Charge, Item, Person } from './types';
import { getCurrency, type Currency } from './currencies';
import { allocate, formatMoney, HUNDRED_PERCENT, parseMoney, parsePercent, percentOf } from './money';

export interface Issue {
  level: 'error' | 'warning';
  message: string;
}

export interface PersonLine {
  itemId: string;
  name: string;
  quantity: number;
  /** Amount charged to this person for the item (minor units). */
  amount: number;
  /** Number of people sharing the item. */
  sharedBy: number;
  note?: string;
}

export interface PersonResult {
  person: Person;
  lines: PersonLine[];
  subtotal: number;
  tax: number;
  service: number;
  discount: number;
  total: number;
  /** Fraction of the bill for this person, in percent units (1e-4 %). Informational. */
  shareUnits: number;
}

export interface Transfer {
  fromId: string;
  toId: string;
  amount: number;
}

export interface BillResult {
  currency: Currency;
  issues: Issue[];
  fieldErrors: Record<string, string>;
  /** True when per-person results can be shown. */
  ready: boolean;
  subtotal: number;
  tax: number;
  service: number;
  discount: number;
  total: number;
  totalSource: 'items' | 'receipt' | 'none';
  receiptTotal: number | null;
  /** computed total − receipt total, when both are known in item mode. */
  receiptDifference: number;
  itemsSubtotal: number;
  people: PersonResult[];
  sumOfShares: number;
  balanced: boolean;
  settlement: Transfer[];
  unassignedItemIds: string[];
}

interface ParsedCharge {
  mode: Charge['mode'];
  /** percent units when mode=percent, minor units when mode=amount */
  value: number;
}

function parseCharge(
  charge: Charge,
  currency: Currency,
  key: string,
  label: string,
  fieldErrors: Record<string, string>,
): ParsedCharge {
  const r = charge.mode === 'percent' ? parsePercent(charge.value, label) : parseMoney(charge.value, currency, label);
  if (!r.ok) {
    fieldErrors[key] = r.error;
    return { mode: charge.mode, value: 0 };
  }
  if (charge.mode === 'percent' && r.value > HUNDRED_PERCENT) {
    if (key === 'discount') {
      fieldErrors[key] = 'Discount can’t exceed 100%';
      return { mode: charge.mode, value: 0 };
    }
    if (r.value > 10 * HUNDRED_PERCENT) {
      fieldErrors[key] = `${label} looks too high`;
      return { mode: charge.mode, value: 0 };
    }
  }
  return { mode: charge.mode, value: r.value };
}

function chargeOn(subtotal: number, c: ParsedCharge): number {
  return c.mode === 'percent' ? percentOf(subtotal, c.value) : c.value;
}

export function lineTotal(item: Item, currency: Currency): number | null {
  const r = parseMoney(item.price, currency, 'Price');
  if (!r.ok) return null;
  return r.value * Math.max(0, Math.floor(item.quantity || 0));
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

export function computeBill(bill: Bill): BillResult {
  const currency = getCurrency(bill.currency);
  const issues: Issue[] = [];
  const fieldErrors: Record<string, string> = {};
  const people = bill.people;
  const personIds = new Set(people.map((p) => p.id));
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name.trim() || 'Someone';

  const tax = parseCharge(bill.tax, currency, 'tax', 'Tax', fieldErrors);
  const service = parseCharge(bill.service, currency, 'service', 'Service charge', fieldErrors);
  const discount = parseCharge(bill.discount, currency, 'discount', 'Discount', fieldErrors);

  let receiptTotal: number | null = null;
  if (bill.receiptTotal.trim() !== '') {
    const r = parseMoney(bill.receiptTotal, currency, 'Bill total');
    if (r.ok) receiptTotal = r.value;
    else fieldErrors.receiptTotal = r.error;
  }

  // ---- Items ----
  const lineTotals = new Map<string, number>();
  let itemsSubtotal = 0;
  bill.items.forEach((item) => {
    const r = parseMoney(item.price, currency, 'Price');
    if (!r.ok) {
      fieldErrors[`item:${item.id}:price`] = r.error;
      return;
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      fieldErrors[`item:${item.id}:qty`] = 'Quantity must be at least 1';
      return;
    }
    const lt = r.value * item.quantity;
    lineTotals.set(item.id, lt);
    itemsSubtotal += lt;
  });
  const hasItems = bill.items.length > 0 && itemsSubtotal > 0;

  const empty = (): BillResult => ({
    currency,
    issues,
    fieldErrors,
    ready: false,
    subtotal: 0,
    tax: 0,
    service: 0,
    discount: 0,
    total: 0,
    totalSource: 'none',
    receiptTotal,
    receiptDifference: 0,
    itemsSubtotal,
    people: [],
    sumOfShares: 0,
    balanced: false,
    settlement: [],
    unassignedItemIds: [],
  });

  // ---- Bill-level totals ----
  let subtotal = 0;
  let taxAmt = 0;
  let serviceAmt = 0;
  let discountAmt = 0;
  let totalSource: BillResult['totalSource'] = 'none';

  if (hasItems) {
    subtotal = itemsSubtotal;
    taxAmt = chargeOn(subtotal, tax);
    serviceAmt = chargeOn(subtotal, service);
    discountAmt = chargeOn(subtotal, discount);
    totalSource = 'items';
  } else if (receiptTotal !== null && receiptTotal > 0) {
    // Back-solve the pre-tax subtotal from the receipt total:
    // T = S + (pt·S + At) + (ps·S + As) − (pd·S + Ad)
    const fixed = (c: ParsedCharge) => (c.mode === 'amount' ? c.value : 0);
    const rate = (c: ParsedCharge) => (c.mode === 'percent' ? c.value : 0);
    const num = receiptTotal - fixed(tax) - fixed(service) + fixed(discount);
    const den = HUNDRED_PERCENT + rate(tax) + rate(service) - rate(discount);
    if (num < 0 || den <= 0) {
      fieldErrors.receiptTotal = 'Tax and charges are larger than the bill total';
    } else {
      const s0 = Number((BigInt(num) * BigInt(HUNDRED_PERCENT) * 2n + BigInt(den)) / (BigInt(den) * 2n));
      taxAmt = chargeOn(s0, tax);
      serviceAmt = chargeOn(s0, service);
      discountAmt = chargeOn(s0, discount);
      subtotal = receiptTotal - taxAmt - serviceAmt + discountAmt; // absorbs rounding
      totalSource = 'receipt';
    }
  }

  const total = subtotal + taxAmt + serviceAmt - discountAmt;

  if (totalSource !== 'none' && total < 0) {
    fieldErrors.discount = 'Discount is larger than the bill';
  }

  let receiptDifference = 0;
  if (totalSource === 'items' && receiptTotal !== null && receiptTotal > 0 && receiptTotal !== total) {
    receiptDifference = total - receiptTotal;
    issues.push({
      level: 'warning',
      message: `Items + charges come to ${formatMoney(total, currency)}, but the receipt says ${formatMoney(
        receiptTotal,
        currency,
      )} (${receiptDifference > 0 ? 'over' : 'short'} by ${formatMoney(Math.abs(receiptDifference), currency)}). Check for missing items or charges.`,
    });
  }

  if (people.length === 0) {
    issues.push({ level: 'error', message: 'Add at least one person to split the bill.' });
  }
  if (totalSource === 'none') {
    issues.push({
      level: 'error',
      message:
        bill.splitMode === 'items'
          ? 'Add items with prices to split by item.'
          : 'Enter the total bill amount or add some items.',
    });
  }
  if (bill.splitMode === 'items' && !hasItems && totalSource === 'receipt') {
    issues.push({ level: 'error', message: 'Itemised split needs at least one priced item. Add items or use a quick split.' });
  }

  const blocking = Object.keys(fieldErrors).length > 0;
  if (blocking) {
    issues.unshift({ level: 'error', message: 'Fix the highlighted fields to see results.' });
  }
  if (people.length === 0 || totalSource === 'none' || blocking || (bill.splitMode === 'items' && !hasItems)) {
    return { ...empty(), subtotal, tax: taxAmt, service: serviceAmt, discount: discountAmt, total, totalSource };
  }

  // ---- Per-person allocation ----
  const idx = new Map(people.map((p, i) => [p.id, i]));
  const lines: PersonLine[][] = people.map(() => []);
  let personSub: number[] = people.map(() => 0);
  let personTax: number[];
  let personService: number[];
  let personDiscount: number[];
  let personTotal: number[];
  const unassignedItemIds: string[] = [];

  if (bill.splitMode === 'items') {
    bill.items.forEach((item, itemIndex) => {
      const lt = lineTotals.get(item.id) ?? 0;
      let consumers = item.consumerIds.filter((id) => personIds.has(id));
      if (consumers.length === 0) {
        unassignedItemIds.push(item.id);
        consumers = people.map((p) => p.id);
      }
      // keep consumer order stable with the people list
      consumers.sort((a, b) => idx.get(a)! - idx.get(b)!);
      const shares = allocate(lt, consumers.map(() => 1), itemIndex);
      const coverer = item.coveredById && personIds.has(item.coveredById) ? item.coveredById : null;
      const itemName = item.name.trim() || 'Untitled item';

      if (!coverer) {
        consumers.forEach((cid, k) => {
          const i = idx.get(cid)!;
          personSub[i] += shares[k];
          lines[i].push({
            itemId: item.id,
            name: itemName,
            quantity: item.quantity,
            amount: shares[k],
            sharedBy: consumers.length,
            note: consumers.length > 1 ? `split ${consumers.length} ways` : undefined,
          });
        });
      } else {
        const ci = idx.get(coverer)!;
        const others = consumers.filter((c) => c !== coverer);
        const coversSelf = consumers.includes(coverer);
        personSub[ci] += lt;
        lines[ci].push({
          itemId: item.id,
          name: itemName,
          quantity: item.quantity,
          amount: lt,
          sharedBy: consumers.length,
          note: others.length
            ? `${coversSelf ? 'shared, ' : ''}paid for ${joinNames(others.map(nameOf))}`
            : undefined,
        });
        others.forEach((cid) => {
          const i = idx.get(cid)!;
          lines[i].push({
            itemId: item.id,
            name: itemName,
            quantity: item.quantity,
            amount: 0,
            sharedBy: consumers.length,
            note: `covered by ${nameOf(coverer)}`,
          });
        });
      }
    });
    if (unassignedItemIds.length) {
      issues.push({
        level: 'warning',
        message: `${unassignedItemIds.length} item${unassignedItemIds.length > 1 ? 's are' : ' is'} not assigned to anyone, so ${
          unassignedItemIds.length > 1 ? 'they are' : 'it is'
        } split equally among everyone.`,
      });
    }
    personTax = allocate(taxAmt, personSub, 0);
    personService = allocate(serviceAmt, personSub, 1);
    personDiscount = allocate(discountAmt, personSub, 2);
    personTotal = people.map((_, i) => personSub[i] + personTax[i] + personService[i] - personDiscount[i]);
  } else {
    let weights: number[] = people.map(() => 1);
    let finals: number[] | null = null;

    if (bill.splitMode === 'percent') {
      let sum = 0;
      let bad = false;
      weights = people.map((p) => {
        const r = parsePercent(bill.customPercents[p.id] ?? '', 'Percentage');
        if (!r.ok) {
          fieldErrors[`pct:${p.id}`] = r.error;
          bad = true;
          return 0;
        }
        sum += r.value;
        return r.value;
      });
      if (!bad && sum !== HUNDRED_PERCENT) {
        const diff = HUNDRED_PERCENT - sum;
        const fmt = (u: number) => `${(Math.abs(u) / 10000).toFixed(4).replace(/\.?0+$/, '')}%`;
        fieldErrors.percentTotal =
          diff > 0 ? `Percentages add up to ${fmt(sum)} — ${fmt(diff)} left to assign` : `Percentages add up to ${fmt(sum)} — ${fmt(diff)} too much`;
        bad = true;
      }
      if (bad) {
        issues.unshift({ level: 'error', message: fieldErrors.percentTotal ?? 'Fix the highlighted percentages.' });
        return { ...empty(), subtotal, tax: taxAmt, service: serviceAmt, discount: discountAmt, total, totalSource };
      }
    } else if (bill.splitMode === 'amount') {
      let sum = 0;
      let bad = false;
      finals = people.map((p) => {
        const r = parseMoney(bill.customAmounts[p.id] ?? '', currency, 'Amount');
        if (!r.ok) {
          fieldErrors[`amt:${p.id}`] = r.error;
          bad = true;
          return 0;
        }
        sum += r.value;
        return r.value;
      });
      if (!bad && sum !== total) {
        const diff = total - sum;
        fieldErrors.amountTotal =
          diff > 0
            ? `Amounts add up to ${formatMoney(sum, currency)} — ${formatMoney(diff, currency)} left to assign`
            : `Amounts add up to ${formatMoney(sum, currency)} — ${formatMoney(-diff, currency)} more than the bill`;
        bad = true;
      }
      if (bad) {
        issues.unshift({ level: 'error', message: fieldErrors.amountTotal ?? 'Fix the highlighted amounts.' });
        return { ...empty(), subtotal, tax: taxAmt, service: serviceAmt, discount: discountAmt, total, totalSource };
      }
      weights = finals;
    }

    personTotal = finals ?? allocate(total, weights, 0);
    personTax = allocate(taxAmt, personTotal, 0);
    personService = allocate(serviceAmt, personTotal, 1);
    personDiscount = allocate(discountAmt, personTotal, 2);
    personSub = people.map((_, i) => personTotal[i] - personTax[i] - personService[i] + personDiscount[i]);
  }

  const sumOfShares = personTotal.reduce((a, b) => a + b, 0);
  const results: PersonResult[] = people.map((person, i) => ({
    person,
    lines: lines[i],
    subtotal: personSub[i],
    tax: personTax[i],
    service: personService[i],
    discount: personDiscount[i],
    total: personTotal[i],
    shareUnits: total > 0 ? Math.round((personTotal[i] / total) * HUNDRED_PERCENT) : 0,
  }));

  // ---- Settlement ----
  const settlement: Transfer[] = [];
  if (bill.paidById && personIds.has(bill.paidById)) {
    results.forEach((r) => {
      if (r.person.id !== bill.paidById && r.total > 0) {
        settlement.push({ fromId: r.person.id, toId: bill.paidById!, amount: r.total });
      }
    });
  }

  return {
    currency,
    issues,
    fieldErrors,
    ready: true,
    subtotal,
    tax: taxAmt,
    service: serviceAmt,
    discount: discountAmt,
    total,
    totalSource,
    receiptTotal,
    receiptDifference,
    itemsSubtotal,
    people: results,
    sumOfShares,
    balanced: sumOfShares === total,
    settlement,
    unassignedItemIds,
  };
}

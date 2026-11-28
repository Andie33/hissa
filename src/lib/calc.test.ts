import { describe, expect, it } from 'vitest';
import { computeBill } from './calc';
import { blankBill } from './defaults';
import type { Bill } from './types';
import { allocate, parseMoney, percentOf, formatPlain } from './money';
import { getCurrency } from './currencies';

const PKR = getCurrency('PKR');

describe('money', () => {
  it('parses decimals without float error', () => {
    expect(parseMoney('0.1', PKR)).toEqual({ ok: true, value: 10 });
    expect(parseMoney('1,250.55', PKR)).toEqual({ ok: true, value: 125055 });
    expect(parseMoney('1.234', PKR).ok).toBe(false);
    expect(parseMoney('abc', PKR).ok).toBe(false);
    expect(parseMoney('-5', PKR).ok).toBe(false);
  });
  it('allocates exactly', () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(100, [1, 1, 1], 1)).toEqual([33, 34, 33]);
    expect(allocate(1000, [0, 0])).toEqual([500, 500]);
    const r = allocate(999_999_999, [3, 7, 11, 13]);
    expect(r.reduce((a, b) => a + b, 0)).toBe(999_999_999);
  });
  it('rounds percentages half up', () => {
    expect(percentOf(949000, 160000)).toBe(151840);
    expect(percentOf(5, 50 * 10000)).toBe(3);
  });
  it('formats', () => {
    expect(formatPlain(1098290, 2)).toBe('10,982.90');
  });
});

describe('computeBill', () => {
  it('sample bill matches receipt and shares add up', () => {
    const r = computeBill(sampleBill());
    expect(r.ready).toBe(true);
    expect(r.total).toBe(1098290);
    expect(r.receiptDifference).toBe(0);
    expect(r.sumOfShares).toBe(r.total);
    expect(r.issues.filter((i) => i.level === 'error')).toHaveLength(0);
    expect(r.settlement).toHaveLength(3);
    // Sana's kheer is covered by Bilal
    const sana = r.people.find((p) => p.person.name === 'Sana')!;
    expect(sana.lines.find((l) => l.itemId === 'i-kheer')!.amount).toBe(0);
  });

  it('awkward thirds still add up across modes', () => {
    const b = sampleBill();
    b.people = b.people.slice(0, 3);
    b.items = [{ id: 'x', name: 'Pizza', price: '1000', quantity: 1, consumerIds: b.people.map((p) => p.id), coveredById: null }];
    b.tax = { mode: 'percent', value: '17.5' };
    b.service = { mode: 'amount', value: '99.99' };
    b.discount = { mode: 'percent', value: '7.25' };
    b.receiptTotal = '';
    for (const mode of ['items', 'equal'] as const) {
      b.splitMode = mode;
      const r = computeBill(b);
      expect(r.ready).toBe(true);
      expect(r.sumOfShares).toBe(r.total);
      for (const p of r.people) expect(p.subtotal + p.tax + p.service - p.discount).toBe(p.total);
    }
  });

  it('validates percentages', () => {
    const b = sampleBill();
    b.splitMode = 'percent';
    b.customPercents = { 'p-ayesha': '40', 'p-bilal': '30', 'p-hamza': '20', 'p-sana': '5' };
    let r = computeBill(b);
    expect(r.ready).toBe(false);
    expect(r.fieldErrors.percentTotal).toMatch(/5% left/);
    b.customPercents['p-sana'] = '10';
    r = computeBill(b);
    expect(r.ready).toBe(true);
    expect(r.sumOfShares).toBe(r.total);
  });

  it('validates custom amounts', () => {
    const b = sampleBill();
    b.splitMode = 'amount';
    b.customAmounts = { 'p-ayesha': '3000', 'p-bilal': '3000', 'p-hamza': '3000', 'p-sana': '1982.89' };
    expect(computeBill(b).ready).toBe(false);
    b.customAmounts['p-sana'] = '1982.90';
    const r = computeBill(b);
    expect(r.ready).toBe(true);
    expect(r.people[3].total).toBe(198290);
  });

  it('back-solves charges from a receipt total with no items', () => {
    const b = blankBill();
    b.people = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
    b.splitMode = 'equal';
    b.receiptTotal = '10000';
    b.tax = { mode: 'percent', value: '16' };
    b.service = { mode: 'percent', value: '5' };
    const r = computeBill(b);
    expect(r.ready).toBe(true);
    expect(r.total).toBe(1000000);
    expect(r.subtotal + r.tax + r.service - r.discount).toBe(1000000);
    expect(r.people.map((p) => p.total)).toEqual([333334, 333333, 333333]);
  });

  it('itemised mode needs items', () => {
    const b = blankBill();
    b.people = [{ id: 'a', name: 'A' }];
    b.receiptTotal = '500';
    expect(computeBill(b).ready).toBe(false);
  });
});

/** Test fixture: a dinner for four, all figures in PKR. */
function sampleBill(): Bill {
  const ayesha = 'p-ayesha';
  const bilal = 'p-bilal';
  const hamza = 'p-hamza';
  const sana = 'p-sana';
  const everyone = [ayesha, bilal, hamza, sana];
  return {
    restaurantName: 'Saffron & Smoke, Gulberg',
    currency: 'PKR',
    receiptTotal: '10982.90',
    tax: { mode: 'percent', value: '16' },
    service: { mode: 'percent', value: '5' },
    discount: { mode: 'amount', value: '500' },
    people: [
      { id: ayesha, name: 'Ayesha' },
      { id: bilal, name: 'Bilal' },
      { id: hamza, name: 'Hamza' },
      { id: sana, name: 'Sana' },
    ],
    items: [
      { id: 'i-karahi', name: 'Chicken Karahi (full)', price: '2850', quantity: 1, consumerIds: everyone, coveredById: null },
      { id: 'i-seekh', name: 'Mutton Seekh Kebab', price: '950', quantity: 2, consumerIds: [bilal, hamza], coveredById: null },
      { id: 'i-naan', name: 'Garlic Naan', price: '120', quantity: 6, consumerIds: everyone, coveredById: null },
      { id: 'i-daal', name: 'Daal Makhni', price: '890', quantity: 1, consumerIds: [ayesha, sana], coveredById: null },
      { id: 'i-mint', name: 'Mint Margarita', price: '450', quantity: 3, consumerIds: [ayesha, hamza, sana], coveredById: null },
      { id: 'i-lime', name: 'Fresh Lime Soda', price: '380', quantity: 1, consumerIds: [bilal], coveredById: null },
      { id: 'i-kheer', name: 'Pistachio Kheer', price: '520', quantity: 1, consumerIds: [sana], coveredById: bilal },
      { id: 'i-chai', name: 'Doodh Patti Chai', price: '220', quantity: 4, consumerIds: everyone, coveredById: null },
    ],
    splitMode: 'items',
    customPercents: { [ayesha]: '25', [bilal]: '25', [hamza]: '25', [sana]: '25' },
    customAmounts: {},
    paidById: ayesha,
    updatedAt: Date.now(),
  };
}

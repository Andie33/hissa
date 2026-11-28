import type { Bill } from './types';
import { DEFAULT_CURRENCY } from './currencies';

export function blankBill(): Bill {
  return {
    restaurantName: '',
    currency: DEFAULT_CURRENCY,
    receiptTotal: '',
    tax: { mode: 'percent', value: '' },
    service: { mode: 'percent', value: '' },
    discount: { mode: 'amount', value: '' },
    people: [],
    items: [],
    splitMode: 'items',
    customPercents: {},
    customAmounts: {},
    paidById: null,
    updatedAt: Date.now(),
  };
}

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

/** A realistic dinner for four in Lahore. All figures in PKR. */
export function sampleBill(): Bill {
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

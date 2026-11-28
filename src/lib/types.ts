export type ChargeMode = 'percent' | 'amount';

export interface Charge {
  mode: ChargeMode;
  /** Raw user input: a percentage ("16") or a money amount ("350.50"). */
  value: string;
}

export interface Person {
  id: string;
  name: string;
}

export interface Item {
  id: string;
  name: string;
  /** Unit price as typed by the user, e.g. "1250" or "450.50". */
  price: string;
  quantity: number;
  /** People who consumed the item. Shared items are divided equally. Empty = unassigned. */
  consumerIds: string[];
  /** Optional person who pays for this item on behalf of its consumers ("treat"). */
  coveredById: string | null;
}

export type SplitMode = 'items' | 'equal' | 'percent' | 'amount';

export interface Bill {
  restaurantName: string;
  currency: string;
  /** Total on the receipt, including tax & charges. Optional when items are entered. */
  receiptTotal: string;
  tax: Charge;
  service: Charge;
  discount: Charge;
  people: Person[];
  items: Item[];
  splitMode: SplitMode;
  customPercents: Record<string, string>;
  customAmounts: Record<string, string>;
  /** Person who paid the restaurant for the entire bill, if any. */
  paidById: string | null;
  updatedAt: number;
}

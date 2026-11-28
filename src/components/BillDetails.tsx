import { Receipt, Percent, Coins } from 'lucide-react';
import type { Bill } from '../lib/types';
import type { BillResult } from '../lib/calc';
import type { BillApi, ChargeKey } from '../hooks/useBill';
import { CURRENCIES } from '../lib/currencies';
import { formatMoney, toInputString } from '../lib/money';
import { Card, CardHeader, FieldError, Label, Segmented, Select, TextInput } from './ui';

const CHARGES: { key: ChargeKey; label: string; hint: string; placeholder: string }[] = [
  { key: 'tax', label: 'Tax', hint: 'GST / sales tax', placeholder: '16' },
  { key: 'service', label: 'Service charge', hint: 'Optional', placeholder: '5' },
  { key: 'discount', label: 'Discount', hint: 'Card or promo', placeholder: '500' },
];

export function BillDetails({ bill, result, api }: { bill: Bill; result: BillResult; api: BillApi }) {
  const c = result.currency;
  const computed: Record<ChargeKey, number> = { tax: result.tax, service: result.service, discount: result.discount };
  const hasItems = result.itemsSubtotal > 0;

  return (
    <Card id="bill">
      <CardHeader icon={<Receipt className="h-5 w-5" />} title="Bill details" subtitle="Where you ate and what the receipt says" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_180px]">
        <div>
          <Label htmlFor="restaurant">Restaurant name</Label>
          <TextInput
            id="restaurant"
            placeholder="e.g. Saffron & Smoke"
            value={bill.restaurantName}
            maxLength={80}
            onChange={(e) => api.setRestaurant(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="currency">Currency</Label>
          <Select id="currency" value={bill.currency} onChange={(e) => api.setCurrency(e.target.value)}>
            {CURRENCIES.map((cur) => (
              <option key={cur.code} value={cur.code}>
                {cur.code} — {cur.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-4">
        <Label
          htmlFor="total"
          hint={hasItems ? 'Used to double-check your items' : 'Including tax & charges'}
        >
          Total bill amount
        </Label>
        <TextInput
          id="total"
          inputMode="decimal"
          placeholder={c.decimals ? '0.00' : '0'}
          prefix={c.symbol}
          value={bill.receiptTotal}
          error={result.fieldErrors.receiptTotal}
          onChange={(e) => api.setReceiptTotal(e.target.value)}
          inputClassName="text-lg font-semibold tabular-nums"
        />
        <FieldError>{result.fieldErrors.receiptTotal}</FieldError>
        {hasItems && result.receiptTotal !== null && result.receiptTotal > 0 && !result.fieldErrors.receiptTotal && (
          <p
            className={
              result.receiptDifference === 0
                ? 'mt-1.5 text-xs font-medium text-brand-600 dark:text-brand-400'
                : 'mt-1.5 text-xs font-medium text-amber-600 dark:text-amber-400'
            }
          >
            {result.receiptDifference === 0
              ? '✓ Matches items + charges exactly'
              : `Items + charges = ${formatMoney(result.total, c)} (${result.receiptDifference > 0 ? '+' : '−'}${formatMoney(
                  Math.abs(result.receiptDifference),
                  c,
                )})`}
          </p>
        )}
        {hasItems && (result.receiptTotal === null || result.receiptTotal === 0) && result.total > 0 && (
          <button
            type="button"
            className="mt-1.5 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
            onClick={() => api.setReceiptTotal(toInputString(result.total, c.decimals))}
          >
            Use calculated total {formatMoney(result.total, c)}
          </button>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {CHARGES.map(({ key, label, hint, placeholder }) => {
          const charge = bill[key];
          const err = result.fieldErrors[key];
          return (
            <div key={key}>
              <Label htmlFor={`charge-${key}`} hint={hint}>
                {label}
              </Label>
              <div className="flex gap-2">
                <Segmented
                  size="sm"
                  ariaLabel={`${label} type`}
                  className="h-11 shrink-0 items-center"
                  value={charge.mode}
                  onChange={(m) => api.setChargeMode(key, m)}
                  options={[
                    { value: 'percent', label: <Percent className="h-3.5 w-3.5" aria-label="Percent" /> },
                    { value: 'amount', label: <Coins className="h-3.5 w-3.5" aria-label="Amount" /> },
                  ]}
                />
                <TextInput
                  id={`charge-${key}`}
                  className="min-w-0 flex-1"
                  inputMode="decimal"
                  placeholder={charge.mode === 'percent' ? placeholder : '0'}
                  prefix={charge.mode === 'amount' ? c.symbol : undefined}
                  suffix={charge.mode === 'percent' ? '%' : undefined}
                  value={charge.value}
                  error={err}
                  onChange={(e) => api.setCharge(key, { value: e.target.value })}
                  inputClassName="tabular-nums"
                />
              </div>
              <FieldError>{err}</FieldError>
              {!err && charge.mode === 'percent' && computed[key] > 0 && (
                <p className="mt-1.5 text-xs text-ink-500 dark:text-ink-400">
                  = {key === 'discount' ? '−' : ''}
                  {formatMoney(computed[key], c)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

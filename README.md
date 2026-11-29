# Hissa

Split restaurant bills accurately and fairly. Built with React, TypeScript, Tailwind CSS and Vite.

**Live app:** https://hissa-gules.vercel.app — works in any browser and can be installed to your phone's home screen.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # calculation engine tests
npm run build
```

## How the maths works
- All amounts are parsed from text straight into integer minor units (paisa/cents) — no floating-point arithmetic.
- Percentages are stored to 4 decimal places as integers; products use BigInt.
- Shared items, tax, service and discount are split with the largest-remainder method, so each component (and therefore every person's total) sums exactly to the bill. Leftover paisa rotate between people instead of always landing on the same one.
- Bill total = items + tax + service − discount. With no items, the pre-tax subtotal is back-calculated from the receipt total.

## Structure
- `src/lib/money.ts` parsing, formatting, allocation
- `src/lib/calc.ts` the split engine (item / equal / percent / amount)
- `src/lib/summary.ts` text, WhatsApp and receipt summaries
- `src/lib/exporters.ts` PNG (canvas) and PDF (jsPDF) export
- `src/hooks/` bill state + localStorage, theme, toasts
- `src/components/` UI sections and shared primitives

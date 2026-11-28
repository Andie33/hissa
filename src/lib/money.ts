/**
 * Money helpers. All financial math is done on integers in minor units
 * (paisa, cents, ...). Floats are never used for calculation, only parsing
 * of plain decimal strings into integers and formatting integers back out.
 */
import type { Currency } from './currencies';

export type ParseResult = { ok: true; value: number } | { ok: false; error: string };

const DECIMAL_RE = /^\d+(\.\d*)?$|^\.\d+$/;

/** Normalise user input: trim, strip thousands separators and spaces. */
export function cleanNumberInput(raw: string): string {
  return raw.trim().replace(/[,\s_]/g, '');
}

/**
 * Parse a non-negative decimal string into an integer scaled by 10^decimals.
 * "1,250.5" with 2 decimals -> 125050. Rejects more fractional digits than allowed.
 */
export function parseScaled(raw: string, decimals: number, label = 'Value'): ParseResult {
  const s = cleanNumberInput(raw);
  if (s === '') return { ok: true, value: 0 };
  if (s.startsWith('-')) return { ok: false, error: `${label} can't be negative` };
  if (!DECIMAL_RE.test(s)) return { ok: false, error: `${label} must be a number` };
  const [wholeRaw, fracRaw = ''] = s.split('.');
  if (fracRaw.length > decimals) {
    return {
      ok: false,
      error: decimals === 0 ? `${label} must be a whole number` : `${label} allows at most ${decimals} decimal places`,
    };
  }
  const whole = wholeRaw === '' ? '0' : wholeRaw;
  const frac = fracRaw.padEnd(decimals, '0');
  const digits = (whole + frac).replace(/^0+(?=\d)/, '');
  if (digits.length > 15) return { ok: false, error: `${label} is too large` };
  return { ok: true, value: Number(digits) };
}

export function parseMoney(raw: string, currency: Currency, label = 'Amount'): ParseResult {
  return parseScaled(raw, currency.decimals, label);
}

/** Percentages are stored with 4 decimal places: 16.5% -> 165000 ("micro-percent" units of 1e-4 %). */
export const PERCENT_SCALE = 10_000;
/** 100% expressed in percent units. */
export const HUNDRED_PERCENT = 100 * PERCENT_SCALE;

export function parsePercent(raw: string, label = 'Percentage'): ParseResult {
  return parseScaled(raw, 4, label);
}

/** Round-half-up integer division for non-negative bigints. */
function divRound(n: bigint, d: bigint): bigint {
  return (n * 2n + d) / (d * 2n);
}

/** amount * pct%, rounded half-up to the nearest minor unit. pct is in PERCENT_SCALE units. */
export function percentOf(amount: number, pctUnits: number): number {
  if (amount <= 0 || pctUnits <= 0) return 0;
  return Number(divRound(BigInt(amount) * BigInt(pctUnits), BigInt(HUNDRED_PERCENT)));
}

/**
 * Split `total` minor units in proportion to `weights` using the largest-remainder
 * (Hamilton) method. Results are integers that always sum exactly to `total`.
 * Ties are broken by `tieOffset` rotation so leftover units don't always land on
 * the same person. If every weight is zero, the total is split equally.
 */
export function allocate(total: number, weights: number[], tieOffset = 0): number[] {
  const n = weights.length;
  if (n === 0) return [];
  if (total === 0) return weights.map(() => 0);
  const sign = total < 0 ? -1 : 1;
  const abs = BigInt(Math.abs(total));
  let w = weights.map((x) => BigInt(Math.max(0, Math.round(x))));
  let sumW = w.reduce((a, b) => a + b, 0n);
  if (sumW === 0n) {
    w = weights.map(() => 1n);
    sumW = BigInt(n);
  }
  const base: bigint[] = [];
  const rem: bigint[] = [];
  let allocated = 0n;
  for (let i = 0; i < n; i++) {
    const prod = abs * w[i];
    base.push(prod / sumW);
    rem.push(prod % sumW);
    allocated += base[i];
  }
  let leftover = Number(abs - allocated);
  const order = Array.from({ length: n }, (_, i) => i)
    .filter((i) => w[i] > 0n)
    .sort((a, b) => {
      if (rem[a] !== rem[b]) return rem[b] > rem[a] ? 1 : -1;
      const ra = (a - tieOffset + n * 1000) % n;
      const rb = (b - tieOffset + n * 1000) % n;
      return ra - rb;
    });
  for (let k = 0; leftover > 0 && order.length > 0; k++, leftover--) {
    base[order[k % order.length]] += 1n;
  }
  return base.map((b) => sign * Number(b));
}

/** Format minor units as a grouped decimal string, e.g. 123456 -> "1,234.56". */
export function formatPlain(minor: number, decimals: number): string {
  const neg = minor < 0;
  const abs = Math.abs(Math.round(minor));
  const factor = 10 ** decimals;
  const whole = Math.floor(abs / factor);
  const frac = abs % factor;
  const wholeStr = whole.toLocaleString('en-US');
  const s = decimals > 0 ? `${wholeStr}.${String(frac).padStart(decimals, '0')}` : wholeStr;
  return neg ? `-${s}` : s;
}

export function formatMoney(minor: number, currency: Currency): string {
  const plain = formatPlain(Math.abs(minor), currency.decimals);
  const sign = minor < 0 ? '−' : '';
  const sep = /^[A-Za-z]/.test(currency.symbol) ? ' ' : '';
  return `${sign}${currency.symbol}${sep}${plain}`;
}

/** Code-based formatting for exports where fonts may lack currency glyphs (PDF). */
export function formatMoneyCode(minor: number, currency: Currency): string {
  const plain = formatPlain(Math.abs(minor), currency.decimals);
  return `${minor < 0 ? '-' : ''}${currency.code} ${plain}`;
}

/** Convert minor units back into an editable input string, e.g. 125050 -> "1250.50". */
export function toInputString(minor: number, decimals: number): string {
  return formatPlain(minor, decimals).replace(/,/g, '');
}

export function formatPercent(units: number): string {
  const whole = Math.floor(units / PERCENT_SCALE);
  const frac = String(units % PERCENT_SCALE).padStart(4, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}%` : `${whole}%`;
}

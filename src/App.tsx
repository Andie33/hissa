import { useMemo } from 'react';
import { Moon, Sun, FilePlus2, Sparkles, ArrowDown, CloudOff, Check } from 'lucide-react';
import { useBill } from './hooks/useBill';
import { useTheme } from './hooks/useTheme';
import { useToast } from './hooks/useToast';
import { computeBill } from './lib/calc';
import { formatMoney } from './lib/money';
import { BillDetails } from './components/BillDetails';
import { PeopleSection } from './components/PeopleSection';
import { ItemsSection } from './components/ItemsSection';
import { SplitSection } from './components/SplitSection';
import { BreakdownCard, SettlementCard, SummaryCard } from './components/Results';
import { SharePanel } from './components/SharePanel';
import { Button, IconButton } from './components/ui';

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 shadow-sm dark:bg-brand-500">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
          <path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21z" fill="white" />
          <path d="M9 8.5h6M9 12h6M9 15.5h3.5" stroke="currentColor" className="text-brand-600 dark:text-brand-500" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>
      <div className="leading-tight">
        <p className="text-[17px] font-bold tracking-tight text-ink-900 dark:text-white">Hissa</p>
        <p className="hidden text-[11px] text-ink-500 dark:text-ink-400 sm:block">Split bills fairly, to the paisa</p>
      </div>
    </div>
  );
}

export default function App() {
  const { bill, api, saved } = useBill();
  const { theme, toggle } = useTheme();
  const notify = useToast();
  const result = useMemo(() => computeBill(bill), [bill]);

  const newBill = () => {
    api.reset();
    notify('Started a new bill', { action: { label: 'Undo', onClick: api.undo } });
  };
  const sample = () => {
    api.loadSample();
    notify('Loaded sample dinner', { action: { label: 'Undo', onClick: api.undo } });
  };

  return (
    <div className="min-h-screen bg-[#fbfcfb] text-ink-900 transition-colors duration-300 dark:bg-ink-950 dark:text-ink-50">
      <header className="sticky top-0 z-30 border-b border-ink-200/60 bg-[#fbfcfb]/80 backdrop-blur-xl dark:border-ink-800/80 dark:bg-ink-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Logo />
          <span
            className="ml-2 hidden items-center gap-1 text-xs text-ink-400 sm:inline-flex"
            title={saved === 'saved' ? 'Saved on this device' : 'Could not save — storage unavailable'}
          >
            {saved === 'saved' ? <Check className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5 text-amber-500" />}
            {saved === 'saved' ? 'Saved' : 'Not saved'}
          </span>
          <div className="ml-auto flex items-center gap-1">
            <Button size="sm" variant="ghost" icon={<Sparkles className="h-4 w-4" />} onClick={sample}>
              <span className="hidden sm:inline">Sample</span>
            </Button>
            <Button size="sm" variant="ghost" icon={<FilePlus2 className="h-4 w-4" />} onClick={newBill}>
              <span className="hidden sm:inline">New bill</span>
            </Button>
            <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggle}>
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </IconButton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-6 sm:px-6 lg:pb-16">
        <div className="mb-6 max-w-xl">
          <h1 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-white sm:text-[28px]">Split the bill, not the friendship.</h1>
          <p className="mt-1.5 text-[15px] text-ink-500 dark:text-ink-400">
            Add who had what. Hissa shares tax, service and discounts fairly and makes sure every paisa adds up.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
          <div className="space-y-5">
            <BillDetails bill={bill} result={result} api={api} />
            <PeopleSection bill={bill} result={result} api={api} onLoadSample={sample} />
            <SplitSection bill={bill} result={result} api={api} />
            <ItemsSection bill={bill} result={result} api={api} />
          </div>
          <aside className="space-y-5 lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto lg:pb-2 lg:[scrollbar-width:thin]">
            <SummaryCard bill={bill} result={result} onLoadSample={sample} />
            <SettlementCard bill={bill} result={result} api={api} />
            <BreakdownCard bill={bill} result={result} />
            <SharePanel bill={bill} result={result} />
          </aside>
        </div>
        <p className="mt-10 text-center text-xs text-ink-400">
          Your bill is stored only in this browser. Amounts are calculated in whole {result.currency.code === 'PKR' ? 'paisa' : 'minor units'} so totals are always exact.
        </p>
      </main>

      {/* Mobile bottom bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-200/70 bg-white/90 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur-xl dark:border-ink-800 dark:bg-ink-900/90 lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-400">Total</p>
            <p className="truncate text-lg font-bold tabular-nums">
              {formatMoney(result.totalSource === 'none' ? 0 : result.total, result.currency)}
              {result.ready && (
                <span className="ml-2 text-xs font-medium text-brand-600 dark:text-brand-400">✓ balanced</span>
              )}
            </p>
          </div>
          <Button
            variant="primary"
            icon={<ArrowDown className="h-4 w-4" />}
            onClick={() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            See split
          </Button>
        </div>
      </div>
    </div>
  );
}

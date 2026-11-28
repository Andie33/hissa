import { useMemo, useState } from 'react';
import { Share2, Copy, MessageCircle, FileDown, ImageDown, Eye, EyeOff, Loader2, Send } from 'lucide-react';
import type { Bill } from '../lib/types';
import type { BillResult } from '../lib/calc';
import { buildRows, buildText } from '../lib/summary';
import { downloadImage, downloadPdf, renderImage } from '../lib/exporters';
import { useToast } from '../hooks/useToast';
import { Button, Card, CardHeader, Segmented } from './ui';

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall back below */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function SharePanel({ bill, result }: { bill: Bill; result: BillResult }) {
  const notify = useToast();
  const [busy, setBusy] = useState<'pdf' | 'png' | 'share' | null>(null);
  const [preview, setPreview] = useState(false);
  const [format, setFormat] = useState<'whatsapp' | 'plain'>('whatsapp');
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const plain = useMemo(() => (result.ready ? buildText(bill, result, false) : ''), [bill, result]);
  const wa = useMemo(() => (result.ready ? buildText(bill, result, true) : ''), [bill, result]);
  const name = bill.restaurantName || 'bill';

  if (!result.ready) {
    return (
      <Card>
        <CardHeader icon={<Share2 className="h-5 w-5" />} title="Share" subtitle="Available once the split is complete" />
      </Card>
    );
  }

  const copy = async (text: string, what: string) => {
    const ok = await copyText(text);
    notify(ok ? `${what} copied to clipboard` : 'Couldn’t access the clipboard', { tone: ok ? 'success' : 'error' });
  };

  const run = async (kind: 'pdf' | 'png', fn: () => Promise<void>, done: string) => {
    setBusy(kind);
    try {
      await fn();
      notify(done);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Something went wrong', { tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const nativeShare = async () => {
    setBusy('share');
    try {
      const title = `${bill.restaurantName.trim() || 'Bill'} — Hissa`;
      let shared = false;
      try {
        const blob = await renderImage(buildRows(bill, result));
        const file = new File([blob], 'hissa-summary.png', { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title, text: wa, files: [file] });
          shared = true;
        }
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
      if (!shared) await navigator.share({ title, text: wa });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) notify('Sharing failed', { tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card id="share">
      <CardHeader icon={<Share2 className="h-5 w-5" />} title="Share the split" subtitle="Send everyone their share" />
      <div className="grid grid-cols-2 gap-2">
        {canShare && (
          <Button
            variant="primary"
            className="col-span-2"
            onClick={nativeShare}
            disabled={busy !== null}
            icon={busy === 'share' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
          >
            Share…
          </Button>
        )}
        <Button
          variant={canShare ? 'secondary' : 'primary'}
          className="col-span-2"
          icon={<Send className="h-4 w-4" />}
          onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(wa)}`, '_blank', 'noopener,noreferrer')}
        >
          Send on WhatsApp
        </Button>
        <Button icon={<MessageCircle className="h-4 w-4" />} onClick={() => copy(wa, 'WhatsApp summary')}>
          Copy for WhatsApp
        </Button>
        <Button icon={<Copy className="h-4 w-4" />} onClick={() => copy(plain, 'Summary')}>
          Copy summary
        </Button>
        <Button
          disabled={busy !== null}
          icon={busy === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
          onClick={() => run('pdf', () => downloadPdf(buildRows(bill, result), name), 'PDF downloaded')}
        >
          PDF
        </Button>
        <Button
          disabled={busy !== null}
          icon={busy === 'png' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageDown className="h-4 w-4" />}
          onClick={() => run('png', () => downloadImage(buildRows(bill, result), name), 'Image downloaded')}
        >
          Image
        </Button>
      </div>
      <button
        type="button"
        onClick={() => setPreview(!preview)}
        aria-expanded={preview}
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline dark:text-brand-400"
      >
        {preview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        {preview ? 'Hide preview' : 'Preview message'}
      </button>
      {preview && (
        <div className="mt-3 animate-fade-up">
          <Segmented
            size="sm"
            value={format}
            onChange={setFormat}
            options={[
              { value: 'whatsapp', label: 'WhatsApp' },
              { value: 'plain', label: 'Plain text' },
            ]}
          />
          <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl bg-ink-50 p-4 font-sans text-[13px] leading-relaxed text-ink-700 dark:bg-ink-850 dark:text-ink-200">
            {format === 'whatsapp' ? wa : plain}
          </pre>
        </div>
      )}
    </Card>
  );
}

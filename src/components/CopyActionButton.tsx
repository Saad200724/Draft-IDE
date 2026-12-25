import { useRef, useState } from 'react';
import { Check, Copy, AlertCircle } from 'lucide-react';

interface CopyActionButtonProps {
  getText: () => string;
  label?: string;
  ariaLabel: string;
  className?: string;
  iconOnly?: boolean;
  bubbleSide?: 'bottom' | 'top';
}

let lastAnnouncement = '';

function fallbackCopy(text: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

/**
 * Accessible copy button following modern-web-guidance (copy-button):
 * - Never disabled during feedback so keyboard focus and retries remain intact.
 * - Live status bubble sits OUTSIDE the button so screen readers announce it reliably.
 * - Shows/hides feedback with opacity (not display:none or visibility:hidden).
 * - Deduplicates repeated VoiceOver announcements with a trailing non-breaking space.
 */
export function CopyActionButton({
  getText,
  label,
  ariaLabel,
  className = '',
  iconOnly = false,
  bubbleSide = 'bottom',
}: CopyActionButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [announcement, setAnnouncement] = useState('');
  const timerRef = useRef<number | null>(null);

  const handleCopy = async () => {
    const text = getText();
    if (!text) return;

    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = fallbackCopy(text);
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastAnnouncement) {
      message += '\u00A0';
    }
    lastAnnouncement = message;

    setStatus(ok ? 'copied' : 'failed');
    setAnnouncement('');
    requestAnimationFrame(() => setAnnouncement(message));

    timerRef.current = window.setTimeout(() => {
      setStatus('idle');
      setAnnouncement('');
      timerRef.current = null;
    }, 1800);
  };

  const bubblePosition =
    bubbleSide === 'top'
      ? 'bottom-full mb-1.5 left-1/2 -translate-x-1/2'
      : 'top-full mt-1.5 left-1/2 -translate-x-1/2';

  return (
    <span className="relative inline-flex shrink-0 items-center">
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={iconOnly ? ariaLabel : undefined}
        data-copied={status === 'copied' ? '' : undefined}
        data-failed={status === 'failed' ? '' : undefined}
        className={`inline-flex min-h-6 min-w-6 items-center justify-center gap-1.5 transition ${className}`}
      >
        {status === 'copied' ? (
          <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        ) : status === 'failed' ? (
          <AlertCircle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {!iconOnly && label ? <span>{status === 'copied' ? 'Copied!' : status === 'failed' ? 'Failed' : label}</span> : null}
      </button>
      <span
        role="status"
        className={`pointer-events-none absolute ${bubblePosition} z-40 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-medium shadow-lg transition-opacity duration-150 ${
          status === 'idle'
            ? 'opacity-0'
            : status === 'copied'
            ? 'border-emerald-500/40 bg-[#0d1419] text-emerald-300 opacity-100'
            : 'border-rose-500/40 bg-[#1a0f14] text-rose-300 opacity-100'
        }`}
      >
        {announcement}
      </span>
    </span>
  );
}

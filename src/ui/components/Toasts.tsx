import { useEffect } from 'react';
import { dayToDate } from '../../engine';
import { formatGameDate } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useUi } from '../../store/uiStore';
import { formatLogEntry } from '../format';

const TOAST_MS = 7000;

/** Notifikasi event penting (pojok kanan bawah). */
export function Toasts() {
  const { lang, t } = useLang();
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismissToast);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((toast) =>
      setTimeout(() => {
        dismiss(toast.id);
      }, TOAST_MS),
    );
    return () => {
      timers.forEach(clearTimeout);
    };
  }, [toasts, dismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-80 flex-col gap-2"
    >
      {toasts.map(({ id, event }) => (
        <div
          key={id}
          className={`pointer-events-auto flex gap-3 rounded-md border bg-navy-950 p-3 text-sm shadow-lg ${
            event.important ? 'border-safety-500' : 'border-navy-700'
          }`}
        >
          <div className="flex-1">
            <p className="font-mono text-xs text-steel-400">
              {formatGameDate(lang, dayToDate(event.day))}
            </p>
            <p className="text-white">{formatLogEntry(t, lang, event)}</p>
          </div>
          <button
            type="button"
            aria-label={t('panel.close')}
            onClick={() => {
              dismiss(id);
            }}
            className="self-start px-1 text-steel-400 hover:text-white"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

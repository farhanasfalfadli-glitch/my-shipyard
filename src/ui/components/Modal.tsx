import { useEffect, useId, useRef, type ReactNode } from 'react';

/** Dialog modal sederhana: fokus masuk ke dialog, Esc menutup (jika `onClose` ada). */
export function Modal({
  title,
  children,
  onClose,
  testId,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  testId?: string;
  wide?: boolean;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = ref.current?.querySelector<HTMLElement>('button:not([disabled]), input, select');
    (first ?? ref.current)?.focus();
    return () => {
      previous?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={testId}
        tabIndex={-1}
        onKeyDown={(e) => {
          // Pintasan waktu (Spasi/1–4) tidak boleh bocor ke game di belakang dialog.
          e.stopPropagation();
          if (e.key === 'Escape' && onClose) onClose();
        }}
        className={`max-h-full w-full overflow-y-auto rounded-lg border border-navy-700 bg-navy-900 p-5 shadow-2xl ${
          wide ? 'max-w-2xl' : 'max-w-lg'
        }`}
      >
        <h2 id={titleId} className="mb-3 text-lg font-bold text-white">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

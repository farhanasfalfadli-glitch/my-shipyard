import type { ReactNode } from 'react';

export function Panel({
  title,
  children,
  className = '',
  actions,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  actions?: ReactNode;
}) {
  return (
    <section className={`rounded-lg border border-navy-700 bg-navy-800 p-4 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-bold text-white">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  children,
  className = 'border-navy-700',
}: {
  label: string;
  value: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-lg border bg-navy-800 p-4 ${className}`}>
      <p className="text-sm text-steel-400">{label}</p>
      <p className="mt-1 font-mono text-2xl font-bold text-white">{value}</p>
      {children !== undefined && <p className="mt-1 text-xs text-steel-400">{children}</p>}
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded bg-navy-950"
    >
      <div className="h-full bg-safety-500" style={{ width: `${String(percent)}%` }} />
    </div>
  );
}

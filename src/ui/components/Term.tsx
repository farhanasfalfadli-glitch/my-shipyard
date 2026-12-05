import { useId } from 'react';

/** Istilah dengan tooltip penjelasan (muncul saat hover atau fokus keyboard). */
export function Term({ label, hint }: { label: string; hint: string }) {
  const id = useId();
  return (
    <span className="group relative inline-block">
      <span
        tabIndex={0}
        aria-describedby={id}
        className="cursor-help underline decoration-steel-500 decoration-dotted underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-safety-400"
      >
        {label}
      </span>
      <span
        role="tooltip"
        id={id}
        className="invisible absolute top-full left-0 z-40 mt-1 w-64 rounded border border-navy-700 bg-navy-950 p-2 text-xs font-normal text-steel-300 shadow-lg group-focus-within:visible group-hover:visible"
      >
        {hint}
      </span>
    </span>
  );
}

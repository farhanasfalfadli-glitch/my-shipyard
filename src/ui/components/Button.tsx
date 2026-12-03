import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-safety-500 text-navy-950 hover:bg-safety-400 disabled:bg-navy-700 disabled:text-steel-500',
  secondary:
    'border border-steel-500 text-steel-300 hover:border-steel-300 hover:bg-navy-800 disabled:border-navy-700 disabled:text-steel-500',
};

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`rounded-md px-6 py-3 text-base font-semibold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}

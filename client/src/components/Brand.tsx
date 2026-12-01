import type { ReactNode } from 'react';

/** The Shramii mark (a location pin) and wordmark. Same artwork as public/favicon.svg. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill={light ? '#ffffff' : '#0e6a48'} />
        <path d="M16 6.5c-4 0-7 3-7 6.8 0 4.9 7 12.2 7 12.2s7-7.3 7-12.2c0-3.8-3-6.8-7-6.8z" fill={light ? '#0e6a48' : '#ffffff'} />
        <circle cx="16" cy="13.3" r="2.6" fill={light ? '#ffffff' : '#0e6a48'} />
      </svg>
      <span className={`font-display text-xl font-bold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>shramii</span>
    </span>
  );
}

/** Title block at the top of each dashboard page. */
export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">{eyebrow}</p>
      <h1 className="text-3xl font-bold text-ink sm:text-4xl">{title}</h1>
      {children && <p className="max-w-2xl text-sm text-stone-600 sm:text-base">{children}</p>}
    </div>
  );
}

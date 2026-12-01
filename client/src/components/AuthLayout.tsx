import type { ReactNode } from 'react';
import { Logo } from './Brand';
import { SiteFooter } from './Layout';

const HIGHLIGHTS = [
  { title: 'Customers', text: 'Place an order, pay with a test card and follow the agent on a live map.' },
  { title: 'Admins', text: 'See every order, search and filter them, and assign paid orders to an agent.' },
  { title: 'Agents', text: 'See the deliveries assigned to you, follow the route and mark them delivered.' },
];

/** Login and signup share this layout: brand panel on large screens, form card everywhere. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="grid flex-1 lg:grid-cols-2">
        <aside className="relative hidden overflow-hidden bg-brand-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
          <div aria-hidden="true" className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-600/40" />
          <div aria-hidden="true" className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-brand-900/50" />
          <div className="relative">
            <Logo light />
          </div>
          <div className="relative flex flex-col gap-8">
            <p className="font-display text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
              Every delivery,
              <br />
              <span className="text-brand-200">tracked live.</span>
            </p>
            <ul className="flex flex-col gap-4">
              {HIGHLIGHTS.map((h) => (
                <li key={h.title} className="flex gap-3">
                  <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-200" />
                  <p className="text-sm text-brand-50/90">
                    <span className="font-semibold text-white">{h.title}:</span> {h.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <p className="relative text-xs text-brand-100/70">Payments run in Stripe test mode.</p>
        </aside>

        <div className="flex items-center justify-center px-4 py-10 sm:px-6">
          <div className="flex w-full max-w-md flex-col gap-6">
            <div className="lg:hidden">
              <Logo />
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="text-3xl font-bold text-ink">{title}</h1>
              <p className="text-sm text-stone-600">{subtitle}</p>
            </div>
            <div className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">{children}</div>
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}

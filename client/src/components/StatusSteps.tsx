import type { OrderStatus } from '../types';

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'CREATED', label: 'Placed' },
  { status: 'PAID', label: 'Paid' },
  { status: 'ASSIGNED', label: 'On the way' },
  { status: 'DELIVERED', label: 'Delivered' },
];

/** The CREATED → PAID → ASSIGNED → DELIVERED flow, with the steps reached so far highlighted. */
export function StatusSteps({ status }: { status: OrderStatus }) {
  const reached = STEPS.findIndex((s) => s.status === status);
  return (
    <ol aria-label="Order progress" className="grid grid-cols-4 gap-2">
      {STEPS.map((step, i) => (
        <li key={step.status} aria-current={i === reached ? 'step' : undefined} className="flex flex-col gap-1.5">
          <span className={`h-1.5 rounded-full ${i <= reached ? 'bg-brand-600' : 'bg-stone-200'}`} />
          <span className={`text-xs font-semibold ${i <= reached ? 'text-brand-800' : 'text-stone-400'}`}>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

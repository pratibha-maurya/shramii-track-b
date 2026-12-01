import type { OrderStatus } from '../types';

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'CREATED', label: 'Placed' },
  { status: 'PAID', label: 'Paid' },
  { status: 'ACCEPTED', label: 'Accepted' },
  { status: 'PREPARING', label: 'Cooking' },
  { status: 'READY', label: 'Ready' },
  { status: 'ASSIGNED', label: 'Agent assigned' },
  { status: 'PICKED_UP', label: 'On the way' },
  { status: 'DELIVERED', label: 'Delivered' },
];

/** The order's journey, with the steps reached so far highlighted. A cancelled order gets a red banner instead. */
export function StatusSteps({ status }: { status: OrderStatus }) {
  if (status === 'CANCELLED') {
    return <p className="rounded-xl bg-red-50 px-4 py-2 text-sm font-semibold text-red-700">Order cancelled</p>;
  }
  const reached = STEPS.findIndex((s) => s.status === status);
  return (
    <div className="flex flex-col gap-1.5">
      {/* Phones: eight labels don't fit, so only the current step is named, in full. */}
      <p className="text-xs font-semibold text-brand-800 sm:hidden">
        Step {reached + 1} of {STEPS.length}: {STEPS[reached]?.label}
      </p>
      <ol aria-label="Order progress" className="grid grid-cols-8 gap-1 sm:gap-2">
        {STEPS.map((step, i) => (
          <li key={step.status} aria-current={i === reached ? 'step' : undefined} className="flex min-w-0 flex-col gap-1.5">
            <span className={`h-1.5 rounded-full ${i <= reached ? 'bg-brand-600' : 'bg-stone-200'}`} />
            <span className={`hidden truncate text-xs font-semibold sm:block ${i <= reached ? 'text-brand-800' : 'text-stone-400'}`}>{step.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

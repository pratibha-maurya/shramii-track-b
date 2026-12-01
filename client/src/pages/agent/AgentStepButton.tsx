import { ordersApi } from '../../api/endpoints';
import { errorMessage } from '../../components/Feedback';
import { buttonClass } from '../../components/FormField';
import { useOrderMutation } from '../../hooks/useOrders';
import type { Order } from '../../types';

/** The agent's next step: "Picked up" at the restaurant, then "Mark delivered" at the customer's door. */
export function AgentStepButton({ order }: { order: Order }) {
  const step = useOrderMutation((id: string) => (order.status === 'ASSIGNED' ? ordersApi.pickedUp(id) : ordersApi.deliver(id)));
  if (order.status !== 'ASSIGNED' && order.status !== 'PICKED_UP') return null;
  const label = order.status === 'ASSIGNED' ? 'Picked up' : 'Mark delivered';

  return (
    <span className="flex items-center gap-2">
      <button type="button" className={buttonClass} disabled={step.isPending} onClick={() => step.mutate(order.id)}>
        {step.isPending ? 'Saving…' : label}
      </button>
      {step.isError && (
        <span role="alert" className="text-xs font-medium text-red-700">
          {errorMessage(step.error)}
        </span>
      )}
    </span>
  );
}

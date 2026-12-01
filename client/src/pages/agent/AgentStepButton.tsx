import { ordersApi } from '../../api/endpoints';
import { errorMessage } from '../../components/Feedback';
import { buttonClass } from '../../components/FormField';
import { useOrderMutation } from '../../hooks/useOrders';

export function DeliverButton({ orderId }: { orderId: string }) {
  const deliver = useOrderMutation(ordersApi.deliver);
  return (
    <span className="flex items-center gap-2">
      <button type="button" className={buttonClass} disabled={deliver.isPending} onClick={() => deliver.mutate(orderId)}>
        {deliver.isPending ? 'Saving…' : 'Mark delivered'}
      </button>
      {deliver.isError && (
        <span role="alert" className="text-xs font-medium text-red-700">
          {errorMessage(deliver.error)}
        </span>
      )}
    </span>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorMessage } from '../../components/Feedback';
import { dangerButtonClass, inputClass, linkClass, secondaryButtonClass } from '../../components/FormField';
import { Modal } from '../../components/Modal';
import { useCancelOrder } from '../../hooks/useAdmin';
import { formatAmount } from '../../lib/format';
import { isOutForDelivery, type Agent, type Order } from '../../types';
import { AssignControl } from './AssignControl';

const FINAL = new Set(['DELIVERED', 'CANCELLED']);

/** What an admin can do with one order, depending on where it is in the flow. */
export function AdminOrderActions({ order, agents }: { order: Order; agents: Agent[] }) {
  const [cancelling, setCancelling] = useState(false);
  return (
    <>
      {/* An agent is assigned once the food is ready, so the live route starts at the restaurant. */}
      {order.status === 'READY' && <AssignControl orderId={order.id} agents={agents} />}
      {(order.status === 'PAID' || order.status === 'ACCEPTED' || order.status === 'PREPARING') && <span className="text-sm text-stone-500">At the restaurant</span>}
      {isOutForDelivery(order.status) && (
        <Link to={`/admin/orders/${order.id}`} className={linkClass}>
          Track live →
        </Link>
      )}
      {!FINAL.has(order.status) && (
        <button type="button" className="text-sm font-semibold text-stone-500 hover:text-red-700" onClick={() => setCancelling(true)}>
          Cancel
        </button>
      )}
      {cancelling && <CancelDialog order={order} onClose={() => setCancelling(false)} />}
    </>
  );
}

function CancelDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const cancel = useCancelOrder();
  const [reason, setReason] = useState('');
  const tooShort = reason.trim().length < 3;
  const paid = order.status !== 'CREATED';
  return (
    <Modal title="Cancel this order?" role="alertdialog" onClose={onClose}>
      <form
        className="flex flex-col gap-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!tooShort) cancel.mutate({ orderId: order.id, reason: reason.trim() }, { onSuccess: onClose });
        }}
      >
        <h2 className="text-xl font-bold">Cancel this order?</h2>
        <p className="text-sm text-stone-600">
          {order.restaurantName ?? order.item} · {formatAmount(order.amount)}. {paid ? 'The customer is refunded in full.' : 'It was not paid, so there is nothing to refund.'}
        </p>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Reason (shown to the customer)
          <input className={inputClass} value={reason} maxLength={140} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Restaurant power cut" />
        </label>
        {cancel.isError && <ErrorMessage error={cancel.error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            Keep order
          </button>
          <button type="submit" className={dangerButtonClass} disabled={tooShort || cancel.isPending}>
            Cancel order
          </button>
        </div>
      </form>
    </Modal>
  );
}

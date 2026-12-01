import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/http';
import { useAuth } from '../../auth/AuthContext';
import { quantityInCart, useCart, useSetCartQuantity } from '../../hooks/useCart';
import type { MenuItem } from '../../types';
import { errorMessage } from '../Feedback';
import { buttonClass, secondaryButtonClass } from '../FormField';
import { Modal } from '../Modal';
import { QuantityStepper } from './QuantityStepper';

/**
 * "Add" button, or a − / + stepper once the dish is in the cart.
 * - Logged out: goes to login, then comes back to this restaurant.
 * - Staff (admin, agent): no button, they don't order.
 * - Dish from another restaurant: asks before starting a new cart.
 */
export function AddToCart({ item, restaurantOpen }: { item: MenuItem; restaurantOpen: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: cart } = useCart();
  const setQuantity = useSetCartQuantity();
  const [conflict, setConflict] = useState<{ message: string; quantity: number } | null>(null);

  if (user && user.role !== 'CUSTOMER') return null;
  if (!item.isAvailable || !restaurantOpen) return null;

  const quantity = quantityInCart(cart, item.id);
  const change = (next: number, replace = false) =>
    setQuantity.mutate(
      { menuItemId: item.id, quantity: next, replace },
      {
        onSuccess: () => setConflict(null),
        onError: (err) => {
          if (err instanceof ApiError && err.code === 'CART_HAS_OTHER_RESTAURANT') setConflict({ message: err.message, quantity: next });
        },
      },
    );

  if (!user) {
    return (
      <button type="button" className={addButtonClass} onClick={() => navigate('/login', { state: { from: location.pathname } })}>
        Add
      </button>
    );
  }

  const failed = setQuantity.isError && !conflict;
  return (
    <div className="flex flex-col items-center gap-1">
      {quantity > 0 ? (
        <QuantityStepper name={item.name} quantity={quantity} disabled={setQuantity.isPending} onChange={(n) => change(n)} />
      ) : (
        <button type="button" className={addButtonClass} disabled={setQuantity.isPending} onClick={() => change(1)} aria-label={`Add ${item.name}`}>
          Add
        </button>
      )}
      {failed && (
        <span role="alert" className="max-w-36 text-center text-xs font-medium text-red-700">
          {errorMessage(setQuantity.error)}
        </span>
      )}
      {conflict && (
        <Modal title="Start a new cart?" role="alertdialog" onClose={() => setConflict(null)}>
          <div className="flex flex-col gap-4 p-6">
            <h2 className="text-xl font-bold">Start a new cart?</h2>
            <p className="text-sm text-stone-600">{conflict.message}</p>
            <div className="flex justify-end gap-2">
              <button type="button" className={secondaryButtonClass} onClick={() => setConflict(null)}>
                Keep current cart
              </button>
              <button type="button" className={buttonClass} disabled={setQuantity.isPending} onClick={() => change(conflict.quantity, true)}>
                Start new cart
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

const addButtonClass =
  'min-w-24 rounded-xl border border-brand-600 bg-white px-5 py-2 text-sm font-bold uppercase tracking-wide text-brand-700 shadow-sm transition hover:bg-brand-50 disabled:opacity-60';

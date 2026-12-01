import { Link } from 'react-router-dom';
import { useCart } from '../../hooks/useCart';
import { formatPrice } from '../../lib/format';

/** Green bar fixed at the bottom while this restaurant's dishes are in the cart. */
export function CartBar({ restaurantId }: { restaurantId: string }) {
  const { data: cart } = useCart();
  if (!cart || cart.restaurant?.id !== restaurantId || cart.items.length === 0) return null;
  const count = cart.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="fixed inset-x-0 bottom-0 z-[1050] p-3 sm:p-4">
      <Link
        to="/cart"
        className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-2xl bg-brand-700 px-5 py-3.5 text-white shadow-xl transition hover:bg-brand-800"
      >
        <span className="text-sm font-semibold">
          {count} {count === 1 ? 'item' : 'items'} · {formatPrice(cart.subtotal)}
        </span>
        <span className="text-sm font-bold">View cart →</span>
      </Link>
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { VegMark } from '../../components/catalog/Badges';
import { QuantityStepper } from '../../components/cart/QuantityStepper';
import { ErrorMessage, Spinner } from '../../components/Feedback';
import { buttonClass, linkClass, secondaryButtonClass } from '../../components/FormField';
import { useAddresses, useCart, useClearCart, useDeleteAddress, usePlaceOrder, useSetCartQuantity } from '../../hooks/useCart';
import { formatPrice } from '../../lib/format';
import type { Address, Bill, Cart } from '../../types';
import { AddressForm } from './AddressForm';

export default function CartPage() {
  const { data: cart, isPending, error, refetch } = useCart();

  if (isPending) return <Spinner label="Loading your cart…" />;
  if (error) return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  if (!cart.restaurant || cart.items.length === 0) return <EmptyCart />;
  return <Checkout cart={cart} />;
}

function EmptyCart() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-3xl border border-stone-200 bg-white p-10 text-center shadow-sm">
      <span aria-hidden="true" className="text-5xl">🛒</span>
      <h1 className="text-2xl font-bold">Your cart is empty</h1>
      <p className="text-sm text-stone-600">Pick a restaurant and add a few dishes.</p>
      <Link to="/" className={buttonClass}>
        Browse restaurants
      </Link>
    </div>
  );
}

function Checkout({ cart }: { cart: Cart }) {
  const navigate = useNavigate();
  const addresses = useAddresses();
  const [chosenId, setChosenId] = useState<string>();
  // Default to the most recent address until the customer picks one.
  const addressId = chosenId ?? addresses.data?.[0]?.id;
  const { data: quoted } = useCart(addressId); // same cart + the bill for this address
  const placeOrder = usePlaceOrder();
  const restaurant = cart.restaurant;
  if (!restaurant) return null;

  const bill = addressId ? quoted?.bill : null;
  const unavailable = cart.items.some((i) => !i.isAvailable);
  const blocker = !restaurant.isOpen
    ? `${restaurant.name} is closed right now.`
    : unavailable
      ? 'Remove the dishes that are no longer available.'
      : !addressId
        ? addresses.isPending
          ? null // still loading the saved addresses
          : 'Add a delivery address to continue.'
        : bill && !bill.deliverable
          ? `This address is ${bill.distanceKm} km from ${restaurant.name}, too far for delivery. Choose a closer address.`
          : null;

  const submit = () => {
    if (!addressId) return;
    placeOrder.mutate(addressId, { onSuccess: (order) => navigate(`/customer/orders/${order.id}`) });
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold">Checkout</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
        <div className="flex flex-col gap-6">
          <CartItems cart={cart} />
          <section aria-labelledby="address-heading" className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 id="address-heading" className="text-xl font-bold">
              Deliver to
            </h2>
            <AddressPicker addresses={addresses.data ?? []} loading={addresses.isPending} selectedId={addressId} onSelect={setChosenId} />
          </section>
        </div>

        <aside className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 lg:sticky lg:top-24">
          <h2 className="text-xl font-bold">Bill details</h2>
          <BillLines subtotal={cart.subtotal} bill={bill} />
          {blocker && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">{blocker}</p>}
          {placeOrder.isError && <ErrorMessage error={placeOrder.error} />}
          <button type="button" className={`${buttonClass} py-3 text-base`} disabled={!!blocker || !bill || placeOrder.isPending} onClick={submit}>
            {placeOrder.isPending ? 'Placing order…' : `Place order${bill ? ` · ${formatPrice(bill.total)}` : ''}`}
          </button>
          <p className="text-xs text-stone-500">You pay on the next screen with a Stripe test card. No real money is charged.</p>
        </aside>
      </div>
    </div>
  );
}

function CartItems({ cart }: { cart: Cart }) {
  const setQuantity = useSetCartQuantity();
  const clearCart = useClearCart();
  const restaurant = cart.restaurant;
  if (!restaurant) return null;

  return (
    <section aria-labelledby="items-heading" className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-3">
        <img src={restaurant.image} alt="" width={56} height={56} className="h-14 w-14 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <h2 id="items-heading" className="truncate text-xl font-bold">
            {restaurant.name}
          </h2>
          <Link to={`/restaurants/${restaurant.slug}`} className={linkClass}>
            {restaurant.area} · add more items
          </Link>
        </div>
      </div>
      <ul className="divide-y divide-stone-100">
        {cart.items.map((line) => (
          <li key={line.menuItemId} className="flex items-center gap-3 py-3">
            <VegMark isVeg={line.isVeg} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{line.name}</p>
              {line.isAvailable ? (
                <p className="text-sm text-stone-500">{formatPrice(line.price)} each</p>
              ) : (
                <p className="text-sm font-semibold text-red-700">No longer available</p>
              )}
            </div>
            <QuantityStepper
              name={line.name}
              quantity={line.quantity}
              max={line.isAvailable ? 20 : line.quantity}
              disabled={setQuantity.isPending}
              onChange={(quantity) => setQuantity.mutate({ menuItemId: line.menuItemId, quantity })}
            />
            <span className="w-16 text-right font-semibold">{formatPrice(line.price * line.quantity)}</span>
          </li>
        ))}
      </ul>
      {setQuantity.isError && <ErrorMessage error={setQuantity.error} />}
      <button type="button" className={`${secondaryButtonClass} self-start`} disabled={clearCart.isPending} onClick={() => clearCart.mutate()}>
        Empty cart
      </button>
    </section>
  );
}

function AddressPicker({ addresses, loading, selectedId, onSelect }: { addresses: Address[]; loading: boolean; selectedId?: string; onSelect: (id: string) => void }) {
  const [adding, setAdding] = useState(false);
  const remove = useDeleteAddress();
  if (loading) return <Spinner label="Loading addresses…" />;

  const showForm = adding || addresses.length === 0;
  return (
    <div className="flex flex-col gap-3">
      {addresses.length > 0 && (
        <ul aria-label="Saved addresses" className="flex flex-col gap-2">
          {addresses.map((a) => (
            <li key={a.id}>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-300 p-3 transition has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                <input type="radio" name="address" className="mt-1 accent-brand-700" checked={a.id === selectedId} onChange={() => onSelect(a.id)} />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="font-semibold text-ink">{a.label}</span>
                  <span className="block text-stone-600">{[a.line1, a.landmark, a.city].filter(Boolean).join(', ')}</span>
                </span>
                <button type="button" className="text-xs font-semibold text-stone-500 hover:text-red-700" onClick={() => remove.mutate(a.id)} aria-label={`Delete address ${a.label}`}>
                  Delete
                </button>
              </label>
            </li>
          ))}
        </ul>
      )}
      {remove.isError && <ErrorMessage error={remove.error} />}
      {showForm ? (
        <AddressForm
          onSaved={(address) => {
            onSelect(address.id);
            setAdding(false);
          }}
          onCancel={addresses.length > 0 ? () => setAdding(false) : undefined}
        />
      ) : (
        <button type="button" className={`${secondaryButtonClass} self-start`} onClick={() => setAdding(true)}>
          + Add a new address
        </button>
      )}
    </div>
  );
}

function BillLines({ subtotal, bill }: { subtotal: number; bill: Bill | null | undefined }) {
  return (
    <dl className="flex flex-col gap-2 text-sm">
      <div className="flex justify-between">
        <dt className="text-stone-600">Item total</dt>
        <dd className="font-semibold">{formatPrice(subtotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-stone-600">Delivery fee{bill ? ` · ${bill.distanceKm} km` : ''}</dt>
        <dd className="font-semibold">{bill ? (bill.deliveryFee === 0 ? <span className="text-brand-700">FREE</span> : formatPrice(bill.deliveryFee)) : '—'}</dd>
      </div>
      <div className="mt-1 flex justify-between border-t border-stone-200 pt-3 text-base">
        <dt className="font-bold">To pay</dt>
        <dd className="font-bold">{bill ? formatPrice(bill.total) : '—'}</dd>
      </div>
    </dl>
  );
}

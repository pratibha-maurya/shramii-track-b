import { formatPrice } from '../lib/format';
import type { OrderDetail } from '../types';
import { VegMark } from './catalog/Badges';

/** What was ordered and the bill, as saved at checkout. */
export function OrderSummary({ order }: { order: OrderDetail }) {
  return (
    <section aria-labelledby="summary-heading" className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 id="summary-heading" className="text-xl font-bold">
        Order summary
      </h2>
      {order.items.length > 0 ? (
        <ul className="divide-y divide-stone-100">
          {order.items.map((item, i) => (
            <li key={`${item.name}-${i}`} className="flex items-center gap-3 py-2.5 text-sm">
              <VegMark isVeg={item.isVeg} />
              <span className="flex-1">
                {item.quantity} × {item.name}
              </span>
              <span className="font-semibold">{formatPrice(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm">{order.item}</p>
      )}
      <dl className="flex flex-col gap-1.5 border-t border-stone-200 pt-3 text-sm">
        {order.subtotal !== null && (
          <div className="flex justify-between">
            <dt className="text-stone-600">Item total</dt>
            <dd>{formatPrice(order.subtotal)}</dd>
          </div>
        )}
        {order.deliveryFee !== null && (
          <div className="flex justify-between">
            <dt className="text-stone-600">Delivery fee</dt>
            <dd>{order.deliveryFee === 0 ? 'FREE' : formatPrice(order.deliveryFee)}</dd>
          </div>
        )}
        <div className="flex justify-between text-base font-bold">
          <dt>Total</dt>
          <dd>{formatPrice(order.amount)}</dd>
        </div>
      </dl>
      <p className="text-sm text-stone-600">
        <span className="font-semibold text-ink">Deliver to:</span> {order.address}
      </p>
    </section>
  );
}

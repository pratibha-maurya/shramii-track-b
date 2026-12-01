import { VegMark } from '../../components/catalog/Badges';
import { AddToCart } from '../../components/cart/AddToCart';
import { Modal } from '../../components/Modal';
import { formatPrice } from '../../lib/format';
import type { MenuItem } from '../../types';

/** Dish details: big photo, full description, price and the same Add / − + control as the menu. */
export function DishDialog({ item, restaurantOpen, onClose }: { item: MenuItem; restaurantOpen: boolean; onClose: () => void }) {
  return (
    <Modal title={item.name} onClose={onClose}>
      {item.image && <img src={item.image} alt="" width={640} height={480} className="aspect-[4/3] w-full object-cover sm:rounded-t-3xl" />}
      <div className="flex flex-col gap-3 p-6">
        <div className="flex items-center gap-2">
          <VegMark isVeg={item.isVeg} />
          {item.isBestseller && <span className="text-xs font-bold uppercase tracking-wide text-amber-700">Bestseller</span>}
        </div>
        <h2 className="text-2xl font-bold">{item.name}</h2>
        <p className="text-sm text-stone-600">{item.description}</p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xl font-bold">{formatPrice(item.price)}</span>
          {item.isAvailable && restaurantOpen ? (
            <AddToCart item={item} restaurantOpen={restaurantOpen} />
          ) : (
            <span className="text-sm font-semibold text-stone-500">{item.isAvailable ? 'Restaurant is closed' : 'Currently unavailable'}</span>
          )}
        </div>
        <button type="button" onClick={onClose} className="mt-1 text-sm font-semibold text-stone-500 hover:text-ink">
          Close
        </button>
      </div>
    </Modal>
  );
}

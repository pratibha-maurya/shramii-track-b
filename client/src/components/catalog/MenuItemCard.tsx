import { memo } from 'react';
import { formatPrice } from '../../lib/format';
import type { MenuItem } from '../../types';
import { AddToCart } from '../cart/AddToCart';
import { VegMark } from './Badges';

interface Props {
  item: MenuItem;
  restaurantOpen: boolean;
  /** Opens the dish details pop-up. Must be a stable function (useCallback) for memo to help. */
  onOpen: (item: MenuItem) => void;
}

/** One dish on a restaurant menu. Memoised: toggling "veg only" re-renders the list, not every unchanged card. */
export const MenuItemCard = memo(function MenuItemCard({ item, restaurantOpen, onOpen }: Props) {
  return (
    <li id={`dish-${item.id}`} className={`flex gap-4 py-5 transition-colors ${item.isAvailable ? '' : 'opacity-60'}`}>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <div className="flex items-center gap-2">
          <VegMark isVeg={item.isVeg} />
          {item.isBestseller && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-700">
              Bestseller
            </span>
          )}
        </div>
        <button type="button" onClick={() => onOpen(item)} className="text-left font-semibold text-ink hover:text-brand-800 hover:underline">
          {item.name}
        </button>
        <p className="font-semibold text-ink">{formatPrice(item.price)}</p>
        <p className="line-clamp-2 text-sm text-stone-500">{item.description}</p>
        {!item.isAvailable && <p className="text-xs font-semibold text-red-700">Currently unavailable</p>}
      </div>
      <div className="flex w-28 shrink-0 flex-col items-center sm:w-36">
        {item.image && (
          <button type="button" onClick={() => onOpen(item)} aria-label={`Details of ${item.name}`} className="w-full">
            <img src={item.image} alt="" width={144} height={108} loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-xl object-cover" />
          </button>
        )}
        <div className={item.image ? '-mt-4' : 'mt-2'}>
          <AddToCart item={item} restaurantOpen={restaurantOpen} />
        </div>
      </div>
    </li>
  );
});

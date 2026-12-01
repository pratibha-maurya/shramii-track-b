import { memo } from 'react';
import { formatPrice } from '../../lib/format';
import type { MenuItem } from '../../types';
import { VegMark } from './Badges';

/** One dish on a restaurant menu. Memoised: toggling "veg only" re-renders the list, not every unchanged card. */
export const MenuItemCard = memo(function MenuItemCard({ item }: { item: MenuItem }) {
  return (
    <li id={`dish-${item.id}`} className={`flex gap-4 py-5 ${item.isAvailable ? '' : 'opacity-60'}`}>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-2">
          <VegMark isVeg={item.isVeg} />
          {item.isBestseller && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-700">
              Bestseller
            </span>
          )}
        </div>
        <h3 className="font-semibold text-ink">{item.name}</h3>
        <p className="font-semibold text-ink">{formatPrice(item.price)}</p>
        <p className="line-clamp-2 text-sm text-stone-500">{item.description}</p>
        {!item.isAvailable && <p className="text-xs font-semibold text-red-700">Currently unavailable</p>}
      </div>
      {item.image && (
        <img
          src={item.image}
          alt=""
          width={144}
          height={108}
          loading="lazy"
          decoding="async"
          className="aspect-[4/3] w-28 shrink-0 self-start rounded-xl object-cover sm:w-36"
        />
      )}
    </li>
  );
});
